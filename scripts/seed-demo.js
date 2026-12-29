/**
 * Demo workspace for screenshots, interviews and local UI work.
 *
 *   MONGODB_DB_NAME=projectcamp_demo node scripts/seed-demo.js
 *
 * Refuses to run unless MONGODB_DB_NAME is set and ends in "_demo", so it can never touch real data.
 * Re-running wipes and rebuilds that demo database.
 *
 * Demo sign-in (test credentials for the demo database only):
 *   demo@projectcamp.dev / DemoPass123
 */
import dotenv from "dotenv";
dotenv.config({ quiet: true });
import mongoose from "mongoose";

const DB = process.env.MONGODB_DB_NAME;
if (!DB || !/_demo$/.test(DB)) {
    console.error('Refusing to seed: set MONGODB_DB_NAME to a database ending in "_demo" (e.g. projectcamp_demo).');
    process.exit(1);
}

const { userTable } = await import("../src/models/user.models.js");
const { ProjectTable } = await import("../src/models/project.models.js");
const { ProjectMember } = await import("../src/models/projectMemberRole.model.js");
const { Task } = await import("../src/models/task.model.js");
const { subtaskTable } = await import("../src/models/subtask.model.js");
const { Comment } = await import("../src/models/comment.model.js");
const { Notification } = await import("../src/models/notification.model.js");
const { noteTable } = await import("../src/models/note.model.js");
const { AiMemoryVersion } = await import("../src/models/aiMemoryVersion.model.js");
const { AiDuty } = await import("../src/models/aiDuty.model.js");
const { AiInboxItem } = await import("../src/models/aiInboxItem.model.js");
const { EstimationProfile } = await import("../src/models/estimationProfile.model.js");
const { ActivityLog } = await import("../src/models/activityLog.model.js");
const { readBack } = await import("../src/services/ambient.service.js");

await mongoose.connect(process.env.MONGODB_URL, { dbName: DB });
if (mongoose.connection.name !== DB) throw new Error("Connected to the wrong database");
await mongoose.connection.dropDatabase();
await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));

const DAY = 864e5;
const now = Date.now();
const daysAgo = (d) => new Date(now - d * DAY);
const daysFromNow = (d) => new Date(now + d * DAY);

// Deterministic pseudo-random so every seed looks the same
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

//------------------------------- people -------------------------------
const people = await Promise.all(
    [
        ["demo", "Ayesha Khan", "demo@projectcamp.dev"],
        ["hamza", "Hamza Ali", "hamza@projectcamp.dev"],
        ["sara", "Sara Ahmed", "sara@projectcamp.dev"],
        ["bilal", "Bilal Raza", "bilal@projectcamp.dev"],
        ["zainab", "Zainab Malik", "zainab@projectcamp.dev"],
    ].map(([username, fullName, email]) =>
        userTable.create({ username, fullName, email, password: "DemoPass123", isEmailVerified: true })
    )
);
const [me, hamza, sara, bilal, zainab] = people;

