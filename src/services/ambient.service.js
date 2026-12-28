import crypto from "crypto";
import { AiDuty } from "../models/aiDuty.model.js";
import { AiInboxItem } from "../models/aiInboxItem.model.js";
import { Task } from "../models/task.model.js";
import { ProjectTable } from "../models/project.models.js";
import { ProjectMember } from "../models/projectMemberRole.model.js";
import { Comment } from "../models/comment.model.js";
import { Notification } from "../models/notification.model.js";
import { TaskStatusEnum } from "../utils/constants.js";
import { generateJSON } from "./llm.service.js";
import { emitToProject, emitToUser } from "../config/socket.js";
import { ApiError } from "../utils/api-error.js";

/**
 * Ambient worker: finds work nobody assigned, inside the duties its owner switched on.
 *
 *  trigger (10-min tick) -> detect with plain rules (no model) -> record each event ONCE
 *  (unique eventKey, checked before any model call) -> decide: urgent = notify now unless quiet
 *  hours, routine = inbox + daily brief -> act only on approval or a standing grant, only if the
 *  task still matches what the approver saw, and only once (atomic claim).
 */

const DAY_MS = 864e5;
const OPEN = [TaskStatusEnum.TO_DO, TaskStatusEnum.IN_PROGRESS, TaskStatusEnum.REVIEW];

const issueKey = (project, task) => (task.number ? `${project.key}-${task.number}` : task.title);
const nameOf = (u) => u?.fullName || u?.username || "someone";

//------------------------------- read-back -------------------------------

const quietText = (c) => `I will not notify anyone between ${String(c.quietStart).padStart(2, "0")}:00 and ${String(c.quietEnd).padStart(2, "0")}:00, except for urgent items, which wait until the quiet hours end.`;

const levelText = {
    observe: "I will only report what I find in the AI Inbox and the daily brief; I will not prepare any changes.",
    prepare: "I will prepare the change and ask for approval in the AI Inbox before doing anything.",
    execute: "Low-risk nudges (a reminder comment) I will post myself under your standing permission; anything else still waits for approval.",
};

/** The worker's plain-words description of a duty, shown before the owner switches it on. */
export const readBack = (duty) => {
    const c = duty.config;
    const what = {
        stale_tasks: `Every 10 minutes I will look for tasks in progress or in review that have not changed for ${c.staleDays} day(s), and draft a reminder comment to the assignee.`,
        deadline_risk: `Every 10 minutes I will look for open tasks that are overdue, due within ${c.riskDays} day(s), or whose AI estimate no longer fits before the due date, and suggest a realistic new due date.`,
        unassigned_urgent: "Every 10 minutes I will look for high or critical priority tasks with nobody assigned, and suggest the team member with the fewest open tasks.",
        daily_brief: "Once a day, after quiet hours end, I will write a short brief of what changed, what is at risk and what needs a decision.",
    }[duty.type];
    const level = duty.type === "daily_brief" ? "" : ` ${levelText[duty.level]}`;
    return `${what}${level} ${quietText(c)} Reassigning someone always needs an admin's approval.`;
};

//------------------------------- helpers -------------------------------

/** Hash of everything an approver relies on; a later change to the task makes the approval stale. */
export const taskRevision = (task) =>
    crypto
        .createHash("sha256")
        .update(JSON.stringify([String(task.status), String(task.assignedTo?._id ?? task.assignedTo ?? ""), task.dueDate ? new Date(task.dueDate).toISOString() : "", task.priority, new Date(task.updatedAt).toISOString()]))
        .digest("hex")
        .slice(0, 32);

const localHour = (duty, now) => new Date(now.getTime() + duty.config.utcOffsetMinutes * 60000).getUTCHours();
const localDate = (duty, now) => new Date(now.getTime() + duty.config.utcOffsetMinutes * 60000).toISOString().slice(0, 10);

export const inQuietHours = (duty, now = new Date()) => {
    const h = localHour(duty, now);
    const { quietStart: s, quietEnd: e } = duty.config;
    return s === e ? false : s < e ? h >= s && h < e : h >= s || h < e;
};

