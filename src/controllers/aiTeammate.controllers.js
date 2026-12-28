import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { AiProposal } from "../models/aiProposal.model.js";
import { AiMemory } from "../models/aiMemory.model.js";
import { subtaskTable } from "../models/subtask.model.js";
import { Comment } from "../models/comment.model.js";
import { Task } from "../models/task.model.js";
import { generateJSON, cleanList, isLLMEnabled } from "../services/llm.service.js";
import { canEditTask } from "./task.controllers.js";
import { emitToProject } from "../config/socket.js";
import { logActivity } from "../utils/activity-logger.js";

/**
 * AI Teammate: suggests a breakdown for a task (subtasks, acceptance criteria, a short plan).
 * Human-in-the-loop: the suggestion is stored as a proposal and changes nothing until a person
 * applies (possibly edited) or rejects it. The difference between what the AI proposed and what
 * people accepted is distilled into short "lessons" (AiMemory) that steer every future proposal.
 */

const MAX_ACTIVE_LESSONS = 25;
const LESSONS_IN_PROMPT = 15;

const normalize = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const activeLessons = (projectId) =>
    AiMemory.find({ project: projectId, active: true }).sort({ createdAt: -1 }).limit(LESSONS_IN_PROMPT);

const assertCanEdit = (req) => {
    if (!canEditTask(req.membership, req.task, req.user._id)) {
        throw new ApiError(403, "You cannot change this task");
    }
};

const loadProposal = async (req) => {
    const proposal = await AiProposal.findOne({ _id: req.params.proposalId, project: req.params.projectId });
    if (!proposal) throw new ApiError(404, "Proposal not found");
    return proposal;
};

//----------------------- propose ------------------------
const PROPOSE_SYSTEM = `You are "AI Teammate", a careful senior engineer inside a project management app.
Break the given task into a practical plan for the team.
Respond with JSON only: {"subtasks": string[], "acceptanceCriteria": string[], "comment": string}
- subtasks: 3 to 8 concrete, actionable steps, each under 90 characters, in execution order.
- acceptanceCriteria: 2 to 6 testable statements that define "done".
- comment: a short plan or risk note for the team, under 400 characters.
Do not repeat existing subtasks. The team's lessons are rules learned from their past feedback: follow them strictly, they override your defaults.`;

export const proposeBreakdown = asyncHandler(async (req, res) => {
    assertCanEdit(req);
    const task = req.task;
    const [lessons, existing] = await Promise.all([
        activeLessons(task.project),
        subtaskTable.find({ task: task._id }).select("title").lean(),
    ]);

    const prompt = [
        `Project: ${req.project.name}${req.project.description ? ` — ${req.project.description}` : ""}`,
        `Task: ${task.title}`,
        `Priority: ${task.priority}`,
        task.tags?.length ? `Tags: ${task.tags.join(", ")}` : "",
        task.description ? `Description:\n${task.description.slice(0, 3000)}` : "",
        existing.length ? `Existing subtasks:\n${existing.map((s) => `- ${s.title}`).join("\n")}` : "",
        lessons.length
            ? `Team lessons (follow these):\n${lessons.map((l, i) => `${i + 1}. ${l.text}`).join("\n")}`
            : "Team lessons: none yet.",
    ]
        .filter(Boolean)
        .join("\n\n");

    const raw = await generateJSON({
        system: PROPOSE_SYSTEM,
        prompt,
        purpose: "teammate.propose",
        context: { projectId: task.project, userId: req.user._id },
    });
    const suggestion = {
        subtasks: cleanList(raw?.subtasks, { max: 10, maxLen: 100 }),
        acceptanceCriteria: cleanList(raw?.acceptanceCriteria, { max: 8, maxLen: 300 }),
        comment: String(raw?.comment || "").trim().slice(0, 1500),
    };
    if (!suggestion.subtasks.length) throw new ApiError(502, "AI did not return any subtasks, please try again");

    const proposal = await AiProposal.create({
        project: task.project,
        task: task._id,
        suggestion,
        requestedBy: req.user._id,
        memoriesUsed: lessons.map((l) => l._id),
    });
    if (lessons.length) {
        await AiMemory.updateMany({ _id: { $in: lessons.map((l) => l._id) } }, { $inc: { timesUsed: 1 } });
    }

    logActivity(req.user._id, "ai_proposed", "task", task._id, { proposal: proposal._id, lessonsUsed: lessons.length }, req, task.project);
    return res.status(201).json(
        new ApiResponse(201, "Proposal created", { ...proposal.toObject(), lessonsUsed: lessons.map((l) => ({ _id: l._id, text: l.text })) })
    );
});