//------------------------------- projects -------------------------------
const PROJECTS = [
    {
        name: "Website Redesign",
        key: "WEB",
        description: "New marketing site and self-serve checkout before the Q1 launch.",
        team: [hamza, sara, zainab],
        tasks: [
            ["Design system tokens in Figma and code", "frontend", "high"],
            ["Rebuild pricing page with plan comparison", "frontend", "high"],
            ["Checkout flow redesign", "frontend", "critical"],
            ["Stripe test-mode integration", "backend", "high"],
            ["SEO metadata and sitemap", "marketing", "medium"],
            ["Blog migration from WordPress", "content", "medium"],
            ["Accessibility audit (WCAG AA)", "frontend", "high"],
            ["Lighthouse performance budget in CI", "devops", "medium"],
            ["Customer logos and case studies section", "marketing", "low"],
            ["Analytics events for signup funnel", "data", "medium"],
            ["Cookie consent banner", "legal", "low"],
            ["Localization for Urdu and Arabic", "frontend", "medium"],
            ["Hero illustration refresh", "design", "low"],
            ["Load test the checkout API", "backend", "high"],
            ["Error pages (404/500) redesign", "design", "low"],
            ["Newsletter signup with double opt-in", "backend", "medium"],
        ],
    },
    {
        name: "Mobile App",
        key: "MOB",
        description: "React Native app for field teams: offline tasks, photos and push notifications.",
        team: [bilal, sara],
        tasks: [
            ["Offline-first task sync", "mobile", "critical"],
            ["Push notifications via FCM", "mobile", "high"],
            ["Photo attachments with compression", "mobile", "medium"],
            ["Biometric sign-in", "security", "high"],
            ["Dark mode", "design", "low"],
            ["Crash reporting with Sentry", "devops", "medium"],
            ["App Store screenshots", "marketing", "low"],
            ["Deep links from email", "mobile", "medium"],
            ["Background location for check-ins", "mobile", "medium"],
            ["Accessibility labels for screen readers", "mobile", "high"],
            ["Play Store internal testing track", "devops", "medium"],
        ],
    },
    {
        name: "Data Platform",
        key: "DATA",
        description: "Warehouse, event pipeline and the metrics layer behind every dashboard.",
        team: [hamza, zainab, bilal],
        tasks: [
            ["Event schema registry", "data", "high"],
            ["Nightly warehouse loads", "data", "medium"],
            ["dbt models for revenue metrics", "data", "high"],
            ["PII redaction in event pipeline", "security", "critical"],
            ["Backfill 2025 events", "data", "low"],
            ["Data freshness alerts", "devops", "medium"],
            ["Self-serve SQL access for analysts", "data", "medium"],
            ["Cost dashboard for the warehouse", "data", "low"],
            ["Retention cohort model", "data", "medium"],
        ],
    },
];

const DONE_COMMENTS = [
    "Shipped to staging, looks good on mobile too.",
    "Reviewed and merged. Nice work on the edge cases.",
    "Verified with the client, closing this one.",
];
const OPEN_COMMENTS = [
    "@hamza can you take a look at the API side before Thursday?",
    "Blocked on design sign-off, pinging @sara.",
    "Draft PR is up, feedback welcome.",
    "Moved the deadline after the planning call.",
];

