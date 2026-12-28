import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { AiProposal } from "../models/aiProposal.model.js";
import { AiSignal } from "../models/aiSignal.model.js";
import { subtaskTable } from "../models/subtask.model.js";
import { Comment } from "../models/comment.model.js";
import { Task } from "../models/task.model.js";
import { cleanList } from "../services/llm.service.js";
import { getCurrentMemory } from "../services/memory.service.js";
import { generatePlan, normalize } from "../services/teammate.service.js";
import { canEditTask } from "./task.controllers.js";
import { emitToProject } from "../config/socket.js";
import { logActivity } from "../utils/activity-logger.js";

/**
 * AI Teammate (the task loop): suggests a breakdown for a task. Human-in-the-loop: a suggestion
 * is a proposal that changes nothing until a person applies (possibly edited) or rejects it.
 * How the person treated it is saved as a signal; the dreaming loop (learning.service) turns
 * repeated signals into lessons that must pass a gate and an admin before the AI reads them.
 */

const assertCanEdit = (req) => {
    if (!canEditTask(req.membership, req.task, req.user._id)) {
        throw new ApiError(403, "You cannot change this task");
    }
};

const loadPendingProposal = async (req) => {
    const proposal = await AiProposal.findOne({ _id: req.params.proposalId, project: req.params.projectId });
    if (!proposal) throw new ApiError(404, "Proposal not found");
    if (String(proposal.task) !== String(req.task._id)) throw new ApiError(400, "Proposal belongs to another task");
    if (proposal.status !== "pending") throw new ApiError(409, `Proposal was already ${proposal.status}`);
    return proposal;
};

//----------------------- propose ------------------------
export const proposeBreakdown = asyncHandler(async (req, res) => {
    assertCanEdit(req);
    const task = req.task;
    const [memory, existing] = await Promise.all([
        getCurrentMemory(task.project),
        subtaskTable.find({ task: task._id }).select("title").lean(),
    ]);

    const suggestion = await generatePlan({
        project: req.project,
        task,
        existingSubtasks: existing.map((s) => s.title),
        lessons: memory.lessons.map((l) => l.text),
        context: { projectId: task.project, userId: req.user._id },
    });
    if (!suggestion.subtasks.length) throw new ApiError(502, "AI did not return any subtasks, please try again");

    const proposal = await AiProposal.create({
        project: task.project,
        task: task._id,
        suggestion,
        requestedBy: req.user._id,
        memoryVersion: memory.version,
    });

    logActivity(req.user._id, "ai_proposed", "task", task._id, { proposal: proposal._id, memoryVersion: memory.version }, req, task.project);
    return res.status(201).json(
        new ApiResponse(201, "Proposal created", { ...proposal.toObject(), lessonsUsed: memory.lessons.length })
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
        .populate("requestedBy decidedBy", "username fullName avatar");
    return res.status(200).json(new ApiResponse(200, "Proposals fetched", proposals));
});

//----------------------- apply ------------------------
export const applyProposal = asyncHandler(async (req, res) => {
    assertCanEdit(req);
    const proposal = await loadPendingProposal(req);

    const subtasks = cleanList(req.body?.subtasks ?? proposal.suggestion.subtasks, { max: 15, maxLen: 100 });
    const acceptanceCriteria = cleanList(req.body?.acceptanceCriteria ?? proposal.suggestion.acceptanceCriteria, { max: 10, maxLen: 300 });
    const comment = String(req.body?.comment ?? proposal.suggestion.comment ?? "").trim().slice(0, 1500);
    if (!subtasks.length && !acceptanceCriteria.length) {
        throw new ApiError(400, "Nothing to apply: keep at least one subtask or criterion, or reject instead");
    }

    const task = req.task;
    if (acceptanceCriteria.length) {
        const block = `\n\n**Acceptance criteria**\n${acceptanceCriteria.map((c) => `- [ ] ${c}`).join("\n")}`;
        const next = `${task.description || ""}${block}`.trim();
        if (next.length > 5000) throw new ApiError(400, "Description would exceed 5000 characters; shorten the criteria");
        await Task.updateOne({ _id: task._id }, { $set: { description: next } });
    }
    if (subtasks.length) {
        await subtaskTable.insertMany(subtasks.map((title) => ({ title, task: task._id, project: task.project, createdBy: req.user._id })));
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

    // What did the person change? Saved as a signal for the dreaming loop.
    const suggested = new Set(proposal.suggestion.subtasks.map(normalize));
    const kept = new Set(subtasks.map(normalize));
    const removed = proposal.suggestion.subtasks.filter((s) => !kept.has(normalize(s)));
    const added = subtasks.filter((s) => !suggested.has(normalize(s)));
    const editedCriteria =
        acceptanceCriteria.map(normalize).join("|") !== proposal.suggestion.acceptanceCriteria.map(normalize).join("|");
    const kind = removed.length || added.length || editedCriteria ? "edited" : "accepted";

    await AiSignal.create({
        project: task.project,
        task: task._id,
        proposal: proposal._id,
        kind,
        removed,
        added,
        editedCriteria,
        user: req.user._id,
    });

    proposal.status = "applied";
    proposal.applied = { subtasks, acceptanceCriteria, comment };
    proposal.decidedBy = req.user._id;
    proposal.decidedAt = new Date();
    await proposal.save();

    emitToProject(task.project, "subtasks_changed", { taskId: task._id });
    const fresh = await Task.findById(task._id).populate("assignedTo assignedBy", "username fullName email avatar");
    emitToProject(task.project, "task_updated", { task: fresh });
    logActivity(req.user._id, "ai_applied", "task", task._id, { proposal: proposal._id, kind, removed: removed.length, added: added.length }, req, task.project);

    return res.status(200).json(
        new ApiResponse(200, "Proposal applied", { proposal, feedback: { kind, removed, added, editedCriteria } })
    );
});

//----------------------- reject ------------------------
export const rejectProposal = asyncHandler(async (req, res) => {
    assertCanEdit(req);
    const proposal = await loadPendingProposal(req);

    const reason = String(req.body?.reason || "").trim().slice(0, 500);
    if (reason.length < 3) throw new ApiError(400, "Tell the AI why (a few words), so it can learn");

    await AiSignal.create({
        project: proposal.project,
        task: proposal.task,
        proposal: proposal._id,
        kind: "rejected",
        reason,
        user: req.user._id,
    });

    proposal.status = "rejected";
    proposal.rejectReason = reason;
    proposal.decidedBy = req.user._id;
    proposal.decidedAt = new Date();
    await proposal.save();

    logActivity(req.user._id, "ai_rejected", "task", req.task._id, { proposal: proposal._id }, req, proposal.project);
    return res.status(200).json(new ApiResponse(200, "Proposal rejected", { proposal, feedback: { kind: "rejected" } }));
});