//----------------------- list ------------------------
export const listProposals = asyncHandler(async (req, res) => {
    const filter = { project: req.params.projectId };
    if (req.query.taskId) filter.task = String(req.query.taskId);
    if (req.query.status) filter.status = String(req.query.status);
    const proposals = await AiProposal.find(filter)
        .sort({ createdAt: -1 })
        .limit(50)
        .populate("requestedBy decidedBy", "username fullName avatar")
        .populate("lessonsCreated", "text active");
    return res.status(200).json(new ApiResponse(200, "Proposals fetched", proposals));
});

//----------------------- learning ------------------------
const LESSON_SYSTEM = `You help an AI assistant learn a team's preferences.
Given what the assistant suggested and how the team changed or rejected it, write at most 2 short,
general rules (each under 200 characters) the assistant should follow next time in this project.
Rules must be reusable for other tasks, not about this one task. Skip anything already covered by the
existing rules. Respond with JSON only: {"lessons": string[]} (an empty array if there is nothing new).`;

/** Deterministic fallback so learning still works if the LLM call fails. */
const fallbackLessons = ({ removed, added, reason }) => {
    if (reason) return [`A breakdown was rejected because: "${reason.slice(0, 160)}". Avoid repeating that.`];
    const out = [];
    if (removed.length) out.push(`The team removed steps like ${removed.slice(0, 3).map((s) => `"${s.slice(0, 50)}"`).join(", ")}; avoid suggesting similar steps.`);
    if (added.length) out.push(`The team added steps like ${added.slice(0, 3).map((s) => `"${s.slice(0, 50)}"`).join(", ")}; include similar steps when relevant.`);
    return out;
};

const learnFrom = async ({ proposal, removed, added, editedCriteria, reason, userId }) => {
    const changed = removed.length || added.length || editedCriteria || reason;
    if (!changed) return [];

    const existing = await activeLessons(proposal.project);
    let lessons = [];
    try {
        const out = await generateJSON({
            system: LESSON_SYSTEM,
            prompt: [
                `Suggested subtasks:\n${proposal.suggestion.subtasks.map((s) => `- ${s}`).join("\n")}`,
                reason ? `The team REJECTED the whole suggestion. Reason: ${reason}` : "",
                removed.length ? `Removed by the team:\n${removed.map((s) => `- ${s}`).join("\n")}` : "",
                added.length ? `Added by the team:\n${added.map((s) => `- ${s}`).join("\n")}` : "",
                editedCriteria ? "The team also rewrote the acceptance criteria." : "",
                existing.length ? `Existing rules:\n${existing.map((l) => `- ${l.text}`).join("\n")}` : "",
            ]
                .filter(Boolean)
                .join("\n\n"),
            temperature: 0.2,
            purpose: "teammate.learn",
            context: { projectId: proposal.project, userId },
        });
        lessons = cleanList(out?.lessons, { max: 2, maxLen: 280 });
    } catch {
        lessons = fallbackLessons({ removed, added, reason });
    }

    const known = new Set(existing.map((l) => normalize(l.text)));
    lessons = lessons.filter((l) => !known.has(normalize(l)));
    if (!lessons.length) return [];

    const created = await AiMemory.insertMany(
        lessons.map((text) => ({
            project: proposal.project,
            text,
            source: reason ? "reject" : "edit",
            proposal: proposal._id,
            createdBy: userId,
        }))
    );

    // Keep the prompt focused: retire the oldest learned lessons beyond the cap (manual ones stay)
    const active = await AiMemory.find({ project: proposal.project, active: true, source: { $ne: "manual" } })
        .sort({ createdAt: -1 })
        .select("_id");
    if (active.length > MAX_ACTIVE_LESSONS) {
        await AiMemory.updateMany({ _id: { $in: active.slice(MAX_ACTIVE_LESSONS).map((m) => m._id) } }, { active: false });
    }
    return created;
};