const notify = async (item, project) => {
    for (const recipient of item.recipients) {
        const n = await Notification.create({
            recipient,
            type: item.severity === "urgent" ? "warning" : "system",
            title: `🤖 ${item.title}`.slice(0, 200),
            message: (item.summary || item.title).slice(0, 500),
            relatedEntity: item.task || project._id,
            entityModel: item.task ? "Task" : "Project",
            project: project._id,
        }).catch(() => null);
        if (n) emitToUser(recipient, "new_notification", n);
    }
    item.notifiedAt = new Date();
};

/** Record an event once. Returns null when the eventKey was already handled (costs nothing). */
const recordOnce = async (fields) => {
    try {
        return await AiInboxItem.create(fields);
    } catch (err) {
        if (err?.code === 11000) return null;
        throw err;
    }
};

//------------------------------- detectors (plain rules, no model) -------------------------------

const detectStale = async ({ duty, project, now }) => {
    const cutoff = new Date(now - duty.config.staleDays * DAY_MS);
    const tasks = await Task.find({
        project: project._id,
        status: { $in: [TaskStatusEnum.IN_PROGRESS, TaskStatusEnum.REVIEW] },
        updatedAt: { $lt: cutoff },
    })
        .populate("assignedTo", "username fullName")
        .limit(20);
    return tasks.map((t) => {
        const days = Math.floor((now - t.updatedAt) / DAY_MS);
        const who = t.assignedTo ? `@${t.assignedTo.username}` : "team";
        return {
            eventKey: `stale:${t._id}:${t.updatedAt.toISOString()}`,
            task: t,
            severity: days >= duty.config.staleDays * 2 ? "urgent" : "routine",
            title: `${issueKey(project, t)} has not moved for ${days} days`,
            summary: `"${t.title}" is ${t.status} and was last updated ${days} days ago${t.assignedTo ? ` (assigned to ${nameOf(t.assignedTo)})` : ""}.`,
            action: {
                kind: duty.level === "observe" ? "none" : "nudge_comment",
                params: { content: `👋 ${who}, this has been ${t.status} for ${days} days. Is it still on track, or is something blocking it?` },
                preview: `Post a reminder comment to ${who}`,
            },
            recipients: [t.assignedTo?._id, duty.owner].filter(Boolean),
        };
    });
};

const detectDeadlineRisk = async ({ duty, project, now }) => {
    const horizon = new Date(now.getTime() + duty.config.riskDays * DAY_MS);
    const tasks = await Task.find({
        project: project._id,
        status: { $in: OPEN },
        dueDate: { $ne: null },
    })
        .populate("assignedTo", "username fullName")
        .limit(200);

    const out = [];
    for (const t of tasks) {
        const daysLeft = (t.dueDate - now) / DAY_MS;
        const needs = t.aiEstimate?.days ?? null;
        const overdue = daysLeft < 0;
        const tooTight = needs !== null && t.status === TaskStatusEnum.TO_DO && needs > daysLeft;
        if (!overdue && !tooTight && t.dueDate > horizon) continue;

        const suggested = new Date(now.getTime() + Math.ceil(Math.max(needs ?? 1, 1)) * DAY_MS);
        suggested.setUTCHours(17, 0, 0, 0);
        const reason = overdue
            ? `overdue by ${Math.ceil(-daysLeft)} day(s)`
            : tooTight
              ? `needs about ${needs} day(s) but only ${Math.max(0, daysLeft).toFixed(1)} remain`
              : `due in ${Math.max(0, daysLeft).toFixed(1)} day(s)`;
        out.push({
            eventKey: `risk:${t._id}:${t.dueDate.toISOString()}`,
            task: t,
            severity: overdue || tooTight ? "urgent" : "routine",
            title: `${issueKey(project, t)} is at risk: ${reason}`,
            summary: `"${t.title}" (${t.status}) is ${reason}.${needs !== null ? ` AI estimate: ${needs} day(s).` : ""}`,
            action: {
                kind: duty.level === "observe" || !(overdue || tooTight) ? "none" : "set_due_date",
                params: { dueDate: suggested.toISOString() },
                preview: `Move the due date to ${suggested.toISOString().slice(0, 10)}`,
            },
            recipients: [t.assignedTo?._id, duty.owner].filter(Boolean),
        });
    }
    return out.slice(0, 20);
};

