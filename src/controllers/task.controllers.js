import mongoose from "mongoose";
import { asyncHandler } from "../utils/async-handler.js";
import { ProjectTable } from "../models/project.models.js";
import { ApiError } from "../utils/api-error.js";
import { ProjectMember } from "../models/projectMemberRole.model.js";
import { ApiResponse } from "../utils/api-response.js";
import { Task } from "../models/task.model.js";
import { subtaskTable } from "../models/subtask.model.js";
import { Comment } from "../models/comment.model.js";
import { deleteFromS3 } from "../utils/s3-delete.js";
import { signAttachments } from "../utils/s3-sign.js";
import { confirmUploads } from "../utils/direct-upload.js";
import { recordOutcome, safeEstimate } from "../services/estimation.service.js";
import { emitToProject, emitToUser } from "../config/socket.js";
import { logActivity } from "../utils/activity-logger.js";
import { Notification } from "../models/notification.model.js";
import { AvailableTaskStatus, AvailableTaskPriority, TaskStatusEnum } from "../utils/constants.js";
import { isAdminRole } from "../middlewares/project.middleware.js";

const TASK_POPULATE = [
    { path: "assignedTo", select: "username fullName email avatar" },
    { path: "assignedBy", select: "username fullName email avatar" },
    { path: "blockedBy", select: "title number status" },
];

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Multipart forms send arrays as strings; normalise tags into a clean string array. */
const parseTags = (tags) => {
    if (tags === undefined || tags === null) return undefined;
    let list = tags;
    if (typeof tags === "string") {
        try {
            list = JSON.parse(tags);
        } catch {
            list = tags.split(",");
        }
    }
    if (!Array.isArray(list)) return [];
    return [...new Set(list.map((t) => String(t).trim()).filter(Boolean))].slice(0, 20);
};

const parseIdList = (value) => {
    if (value === undefined || value === null || value === "") return undefined;
    let list = value;
    if (typeof value === "string") {
        try {
            list = JSON.parse(value);
        } catch {
            list = value.split(",");
        }
    }
    return Array.isArray(list) ? list.map(String).filter(Boolean) : [];
};

const validateEnums = ({ status, priority }) => {
    if (status !== undefined && !AvailableTaskStatus.includes(status)) {
        throw new ApiError(400, `Invalid status value. Valid options are: ${AvailableTaskStatus.join(", ")}`);
    }
    if (priority !== undefined && !AvailableTaskPriority.includes(priority)) {
        throw new ApiError(400, `Invalid priority value. Valid options are: ${AvailableTaskPriority.join(", ")}`);
    }
};

const assertAssigneeIsMember = async (projectId, assignedTo) => {
    if (!assignedTo) return;
    if (!mongoose.isValidObjectId(assignedTo)) throw new ApiError(400, "Invalid assignee ID");
    const member = await ProjectMember.exists({ project: projectId, user: assignedTo });
    if (!member) throw new ApiError(400, "Assigned user is not a member of the project");
};

/** Dependencies must be tasks of the same project and must not include the task itself. */
const validateBlockedBy = async (projectId, blockedBy, selfId = null) => {
    if (!blockedBy) return undefined;
    const ids = blockedBy.filter((id) => mongoose.isValidObjectId(id) && id !== String(selfId));
    if (ids.length === 0) return [];
    const count = await Task.countDocuments({ _id: { $in: ids }, project: projectId });
    if (count !== ids.length) throw new ApiError(400, "Dependencies must be tasks from the same project");
    return ids;
};

/** Admins can edit anything. Members need canEditTasks and must be the assignee or the creator. */
export const canEditTask = (membership, task, userId) => {
    if (isAdminRole(membership.role)) return true;
    if (!membership.permissions?.canEditTasks) return false;
    const uid = String(userId);
    return String(task.assignedTo || "") === uid || String(task.assignedBy || "") === uid;
};