//----------------------- apply ------------------------
export const applyProposal = asyncHandler(async (req, res) => {
    assertCanEdit(req);
    const proposal = await loadProposal(req);
    if (String(proposal.task) !== String(req.task._id)) throw new ApiError(400, "Proposal belongs to another task");
    if (proposal.status !== "pending") throw new ApiError(409, `Proposal was already ${proposal.status}`);

    const subtasks = cleanList(req.body?.subtasks ?? proposal.suggestion.subtasks, { max: 15, maxLen: 100 });
    const acceptanceCriteria = cleanList(req.body?.acceptanceCriteria ?? proposal.suggestion.acceptanceCriteria, { max: 10, maxLen: 300 });
    const comment = String(req.body?.comment ?? proposal.suggestion.comment ?? "").trim().slice(0, 1500);
    if (!subtasks.length && !acceptanceCriteria.length) {
        throw new ApiError(400, "Nothing to apply: keep at least one subtask or criterion, or reject instead");
    }

    const task = req.task;
    if (subtasks.length) {
        await subtaskTable.insertMany(subtasks.map((title) => ({ title, task: task._id, project: task.project, createdBy: req.user._id })));
    }
    if (acceptanceCriteria.length) {
        const block = `\n\n**Acceptance criteria**\n${acceptanceCriteria.map((c) => `- [ ] ${c}`).join("\n")}`;
        const next = `${task.description || ""}${block}`.trim();
        if (next.length > 5000) throw new ApiError(400, "Description would exceed 5000 characters; shorten the criteria");
        await Task.updateOne({ _id: task._id }, { $set: { description: next } });
    }
    if (comment && req.body?.postComment !== false) {
        const created = await Comment.create({
            task: task._id,
            project: task.project,
            author: req.user._id,
            content: `🤖 AI Teammate plan (approved by @${req.user.username}):\n${comment}`,
        });
        const populated = await created.populate("author", "username fullName avatar");
        emitToProject(task.project, "comment_created", { taskId: task._id, comment: populated });
    }

    // What did people change? That is the learning signal.
    const suggested = new Set(proposal.suggestion.subtasks.map(normalize));
    const kept = new Set(subtasks.map(normalize));
    const removed = proposal.suggestion.subtasks.filter((s) => !kept.has(normalize(s)));
    const added = subtasks.filter((s) => !suggested.has(normalize(s)));
    const editedCriteria =
        acceptanceCriteria.map(normalize).join("|") !== proposal.suggestion.acceptanceCriteria.map(normalize).join("|");

    proposal.status = "applied";
    proposal.applied = { subtasks, acceptanceCriteria, comment };
    proposal.decidedBy = req.user._id;
    proposal.decidedAt = new Date();
    const lessons = await learnFrom({ proposal, removed, added, editedCriteria, userId: req.user._id });
    proposal.lessonsCreated = lessons.map((l) => l._id);
    await proposal.save();

    emitToProject(task.project, "subtasks_changed", { taskId: task._id });
    const fresh = await Task.findById(task._id).populate("assignedTo assignedBy", "username fullName email avatar");
    emitToProject(task.project, "task_updated", { task: fresh });
    logActivity(req.user._id, "ai_applied", "task", task._id, { proposal: proposal._id, removed: removed.length, added: added.length, lessons: lessons.length }, req, task.project);

    return res.status(200).json(
        new ApiResponse(200, "Proposal applied", {
            proposal,
            changes: { removed, added, editedCriteria },
            lessonsLearned: lessons.map((l) => ({ _id: l._id, text: l.text })),
        })
    );
});