const summary = [];
for (const spec of PROJECTS) {
    const project = await ProjectTable.create({
        name: spec.name,
        key: spec.key,
        description: spec.description,
        createdBy: me._id,
        settings: { visibility: "team", defaultTaskStatus: "todo" },
    });
    await ProjectMember.create({
        project: project._id, user: me._id, role: "admin", invitedBy: me._id,
        permissions: { canCreateTasks: true, canEditTasks: true, canDeleteTasks: true, canManageMembers: true, canViewReports: true },
    });
    for (const [i, person] of spec.team.entries()) {
        await ProjectMember.create({ project: project._id, user: person._id, role: i === 0 ? "project_admin" : "member", invitedBy: me._id });
    }
    const assignees = [me, ...spec.team];

    let n = 0;
    let completed = 0;
    const created = [];
    for (const [title, tag, priority] of spec.tasks) {
        n += 1;
        // About 45% done (spread across the last 6 weeks), the rest open
        // Fixed mix per project so every board looks alive: about 45% done, the rest spread over the open columns
        const STATUS_CYCLE = ["done", "in-progress", "done", "review", "todo", "done", "in-progress", "done", "todo", "review", "done"];
        const status = STATUS_CYCLE[(n - 1) % STATUS_CYCLE.length];
        const createdAt = daysAgo(10 + Math.floor(rand() * 35));
        const startedAt = status === "todo" ? null : new Date(createdAt.getTime() + (1 + rand() * 3) * DAY);
        const duration = 1 + rand() * 6;
        const completedAt = status === "done" ? new Date(Math.min(now - DAY / 2, startedAt.getTime() + duration * DAY)) : null;
        const dueDate =
            status === "done" ? null : rand() < 0.25 ? daysAgo(1 + Math.floor(rand() * 4)) : daysFromNow(2 + Math.floor(rand() * 20));
        const assignee = rand() < 0.1 && status === "todo" ? null : pick(assignees);
        const estimateDays = Math.round((1.5 + rand() * 4) * 10) / 10;

        const task = await Task.create({
            number: n,
            title,
            description: `${title}. Acceptance: works on desktop and mobile, covered by tests, reviewed by one teammate.`,
            project: project._id,
            assignedTo: assignee?._id || null,
            assignedBy: me._id,
            status,
            priority,
            position: n * 1000,
            dueDate,
            startedAt,
            completedAt,
            tags: [tag],
            estimatedHours: Math.round(estimateDays * 6),
            aiEstimate: {
                days: estimateDays,
                rawDays: estimateDays,
                factor: 1,
                basis: "median of similar finished tasks in this project",
                sampleSize: 6,
                estimatedAt: createdAt,
                ...(completedAt
                    ? (() => {
                          const actual = Math.round(((completedAt - startedAt) / DAY) * 10) / 10;
                          const ok = Math.abs(actual - estimateDays) <= Math.max(1, 0.3 * estimateDays);
                          return { actualDays: actual, errorPct: Math.round((Math.abs(actual - estimateDays) / estimateDays) * 100), accurate: ok, rawAccurate: ok, evaluatedAt: completedAt };
                      })()
                    : {}),
            },
        });
        await Task.collection.updateOne({ _id: task._id }, { $set: { createdAt, updatedAt: completedAt || daysAgo(Math.floor(rand() * 6)) } });
        if (status === "done") completed += 1;
        created.push(task);

        // Activity trail: created, started, finished
        const actor = assignee || me;
        const logs = [{ user: me._id, action: "created", entityType: "task", changes: { title }, createdAt }];
        if (startedAt) logs.push({ user: actor._id, action: "moved", entityType: "task", changes: { from: "todo", to: "in-progress", title }, createdAt: startedAt });
        if (status === "review") logs.push({ user: actor._id, action: "moved", entityType: "task", changes: { from: "in-progress", to: "review", title }, createdAt: daysAgo(rand() * 3) });
        if (completedAt) logs.push({ user: actor._id, action: "moved", entityType: "task", changes: { from: "review", to: "done", title }, createdAt: completedAt });
        await ActivityLog.collection.insertMany(logs.map((l) => ({ ...l, project: project._id, entityId: task._id, updatedAt: l.createdAt })));

        // Subtasks and comments on most tasks
        const subCount = Math.floor(rand() * 4);
        for (let s = 0; s < subCount; s++) {
            await subtaskTable.create({
                title: ["Write tests", "Update docs", "Review with design", "QA on staging"][s],
                task: task._id,
                project: project._id,
                createdBy: me._id,
                isCompleted: status === "done" || rand() < 0.4,
            });
        }
        if (rand() < 0.6) {
            await Comment.create({
                task: task._id,
                project: project._id,
                author: pick(assignees)._id,
                content: status === "done" ? pick(DONE_COMMENTS) : pick(OPEN_COMMENTS),
            });
        }
    }
    await ProjectTable.updateOne(
        { _id: project._id },
        { $set: { taskCounter: n, "metadata.totalTasks": n, "metadata.completedTasks": completed, "metadata.totalMembers": spec.team.length + 1, "metadata.lastActivity": new Date() } }
    );

    await noteTable.create({
        title: `${spec.name} · kickoff notes`,
        content: `Goals, owners and risks agreed at kickoff. Weekly check-in on Mondays. Definition of done: reviewed, tested, deployed to staging.`,
        projectId: project._id,
        createdBy: me._id,
        lastEditedBy: me._id,
        tags: ["kickoff"],
        isPinned: true,
    });

    await ActivityLog.collection.insertMany([
        { user: me._id, project: project._id, action: "created", entityType: "project", entityId: project._id, changes: { name: spec.name }, createdAt: daysAgo(46), updatedAt: daysAgo(46) },
        ...spec.team.map((m, i) => ({ user: me._id, project: project._id, action: "added", entityType: "member", entityId: m._id, changes: { email: m.email, role: i === 0 ? "project_admin" : "member" }, createdAt: daysAgo(45), updatedAt: daysAgo(45) })),
    ]);
    summary.push({ project, created });
}