const notify = async ({ recipient, sender, type, title, message, task, projectId }) => {
    if (!recipient || String(recipient) === String(sender)) return;
    try {
        const notif = await Notification.create({
            recipient,
            sender,
            type,
            title,
            message,
            relatedEntity: task?._id || null,
            entityModel: task ? "Task" : null,
            project: projectId || null,
        });
        emitToUser(recipient, "new_notification", notif);
    } catch (err) {
        console.error("Failed to create notification:", err.message);
    }
};

const mapUploadedFiles = (files = [], userId) =>
    files.map((file) => ({
        url: file.location,
        key: file.key,
        filename: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        uploadedBy: userId,
    }));

//----------------------- create task ------------------------
export const createTask = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const project = req.project;
    const { title, description, assignedTo, dueDate, priority = "medium", estimatedHours } = req.body;
    const status = req.body.status || project.settings?.defaultTaskStatus || TaskStatusEnum.TO_DO;

    if (!title || !String(title).trim()) {
        throw new ApiError(400, "Task title is required");
    }

    validateEnums({ status, priority });
    await assertAssigneeIsMember(projectId, assignedTo);
    const blockedBy = await validateBlockedBy(projectId, parseIdList(req.body.blockedBy));

    // Atomically reserve the next issue number for this project (e.g. WEB-13)
    const counter = await ProjectTable.findByIdAndUpdate(
        projectId,
        { $inc: { taskCounter: 1, "metadata.totalTasks": 1 }, $set: { "metadata.lastActivity": new Date() } },
        { new: true }
    );

    // New tasks go to the bottom of their column
    const last = await Task.findOne({ project: projectId, status }).sort({ position: -1 }).select("position");

    const newTask = new Task({
        number: counter.taskCounter,
        title: String(title).trim(),
        description,
        project: projectId,
        assignedTo: assignedTo || null,
        assignedBy: req.user._id,
        status,
        priority,
        position: (last?.position ?? 0) + 1000,
        dueDate: dueDate || null,
        estimatedHours: estimatedHours || null,
        startedAt: status === TaskStatusEnum.IN_PROGRESS ? new Date() : null,
        completedAt: status === TaskStatusEnum.DONE ? new Date() : null,
        tags: parseTags(req.body.tags) || [],
        blockedBy: blockedBy || [],
        attachments: mapUploadedFiles(req.files, req.user._id),
    });
    // Self-learning estimate from project history (skipped for tasks created as already done)
    if (status !== TaskStatusEnum.DONE) await safeEstimate(newTask);
    await newTask.save();

    if (status === TaskStatusEnum.DONE) {
        await ProjectTable.updateOne({ _id: projectId }, { $inc: { "metadata.completedTasks": 1 } });
    }

    const populated = await Task.findById(newTask._id).populate(TASK_POPULATE);
    emitToProject(projectId, "task_created", { task: populated });

    if (assignedTo) {
        await notify({
            recipient: assignedTo,
            sender: req.user._id,
            type: "task_assigned",
            title: "New Task Assigned",
            message: `You were assigned ${project.key}-${newTask.number}: ${newTask.title}`,
            task: newTask,
            projectId,
        });
    }

    logActivity(req.user._id, "created", "task", newTask._id, { title: newTask.title }, req, projectId);

    return res.status(201).json(new ApiResponse(201, "Task created successfully", populated));
});

