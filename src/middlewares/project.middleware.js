// src/middlewares/project.middleware.js

import mongoose from "mongoose";
import { ProjectMember } from "../models/projectMemberRole.model.js";
import { ProjectTable } from "../models/project.models.js";
import { Task } from "../models/task.model.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { UserRolesEnum } from "../utils/constants.js";

const isAdminRole = (role) => role === UserRolesEnum.ADMIN || role === UserRolesEnum.PROJECT_ADMIN;

/**
 * Verifies the logged-in user is a member of :projectId and the project is not archived.
 * Attaches req.membership and req.project.
 */
export const requireProjectMember = asyncHandler(async (req, res, next) => {
    const { projectId } = req.params;

    if (!mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project ID");
    }

    const [membership, project] = await Promise.all([
        ProjectMember.findOne({ project: projectId, user: req.user._id }),
        ProjectTable.findById(projectId),
    ]);

    if (!project || project.isArchived) {
        throw new ApiError(404, "Project not found or is archived");
    }
    if (!membership) {
        throw new ApiError(403, "Access denied. You are not a member of this project");
    }

    req.membership = membership;
    req.project = project;
    next();
});

/**
 * Loads :taskId and guarantees it belongs to :projectId (prevents cross-project IDOR).
 * Must run after requireProjectMember. Attaches req.task.
 */
export const requireTaskInProject = asyncHandler(async (req, res, next) => {
    const { projectId, taskId } = req.params;

    if (!mongoose.isValidObjectId(taskId)) {
        throw new ApiError(400, "Invalid task ID");
    }

    const task = await Task.findOne({ _id: taskId, project: projectId });
    if (!task) {
        throw new ApiError(404, "Task not found in this project");
    }

    req.task = task;
    next();
});

/**
 * For routes that only receive :taskId (e.g. AI endpoints): loads the task,
 * then verifies the user is a member of the task's project.
 */
export const requireTaskAccess = asyncHandler(async (req, res, next) => {
    const { taskId } = req.params;

    if (!mongoose.isValidObjectId(taskId)) {
        throw new ApiError(400, "Invalid task ID");
    }

    const task = await Task.findById(taskId);
    if (!task) {
        throw new ApiError(404, "Task not found");
    }

    const membership = await ProjectMember.findOne({ project: task.project, user: req.user._id });
    if (!membership) {
        throw new ApiError(403, "Access denied. You are not a member of this task's project");
    }

    req.task = task;
    req.membership = membership;
    next();
});

/** Only project admins may continue. */
export const requireProjectAdmin = (req, res, next) => {
    if (!req.membership) {
        throw new ApiError(403, "Access denied. You are not a member of this project");
    }
    if (!isAdminRole(req.membership.role)) {
        throw new ApiError(403, "Access denied. You are not an admin of this project");
    }
    next();
};

/**
 * Generic permission guard: admins always pass, members need the given permission flag.
 * Usage: requirePermission("canDeleteTasks")
 */
export const requirePermission = (permission) => (req, res, next) => {
    if (!req.membership) {
        throw new ApiError(403, "Access denied. You are not a member of this project");
    }
    if (isAdminRole(req.membership.role) || req.membership.permissions?.[permission]) {
        return next();
    }
    throw new ApiError(403, `Access denied. Missing permission: ${permission}`);
};

// Backwards-compatible alias
export const requireCanCreateTask = requirePermission("canCreateTasks");

export { isAdminRole };