const detectUnassignedUrgent = async ({ duty, project }) => {
    const tasks = await Task.find({
        project: project._id,
        status: { $in: OPEN },
        assignedTo: null,
        priority: { $in: ["high", "critical"] },
    }).limit(20);
    if (!tasks.length) return [];

    // Suggest the member with the fewest open tasks
    const members = await ProjectMember.find({ project: project._id }).populate("user", "username fullName");
    const load = await Task.aggregate([
        { $match: { project: project._id, status: { $in: OPEN }, assignedTo: { $ne: null } } },
        { $group: { _id: "$assignedTo", n: { $sum: 1 } } },
    ]);
    const openBy = new Map(load.map((l) => [String(l._id), l.n]));
    const best = members
        .filter((m) => m.user)
        .sort((a, b) => (openBy.get(String(a.user._id)) || 0) - (openBy.get(String(b.user._id)) || 0))[0];

    return tasks.map((t) => ({
        eventKey: `unassigned:${t._id}:${t.priority}`,
        task: t,
        severity: t.priority === "critical" ? "urgent" : "routine",
        title: `${issueKey(project, t)} is ${t.priority} priority with nobody assigned`,
        summary: `"${t.title}" has no owner.${best ? ` ${nameOf(best.user)} has the fewest open tasks (${openBy.get(String(best.user._id)) || 0}).` : ""}`,
        action:
            duty.level === "observe" || !best
                ? { kind: "none", params: {}, preview: "" }
                : { kind: "reassign", params: { userId: String(best.user._id) }, preview: `Assign to ${nameOf(best.user)}` },
        recipients: [duty.owner],
    }));
};

const detectDailyBrief = async ({ duty, project, now }) => {
    if (inQuietHours(duty, now)) return [];
    const day = localDate(duty, now);
    const eventKey = `brief:${day}`;
    // Dedupe BEFORE spending a model call on the brief
    if (await AiInboxItem.exists({ project: project._id, eventKey })) return [];

    const since = new Date(now - DAY_MS);
    const [completed, created, overdue, open] = await Promise.all([
        Task.countDocuments({ project: project._id, completedAt: { $gte: since } }),
        Task.countDocuments({ project: project._id, createdAt: { $gte: since } }),
        Task.countDocuments({ project: project._id, status: { $in: OPEN }, dueDate: { $lt: now } }),
        AiInboxItem.find({ project: project._id, status: "open" }).select("title severity").limit(10).lean(),
    ]);
    const facts = `Last 24h: ${completed} completed, ${created} created. ${overdue} overdue now. ${open.length} item(s) wait for a decision${open.length ? `: ${open.map((o) => o.title).join("; ")}` : ""}.`;

    let summary = facts;
    try {
        const out = await generateJSON({
            system: 'You write a short, friendly daily brief for a project team. Use only the facts given; never invent numbers. 2-4 sentences. Respond with JSON only: {"brief": string}',
            prompt: `Project: ${project.name}\nFacts: ${facts}`,
            temperature: 0.3,
            purpose: "ambient.brief",
            context: { projectId: project._id },
        });
        if (out?.brief) summary = `${String(out.brief).slice(0, 1200)}\n\n${facts}`;
    } catch {
        // Facts alone are a fine brief when the model is unavailable
    }
    return [{ eventKey, task: null, severity: "routine", title: `Daily brief · ${day}`, summary, action: { kind: "none", params: {}, preview: "" }, recipients: [duty.owner], info: true }];
};

const DETECTORS = {
    stale_tasks: detectStale,
    deadline_risk: detectDeadlineRisk,
    unassigned_urgent: detectUnassignedUrgent,
    daily_brief: detectDailyBrief,
};

//------------------------------- acting -------------------------------