//----------------------- list tasks ------------------------
export const listTask = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const { status, priority, assignedTo, tags, search, sort, order, page, limit, dueDateGte, dueDateLte } = req.query;

    const filter = { project: projectId };

    if (status) filter.status = { $in: String(status).split(",") };
    if (priority) filter.priority = { $in: String(priority).split(",") };
    if (assignedTo === "unassigned") filter.assignedTo = null;
    else if (assignedTo === "me") filter.assignedTo = req.user._id;
    else if (assignedTo && mongoose.isValidObjectId(assignedTo)) filter.assignedTo = assignedTo;
    if (tags) filter.tags = { $in: String(tags).split(",") };

    if (search) {
        const term = String(search).trim().slice(0, 100);
        const numberMatch = term.match(/^(?:[A-Za-z]+-)?(\d+)$/); // "WEB-12" or "12"
        filter.$or = [
            { title: { $regex: escapeRegex(term), $options: "i" } },
            { description: { $regex: escapeRegex(term), $options: "i" } },
            ...(numberMatch ? [{ number: Number(numberMatch[1]) }] : []),
        ];
    }

    if (dueDateGte || dueDateLte) {
        filter.dueDate = {};
        if (dueDateGte) filter.dueDate.$gte = new Date(dueDateGte);
        if (dueDateLte) filter.dueDate.$lte = new Date(dueDateLte);
    }

    // Board views need every task at once, so allow up to 500 per page
    const pageNumber = Math.max(1, parseInt(page) || 1);
    const limitNumber = Math.min(500, Math.max(1, parseInt(limit) || 100));
    const skip = (pageNumber - 1) * limitNumber;

    const validSort = ["createdAt", "updatedAt", "dueDate", "priority", "status", "position", "number", "title"];
    const sortField = validSort.includes(sort) ? sort : "position";
    const defaultAsc = ["dueDate", "position", "number", "title"].includes(sortField);
    const sortOrder = order === "asc" ? 1 : order === "desc" ? -1 : defaultAsc ? 1 : -1;

    const [tasks, totalCount] = await Promise.all([
        Task.find(filter)
            .populate(TASK_POPULATE)
            .sort({ [sortField]: sortOrder, _id: 1 })
            .skip(skip)
            .limit(limitNumber),
        Task.countDocuments(filter),
    ]);

    // Card badges: "3/5 subtasks", "4 comments"
    const taskIds = tasks.map((t) => t._id);
    const [subtaskCounts, commentCounts] = await Promise.all([
        subtaskTable.aggregate([
            { $match: { task: { $in: taskIds } } },
            { $group: { _id: "$task", total: { $sum: 1 }, done: { $sum: { $cond: ["$isCompleted", 1, 0] } } } },
        ]),
        Comment.aggregate([{ $match: { task: { $in: taskIds } } }, { $group: { _id: "$task", total: { $sum: 1 } } }]),
    ]);
    const subMap = new Map(subtaskCounts.map((s) => [String(s._id), s]));
    const comMap = new Map(commentCounts.map((c) => [String(c._id), c.total]));
    const enriched = tasks.map((t) => {
        const obj = t.toObject();
        const s = subMap.get(String(t._id));
        obj.subtaskStats = { total: s?.total || 0, done: s?.done || 0 };
        obj.commentCount = comMap.get(String(t._id)) || 0;
        obj.issueKey = `${req.project.key}-${t.number ?? "?"}`;
        return obj;
    });

    return res.status(200).json(
        new ApiResponse(200, "Tasks retrieved successfully", {
            tasks: enriched,
            projectKey: req.project.key,
            pagination: {
                total: totalCount,
                page: pageNumber,
                limit: limitNumber,
                totalPages: Math.ceil(totalCount / limitNumber),
            },
        })
    );
});

//----------------------- tasks assigned to me (all projects) ------------------------
export const listMyTasks = asyncHandler(async (req, res) => {
    const memberships = await ProjectMember.find({ user: req.user._id }).select("project");
    const projectIds = memberships.map((m) => m.project);

    const projects = await ProjectTable.find({ _id: { $in: projectIds }, isArchived: false }).select("name key");
    const activeIds = projects.map((p) => p._id);

    const filter = { project: { $in: activeIds } };
    if (req.query.scope !== "all") filter.assignedTo = req.user._id;
    if (req.query.status) filter.status = { $in: String(req.query.status).split(",") };

    const tasks = await Task.find(filter)
        .populate(TASK_POPULATE)
        .populate("project", "name key")
        .sort({ dueDate: 1, createdAt: -1 })
        .limit(500);

    return res.status(200).json(new ApiResponse(200, "Tasks retrieved successfully", { tasks }));
});