//------------------------------- AI: memory, learned pace, duties, inbox -------------------------------
const web = summary[0];
await AiMemoryVersion.create({
    project: web.project._id,
    version: 1,
    lessons: [
        { text: "Don't add a separate deployment step; CI deploys every merge to staging.", source: "learned" },
        { text: "Keep plans to at most 6 subtasks and put testing inside each step.", source: "learned" },
    ],
    note: "Lesson approved: Don't add a separate deployment step",
    createdBy: me._id,
    isCurrent: true,
});
await EstimationProfile.create([
    { project: web.project._id, scope: "project", subject: null, logBias: Math.log(1.15), samples: 9 },
    { project: web.project._id, scope: "assignee", subject: hamza._id, logBias: Math.log(1.3), samples: 4 },
    { project: web.project._id, scope: "assignee", subject: sara._id, logBias: Math.log(0.9), samples: 3 },
]);

await ActivityLog.collection.insertMany([
    { user: me._id, project: web.project._id, action: "ai_duty_activated", entityType: "project", entityId: web.project._id, changes: {}, createdAt: daysAgo(3), updatedAt: daysAgo(3) },
    { user: me._id, project: web.project._id, action: "ai_lesson_published", entityType: "project", entityId: web.project._id, changes: {}, createdAt: daysAgo(2), updatedAt: daysAgo(2) },
    { user: me._id, project: web.project._id, action: "ai_applied", entityType: "task", entityId: web.created[2]._id, changes: {}, createdAt: daysAgo(1), updatedAt: daysAgo(1) },
]);

for (const [type, level] of [["deadline_risk", "prepare"], ["stale_tasks", "prepare"], ["daily_brief", "prepare"]]) {
    const duty = new AiDuty({ project: web.project._id, type, owner: me._id, level, enabled: true, activatedAt: daysAgo(3) });
    duty.readBack = readBack(duty);
    await duty.save();
    if (type === "deadline_risk") {
        const late = web.created.find((t) => t.status !== "done" && t.dueDate && t.dueDate < new Date());
        if (late) {
            await AiInboxItem.create({
                project: web.project._id, duty: duty._id, dutyVersion: 1, dutyType: type,
                eventKey: `risk:${late._id}:${late.dueDate.toISOString()}`, task: late._id, severity: "urgent",
                title: `WEB-${late.number} is at risk: overdue`, summary: `"${late.title}" is past its due date and still ${late.status}.`,
                action: { kind: "set_due_date", params: { dueDate: daysFromNow(4).toISOString() }, preview: `Move the due date to ${daysFromNow(4).toISOString().slice(0, 10)}` },
                revisionHash: null, status: "open", recipients: [me._id],
            });
        }
    }
}

await Notification.create([
    { recipient: me._id, sender: hamza._id, type: "comment", title: "Hamza commented on WEB-3", message: "Draft PR is up, feedback welcome.", project: web.project._id },
    { recipient: me._id, sender: sara._id, type: "task_completed", title: "Task Completed! 🎉", message: "Sara completed WEB-1: Design system tokens", project: web.project._id },
    { recipient: me._id, type: "warning", title: "🤖 WEB task at risk", message: "A task is past its due date. Review it in the AI Inbox.", project: web.project._id },
]);

console.log(`Seeded "${DB}":`);
for (const s of summary) console.log(`  ${s.project.key.padEnd(5)} ${s.project.name}: ${s.created.length} tasks`);
console.log("Sign in: demo@projectcamp.dev / DemoPass123");
await mongoose.disconnect();
