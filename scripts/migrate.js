/**
 * One-off, idempotent data migration for v1.1.0. Safe to run multiple times.
 *
 *   node scripts/migrate.js            # dry run: prints what would change
 *   node scripts/migrate.js --apply    # writes the changes
 *
 * What it does:
 *  1. Syncs indexes (drops the old globally-unique project "name" index, adds new ones)
 *  2. Gives every project an issue key (e.g. "WR") and fixes legacy defaultTaskStatus "to-do"
 *  3. Numbers existing tasks per project (WR-1, WR-2, ...) in creation order and sets taskCounter
 *  4. Gives tasks a Kanban position and backfills completedAt for done tasks
 *  5. Recomputes project metadata counters
 */
import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import { ProjectTable, deriveProjectKey } from "../src/models/project.models.js";
import { Task } from "../src/models/task.model.js";
import { ProjectMember } from "../src/models/projectMemberRole.model.js";
import "../src/models/comment.model.js";
import "../src/models/activityLog.model.js";
import "../src/models/notification.model.js";

const APPLY = process.argv.includes("--apply");
const log = (...args) => console.log(APPLY ? "[apply]" : "[dry-run]", ...args);

const run = async () => {
    if (!process.env.MONGODB_URL) throw new Error("MONGODB_URL is not set");
    await mongoose.connect(process.env.MONGODB_URL);
    log(`Connected to database "${mongoose.connection.name}"`);

    // 1. Indexes
    for (const model of [ProjectTable, Task, ProjectMember]) {
        const existing = (await model.collection.indexes().catch(() => [])).map((i) => i.name);
        log(`${model.modelName} indexes: ${existing.join(", ") || "(none)"}`);
    }
    if (APPLY) {
        // Duplicate memberships would block the new unique (project, user) index: keep the oldest
        const dupes = await ProjectMember.aggregate([
            { $group: { _id: { project: "$project", user: "$user" }, ids: { $push: "$_id" }, count: { $sum: 1 } } },
            { $match: { count: { $gt: 1 } } },
        ]);
        for (const d of dupes) await ProjectMember.deleteMany({ _id: { $in: d.ids.slice(1) } });
        if (dupes.length) log(`Removed ${dupes.length} duplicate membership group(s)`);

        for (const model of Object.values(mongoose.models)) {
            const dropped = await model.syncIndexes();
            if (dropped.length) log(`${model.modelName}: dropped stale indexes ${dropped.join(", ")}`);
        }
    }

    // 2-5. Projects and their tasks
    const projects = await ProjectTable.find({});
    for (const project of projects) {
        const changes = [];
        if (!project.key || project.key === "PRJ") {
            project.key = deriveProjectKey(project.name);
            changes.push(`key=${project.key}`);
        }
        if (project.settings?.defaultTaskStatus === "to-do") {
            project.settings.defaultTaskStatus = "todo";
            changes.push("defaultTaskStatus=todo");
        }

        const tasks = await Task.find({ project: project._id }).sort({ createdAt: 1, _id: 1 });
        let counter = Math.max(project.taskCounter || 0, ...tasks.map((t) => t.number || 0));
        const positionByStatus = {};
        const ops = [];

        for (const t of tasks) {
            const set = {};
            if (!t.number) {
                counter += 1;
                set.number = counter;
            }
            positionByStatus[t.status] = (positionByStatus[t.status] || 0) + 1000;
            if (!t.position) set.position = positionByStatus[t.status];
            if (t.status === "done" && !t.completedAt) set.completedAt = t.updatedAt || t.createdAt;
            if (Object.keys(set).length) ops.push({ updateOne: { filter: { _id: t._id }, update: { $set: set } } });
        }

        const completed = tasks.filter((t) => t.status === "done").length;
        const members = await ProjectMember.countDocuments({ project: project._id });
        if (project.taskCounter !== counter) changes.push(`taskCounter=${counter}`);
        project.taskCounter = counter;
        project.metadata.totalTasks = tasks.length;
        project.metadata.completedTasks = completed;
        project.metadata.totalMembers = members;

        log(`Project "${project.name}": ${changes.join(", ") || "no field changes"}; ${ops.length} task(s) to update`);

        if (APPLY) {
            if (ops.length) await Task.bulkWrite(ops);
            await project.save({ validateBeforeSave: false });
        }
    }

    log(`Done. ${projects.length} project(s) processed.${APPLY ? "" : " Re-run with --apply to write changes."}`);
    await mongoose.disconnect();
};

run().catch(async (err) => {
    console.error("Migration failed:", err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