//----------------------- get task details ------------------------
export const getTaskDetails = asyncHandler(async (req, res) => {
    const task = await Task.findById(req.task._id).populate(TASK_POPULATE);
    const data = task.toObject();
    data.attachments = await signAttachments(task.attachments);
    data.issueKey = `${req.project.key}-${task.number}`;
    return res.status(200).json(new ApiResponse(200, "Task details fetched successfully", data));
});

//----------------------- update task ------------------------
export const updateTask = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const task = req.task;
    const membership = req.membership;
    const isAdmin = isAdminRole(membership.role);

    if (!canEditTask(membership, task, req.user._id)) {
        throw new ApiError(403, "You can only update tasks assigned to or created by you");
    }

    const { title, description, assignedTo, dueDate, priority, status, actualHours, estimatedHours } = req.body;
    const tags = parseTags(req.body.tags);
    const blockedByInput = parseIdList(req.body.blockedBy);

    validateEnums({ status, priority });

    // Only admins can hand a task to someone else
    if (assignedTo !== undefined && !isAdmin && String(assignedTo || "") !== String(task.assignedTo || "")) {
        if (String(assignedTo) !== String(req.user._id)) {
            throw new ApiError(403, "Only project admins can reassign tasks to other members");
        }
    }
    if (assignedTo) await assertAssigneeIsMember(projectId, assignedTo);

    // Only validate "past due date" when the date actually changes
    if (dueDate && String(new Date(dueDate).getTime()) !== String(task.dueDate?.getTime())) {
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        if (new Date(dueDate) < startOfToday) throw new ApiError(400, "Due date cannot be in the past");
    }

    const blockedBy = await validateBlockedBy(projectId, blockedByInput, task._id);

    // A task cannot be finished while its blockers are still open
    const previousStatus = task.status;
    const statusChanged = status !== undefined && status !== previousStatus;
    if (statusChanged && status === TaskStatusEnum.DONE) {
        const blockers = blockedBy ?? task.blockedBy;
        if (blockers?.length) {
            const openBlockers = await Task.find({ _id: { $in: blockers }, status: { $ne: TaskStatusEnum.DONE } }).select("number title");
            if (openBlockers.length) {
                const list = openBlockers.map((b) => `${req.project.key}-${b.number}`).join(", ");
                throw new ApiError(409, `This task is blocked by unfinished tasks: ${list}`);
            }
        }
    }

    const previousAssignee = task.assignedTo ? String(task.assignedTo) : null;

    if (title !== undefined) task.title = String(title).trim();
    if (description !== undefined) task.description = description;
    if (assignedTo !== undefined) task.assignedTo = assignedTo || null;
    if (dueDate !== undefined) task.dueDate = dueDate || null;
    if (priority !== undefined) task.priority = priority;
    if (actualHours !== undefined) task.actualHours = actualHours;
    if (estimatedHours !== undefined) task.estimatedHours = estimatedHours;
    if (tags !== undefined) task.tags = tags;
    if (blockedBy !== undefined) task.blockedBy = blockedBy;

    if (statusChanged) {
        task.status = status;
        if (status === TaskStatusEnum.IN_PROGRESS && !task.startedAt) task.startedAt = new Date();
        if (status === TaskStatusEnum.DONE) task.completedAt = new Date();
        if (previousStatus === TaskStatusEnum.DONE) task.completedAt = null;

        // Moving to a new column puts the card at the bottom unless reorder sets it explicitly
        const last = await Task.findOne({ project: projectId, status }).sort({ position: -1 }).select("position");
        task.position = (last?.position ?? 0) + 1000;
    }

    const estimateInputsChanged = ['assignedTo', 'tags', 'priority'].some((f) => task.isModified(f));
    if (task.status !== TaskStatusEnum.DONE && (estimateInputsChanged || !task.aiEstimate?.days)) await safeEstimate(task);

    await task.save();
    if (statusChanged && status === TaskStatusEnum.DONE) await recordOutcome(task);

    const completedDelta =
        statusChanged && status === TaskStatusEnum.DONE ? 1 : statusChanged && previousStatus === TaskStatusEnum.DONE ? -1 : 0;
    await ProjectTable.updateOne(
        { _id: projectId },
        { $set: { "metadata.lastActivity": new Date() }, ...(completedDelta ? { $inc: { "metadata.completedTasks": completedDelta } } : {}) }
    );

    const populatedTask = await Task.findById(task._id).populate(TASK_POPULATE);
    emitToProject(projectId, "task_updated", { task: populatedTask });

    const issueKey = `${req.project.key}-${task.number}`;
    const actorName = req.user.fullName || req.user.username || "A member";

    // Notify the new assignee
    const newAssignee = task.assignedTo ? String(task.assignedTo) : null;
    if (newAssignee && newAssignee !== previousAssignee) {
        await notify({
            recipient: newAssignee,
            sender: req.user._id,
            type: "task_assigned",
            title: "Task Assigned To You",
            message: `${actorName} assigned you ${issueKey}: ${task.title}`,
            task,
            projectId,
        });
    }

    // Notify admins + task creator about status changes
    if (statusChanged) {
        const admins = await ProjectMember.find({ project: projectId, role: { $in: ["admin", "project_admin"] } }).select("user");
        const recipients = new Set(admins.map((a) => String(a.user)));
        if (task.assignedBy) recipients.add(String(task.assignedBy));
        for (const recipient of recipients) {
            await notify({
                recipient,
                sender: req.user._id,
                type: status === TaskStatusEnum.DONE ? "task_completed" : "task_updated",
                title: status === TaskStatusEnum.DONE ? "Task Completed! 🎉" : "Task Status Updated",
                message: `${actorName} moved ${issueKey} "${task.title}" to ${status}`,
                task,
                projectId,
            });
        }
    }

    logActivity(req.user._id, "updated", "task", task._id, req.body, req, projectId);

    return res.status(200).json(new ApiResponse(200, "Task updated successfully", populatedTask));
});