//----------------------- reject ------------------------
export const rejectProposal = asyncHandler(async (req, res) => {
    assertCanEdit(req);
    const proposal = await loadProposal(req);
    if (String(proposal.task) !== String(req.task._id)) throw new ApiError(400, "Proposal belongs to another task");
    if (proposal.status !== "pending") throw new ApiError(409, `Proposal was already ${proposal.status}`);

    const reason = String(req.body?.reason || "").trim().slice(0, 500);
    if (reason.length < 3) throw new ApiError(400, "Tell the AI why (a few words), so it can learn");

    proposal.status = "rejected";
    proposal.rejectReason = reason;
    proposal.decidedBy = req.user._id;
    proposal.decidedAt = new Date();
    const lessons = await learnFrom({ proposal, removed: [], added: [], reason, userId: req.user._id });
    proposal.lessonsCreated = lessons.map((l) => l._id);
    await proposal.save();

    logActivity(req.user._id, "ai_rejected", "task", req.task._id, { proposal: proposal._id, lessons: lessons.length }, req, proposal.project);
    return res.status(200).json(new ApiResponse(200, "Proposal rejected", { proposal, lessonsLearned: lessons.map((l) => ({ _id: l._id, text: l.text })) }));
});

//----------------------- memory (what the AI learned) ------------------------
export const listMemory = asyncHandler(async (req, res) => {
    const memories = await AiMemory.find({ project: req.params.projectId })
        .sort({ active: -1, createdAt: -1 })
        .populate("createdBy", "username fullName avatar");
    const [applied, rejected] = await Promise.all([
        AiProposal.countDocuments({ project: req.params.projectId, status: "applied" }),
        AiProposal.countDocuments({ project: req.params.projectId, status: "rejected" }),
    ]);
    return res.status(200).json(
        new ApiResponse(200, "AI memory fetched", { memories, stats: { applied, rejected }, aiEnabled: isLLMEnabled() })
    );
});

export const addMemory = asyncHandler(async (req, res) => {
    const text = String(req.body?.text || "").trim();
    if (text.length < 3) throw new ApiError(400, "Lesson text is required");
    const memory = await AiMemory.create({ project: req.params.projectId, text, source: "manual", createdBy: req.user._id });
    logActivity(req.user._id, "ai_memory_added", "project", req.params.projectId, { memory: memory._id }, req, req.params.projectId);
    return res.status(201).json(new ApiResponse(201, "Lesson added", memory));
});

export const updateMemory = asyncHandler(async (req, res) => {
    const memory = await AiMemory.findOne({ _id: req.params.memoryId, project: req.params.projectId });
    if (!memory) throw new ApiError(404, "Lesson not found");
    if (req.body?.text !== undefined) {
        const text = String(req.body.text).trim();
        if (text.length < 3) throw new ApiError(400, "Lesson text is too short");
        memory.text = text;
    }
    if (req.body?.active !== undefined) memory.active = Boolean(req.body.active);
    await memory.save();
    return res.status(200).json(new ApiResponse(200, "Lesson updated", memory));
});

export const deleteMemory = asyncHandler(async (req, res) => {
    const memory = await AiMemory.findOneAndDelete({ _id: req.params.memoryId, project: req.params.projectId });
    if (!memory) throw new ApiError(404, "Lesson not found");
    return res.status(200).json(new ApiResponse(200, "Lesson deleted", { _id: memory._id }));
});
