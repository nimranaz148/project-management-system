import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { ProjectTable, deriveProjectKey } from "../models/project.models.js";
import { ProjectMember } from "../models/projectMemberRole.model.js";
import { Task } from "../models/task.model.js";
import { logActivity } from "../utils/activity-logger.js";
import { emitToProject } from "../config/socket.js";
import { TaskStatusEnum } from "../utils/constants.js";

const ADMIN_PERMISSIONS = {
    canCreateTasks: true,
    canEditTasks: true,
    canDeleteTasks: true,
    canManageMembers: true,
    canViewReports: true,
};

//----------------------- create project -----------------------------
export const createProject = asyncHandler(async (req, res) => {
    const { name, description = "", settings = {}, key } = req.body;

    const duplicate = await ProjectTable.exists({ createdBy: req.user._id, name: name.trim() });
    if (duplicate) {
        throw new ApiError(409, "You already have a project with this name");
    }

    const project = await ProjectTable.create({
        name: name.trim(),
        key: (key || deriveProjectKey(name)).toUpperCase(),
        description: description.trim(),
        createdBy: req.user._id,
        settings: {
            visibility: settings.visibility || "private",
            defaultTaskStatus: settings.defaultTaskStatus || TaskStatusEnum.TO_DO,
            allowGuestAccess: settings.allowGuestAccess || false,
        },
    });

    // Creator becomes admin. If this fails, roll back the project so no orphan is left behind.
    try {
        await ProjectMember.create({
            user: req.user._id,
            project: project._id,
            role: "admin",
            invitedBy: req.user._id,
            permissions: ADMIN_PERMISSIONS,
        });
    } catch (err) {
        await ProjectTable.deleteOne({ _id: project._id });
        throw err;
    }

    logActivity(req.user._id, "created", "project", project._id, { name: project.name }, req, project._id);

    res.status(201).json(new ApiResponse(201, "Project created successfully", project));
});

//----------------------- list my projects -----------------------------
export const listMyProjects = asyncHandler(async (req, res) => {
    const memberships = await ProjectMember.find({ user: req.user._id }).populate("project").sort({ createdAt: -1 });

    const active = memberships.filter((m) => m.project && !m.project.isArchived);
    const projectIds = active.map((m) => m.project._id);

    // Live counts (metadata can drift; these are the source of truth for the dashboard)
    const counts = await Task.aggregate([
        { $match: { project: { $in: projectIds } } },
        {
            $group: {
                _id: "$project",
                total: { $sum: 1 },
                completed: { $sum: { $cond: [{ $eq: ["$status", TaskStatusEnum.DONE] }, 1, 0] } },
                overdue: {
                    $sum: {
                        $cond: [
                            { $and: [{ $ne: ["$status", TaskStatusEnum.DONE] }, { $ne: ["$dueDate", null] }, { $lt: ["$dueDate", new Date()] }] },
                            1,
                            0,
                        ],
                    },
                },
            },
        },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c]));

    const projects = active.map((m) => {
        const c = countMap.get(String(m.project._id)) || { total: 0, completed: 0, overdue: 0 };
        return {
            project: m.project,
            role: m.role,
            permissions: m.permissions,
            stats: {
                totalTasks: c.total,
                completedTasks: c.completed,
                overdueTasks: c.overdue,
                progress: c.total ? Math.round((c.completed / c.total) * 100) : 0,
            },
        };
    });

    res.status(200).json(new ApiResponse(200, "Projects listed successfully", projects));
});

//----------------------- get project details -----------------------------
export const getProjectDetails = asyncHandler(async (req, res) => {
    res.status(200).json(
        new ApiResponse(200, "Project details fetched successfully", {
            project: req.project,
            role: req.membership.role,
            permissions: req.membership.permissions,
        })
    );
});

//----------------------- update project (admin) -----------------------------
export const updateProject = asyncHandler(async (req, res) => {
    const project = req.project;
    const { name, description, settings } = req.body;

    if (name !== undefined && name.trim() !== project.name) {
        const duplicate = await ProjectTable.exists({ createdBy: project.createdBy, name: name.trim(), _id: { $ne: project._id } });
        if (duplicate) throw new ApiError(409, "A project with this name already exists");
        project.name = name.trim();
    }
    if (description !== undefined) project.description = description.trim();
    if (settings) {
        project.settings = {
            visibility: settings.visibility ?? project.settings.visibility,
            defaultTaskStatus: settings.defaultTaskStatus ?? project.settings.defaultTaskStatus,
            allowGuestAccess: settings.allowGuestAccess ?? project.settings.allowGuestAccess,
        };
    }
    project.metadata.lastActivity = Date.now();
    await project.save();

    emitToProject(project._id, "project_updated", { project });
    logActivity(req.user._id, "updated", "project", project._id, req.body, req, project._id);

    res.status(200).json(new ApiResponse(200, "Project updated successfully", project));
});

//----------------------- archive project (admin) -----------------------------
export const deleteProject = asyncHandler(async (req, res) => {
    const project = req.project;

    project.isArchived = true;
    project.archivedAt = Date.now();
    await project.save();

    emitToProject(project._id, "project_archived", { projectId: project._id });
    logActivity(req.user._id, "archived", "project", project._id, {}, req, project._id);

    res.status(200).json(new ApiResponse(200, "Project archived successfully", null));
});

//----------------------- list archived projects (admin of each) -----------------------------
export const listArchivedProjects = asyncHandler(async (req, res) => {
    const memberships = await ProjectMember.find({ user: req.user._id, role: { $in: ["admin", "project_admin"] } }).populate("project");
    const archived = memberships.filter((m) => m.project?.isArchived).map((m) => ({ project: m.project, role: m.role }));
    res.status(200).json(new ApiResponse(200, "Archived projects listed successfully", archived));
});

//----------------------- restore archived project (admin) -----------------------------
export const restoreProject = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const membership = await ProjectMember.findOne({ project: projectId, user: req.user._id, role: { $in: ["admin", "project_admin"] } });
    if (!membership) throw new ApiError(403, "Only a project admin can restore this project");

    const project = await ProjectTable.findOneAndUpdate(
        { _id: projectId, isArchived: true },
        { $set: { isArchived: false, archivedAt: null } },
        { new: true }
    );
    if (!project) throw new ApiError(404, "Archived project not found");

    logActivity(req.user._id, "restored", "project", project._id, {}, req, project._id);
    res.status(200).json(new ApiResponse(200, "Project restored successfully", project));
});