//----------------------- reorder (drag & drop) ------------------------
// Body: { taskId, status, orderedIds: [ids of the destination column, in order] }
export const reorderTasks = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const { taskId, status, orderedIds } = req.body;

    validateEnums({ status });
    if (!status || !Array.isArray(orderedIds) || !mongoose.isValidObjectId(taskId)) {
        throw new ApiError(400, "taskId, status and orderedIds[] are required");
    }
    if (!orderedIds.map(String).includes(String(taskId))) {
        throw new ApiError(400, "orderedIds must include the moved task");
    }

    const task = await Task.findOne({ _id: taskId, project: projectId });
    if (!task) throw new ApiError(404, "Task not found in this project");
    if (!canEditTask(req.membership, task, req.user._id)) {
        throw new ApiError(403, "You can only move tasks assigned to or created by you");
    }

    const previousStatus = task.status;
    const statusChanged = previousStatus !== status;

    if (statusChanged && status === TaskStatusEnum.DONE && task.blockedBy?.length) {
        const open = await Task.countDocuments({ _id: { $in: task.blockedBy }, status: { $ne: TaskStatusEnum.DONE } });
        if (open) throw new ApiError(409, "This task is blocked by unfinished tasks");
    }

    // Re-number only tasks that really live in this column of this project
    const ids = orderedIds.filter((id) => mongoose.isValidObjectId(id));
    const ops = ids.map((id, index) => ({
        updateOne: {
            filter: { _id: id, project: projectId, ...(String(id) === String(taskId) ? {} : { status }) },
            update: { $set: { position: (index + 1) * 1000 } },
        },
    }));
    if (ops.length) await Task.bulkWrite(ops);

    if (statusChanged) {
        task.status = status;
        if (status === TaskStatusEnum.IN_PROGRESS && !task.startedAt) task.startedAt = new Date();
        if (status === TaskStatusEnum.DONE) task.completedAt = new Date();
        if (previousStatus === TaskStatusEnum.DONE) task.completedAt = null;
        task.position = (ids.indexOf(String(taskId)) + 1) * 1000;
        await task.save();
        if (status === TaskStatusEnum.DONE) await recordOutcome(task);

        const delta = status === TaskStatusEnum.DONE ? 1 : previousStatus === TaskStatusEnum.DONE ? -1 : 0;
        if (delta) await ProjectTable.updateOne({ _id: projectId }, { $inc: { "metadata.completedTasks": delta } });
        logActivity(req.user._id, "moved", "task", task._id, { from: previousStatus, to: status, title: task.title }, req, projectId);
    }

    const columnTasks = await Task.find({ project: projectId, status }).select("_id position status");
    emitToProject(projectId, "tasks_reordered", {
        status,
        taskId,
        positions: columnTasks.map((t) => ({ _id: t._id, position: t.position, status: t.status })),
    });

    return res.status(200).json(new ApiResponse(200, "Tasks reordered successfully", { status, positions: columnTasks }));
});