const ACTIONS = {
    nudge_comment: async ({ item, task, actorId }) => {
        const comment = await Comment.create({ task: task._id, project: task.project, author: actorId, content: `🤖 ${item.action.params.content}`.slice(0, 5000) });
        const populated = await comment.populate("author", "username fullName avatar");
        emitToProject(task.project, "comment_created", { taskId: task._id, comment: populated });
        return "Reminder comment posted";
    },
    set_due_date: async ({ item, task }) => {
        task.dueDate = new Date(item.action.params.dueDate);
        await task.save();
        emitToProject(task.project, "task_updated", { task });
        return `Due date moved to ${task.dueDate.toISOString().slice(0, 10)}`;
    },
    reassign: async ({ item, task }) => {
        const member = await ProjectMember.exists({ project: task.project, user: item.action.params.userId });
        if (!member) throw new ApiError(409, "That person is no longer in the project");
        task.assignedTo = item.action.params.userId;
        await task.save();
        emitToProject(task.project, "task_updated", { task });
        return "Task assigned";
    },
};

/**
 * Run an item's action exactly once. The atomic status claim is the action key: a second
 * approval (double click, retry, two admins) finds the item no longer open and does nothing.
 */
export const executeItem = async (item, { actorId, auto = false }) => {
    if (item.action.kind === "none") throw new ApiError(400, "This item has nothing to execute");

    const task = item.task ? await Task.findOne({ _id: item.task, project: item.project }) : null;
    if (!task) throw new ApiError(404, "The task no longer exists");
    if (item.revisionHash && taskRevision(task) !== item.revisionHash) {
        await AiInboxItem.updateOne({ _id: item._id, status: "open" }, { $set: { status: "stale" } });
        throw new ApiError(409, "The task changed after this was prepared. Review it again before acting.");
    }

    const claimed = await AiInboxItem.findOneAndUpdate(
        { _id: item._id, status: "open" },
        { $set: { status: "executing", decidedBy: actorId, decidedAt: new Date() } },
        { new: true }
    );
    if (!claimed) throw new ApiError(409, "This item was already handled");

    try {
        const receipt = await ACTIONS[item.action.kind]({ item: claimed, task, actorId });
        claimed.status = "executed";
        claimed.autoExecuted = auto;
        claimed.receipt = receipt;
        await claimed.save();
        return claimed;
    } catch (err) {
        await AiInboxItem.updateOne({ _id: item._id }, { $set: { status: "open", decidedBy: null, decidedAt: null } });
        throw err;
    }
};

//------------------------------- the run -------------------------------

export const runDuty = async (duty, now = new Date()) => {
    const project = await ProjectTable.findById(duty.project).select("name key isArchived").lean();
    if (!project || project.isArchived) return { created: 0 };

    const found = await DETECTORS[duty.type]({ duty, project, now });
    let created = 0;
    for (const f of found) {
        const item = await recordOnce({
            project: project._id,
            duty: duty._id,
            dutyVersion: duty.version,
            dutyType: duty.type,
            eventKey: f.eventKey,
            task: f.task?._id || null,
            severity: f.severity,
            title: f.title,
            summary: f.summary,
            action: f.action,
            revisionHash: f.task ? taskRevision(f.task) : null,
            status: f.info ? "info" : "open",
            recipients: [...new Set(f.recipients.map(String))],
        });
        if (!item) continue; // already handled: no notification, no model call
        created += 1;

        // Standing grant: only reminder comments, only at the "execute" level
        if (duty.level === "execute" && item.action.kind === "nudge_comment") {
            await executeItem(item, { actorId: duty.owner, auto: true }).catch(() => {});
        }
        if (item.severity === "urgent" || item.status === "info") {
            if (!inQuietHours(duty, now)) {
                await notify(item, project);
                await item.save();
            }
        }
    }

    // Urgent items held back by quiet hours go out once the quiet hours end
    if (!inQuietHours(duty, now)) {
        const held = await AiInboxItem.find({ duty: duty._id, severity: "urgent", status: "open", notifiedAt: null }).limit(20);
        for (const item of held) {
            await notify(item, project);
            await item.save();
        }
    }

    duty.lastRunAt = now;
    await duty.save();
    if (created) emitToProject(project._id, "ai_inbox_changed", { projectId: project._id });
    return { created };
};

export const runProjectDuties = async (projectId, now = new Date()) => {
    const duties = await AiDuty.find({
        project: projectId,
        enabled: true,
        $or: [{ pausedUntil: null }, { pausedUntil: { $lte: now } }],
    });
    const results = [];
    for (const d of duties) results.push({ type: d.type, ...(await runDuty(d, now)) });
    return results;
};