//----------------------- attachments ------------------------
export const addTaskAttachments = asyncHandler(async (req, res) => {
    const task = req.task;
    if (!canEditTask(req.membership, task, req.user._id)) {
        throw new ApiError(403, "You cannot add attachments to this task");
    }
    const added = req.files?.length
        ? mapUploadedFiles(req.files, req.user._id)
        : await confirmUploads({ scope: "task", entityId: task._id, files: req.body?.files, userId: req.user._id });
    if (!added.length) throw new ApiError(400, "No files uploaded");

    task.attachments.push(...added);
    await task.save();

    const populated = await Task.findById(task._id).populate(TASK_POPULATE);
    emitToProject(req.params.projectId, "task_updated", { task: populated });
    logActivity(req.user._id, "uploaded", "task", task._id, { files: added.length }, req, req.params.projectId);

    return res.status(200).json(new ApiResponse(200, "Attachments uploaded successfully", populated));
});

export const deleteTaskAttachment = asyncHandler(async (req, res) => {
    const task = req.task;
    const attachment = task.attachments.id(req.params.attachmentId);
    if (!attachment) throw new ApiError(404, "Attachment not found");

    const isOwner = String(attachment.uploadedBy) === String(req.user._id);
    if (!isOwner && !isAdminRole(req.membership.role)) {
        throw new ApiError(403, "Only the uploader or an admin can delete this attachment");
    }

    if (attachment.key) await deleteFromS3(attachment.key);
    attachment.deleteOne();
    await task.save();

    const populated = await Task.findById(task._id).populate(TASK_POPULATE);
    emitToProject(req.params.projectId, "task_updated", { task: populated });

    return res.status(200).json(new ApiResponse(200, "Attachment deleted successfully", populated));
});

//----------------------- delete task ------------------------
export const deleteTask = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const task = req.task;

    // Clean up S3 files (best effort, never blocks deletion)
    const keys = task.attachments.map((a) => a.key).filter(Boolean);
    await Promise.allSettled(keys.map((key) => deleteFromS3(key)));

    await Promise.all([
        Task.deleteOne({ _id: task._id }),
        subtaskTable.deleteMany({ task: task._id }),
        Comment.deleteMany({ task: task._id }),
        Task.updateMany({ project: projectId, blockedBy: task._id }, { $pull: { blockedBy: task._id } }),
        ProjectTable.updateOne(
            { _id: projectId },
            {
                $inc: { "metadata.totalTasks": -1, ...(task.status === TaskStatusEnum.DONE ? { "metadata.completedTasks": -1 } : {}) },
                $set: { "metadata.lastActivity": new Date() },
            }
        ),
    ]);

    emitToProject(projectId, "task_deleted", { taskId: task._id });
    logActivity(req.user._id, "deleted", "task", task._id, { title: task.title }, req, projectId);

    return res.status(200).json(new ApiResponse(200, "Task deleted successfully", { taskId: task._id }));
});
