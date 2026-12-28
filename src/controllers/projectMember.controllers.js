import { asyncHandler } from "../utils/async-handler.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { ProjectMember } from "../models/projectMemberRole.model.js";
import { ProjectTable } from "../models/project.models.js";
import { userTable } from "../models/user.models.js";
import { Notification } from "../models/notification.model.js";
import { emitToUser, emitToProject } from "../config/socket.js";
import { Task } from "../models/task.model.js";
import { logActivity } from "../utils/activity-logger.js";
import { AvailableUserRole } from "../utils/constants.js";
import { isAdminRole } from "../middlewares/project.middleware.js";



export const listProjectMember = asyncHandler (async (req, res) => {
    //get project ID from params
    const {projectId} = req.params;

    // throw error if project ID is not provided or invalid
    if(!projectId) {
        throw new ApiError(400, "Project ID is required")
    }

    // find project members in DB using project ID and populate user details
    const members = await ProjectMember.find({project: projectId}).populate("user", "username fullName email avatar")
    .sort({createdAt: -1})
    




    res.status(200).json(new ApiResponse(200, "Project members listed successfully", members))
})


//-----------------------ADD new member to the project-----------------------------

export const addProjectMember = asyncHandler (async (req, res) => {
    // GET the project ID from request params
    const {projectId} = req.params;

    // throw error if project ID is not provided or invalid
    if(!projectId) {
        throw new ApiError(400, "Project ID is required")
    }

    // get email , role and permission from req.body
    const {email, role = "member", permissions} = req.body;

    if (!email || typeof email !== "string") {
        throw new ApiError(400, "Email is required")
    }
    if (!AvailableUserRole.includes(role)) {
        throw new ApiError(400, `Invalid role. Valid roles: ${AvailableUserRole.join(", ")}`)
    }
    // Members with canManageMembers may invite, but only admins can create other admins
    if (isAdminRole(role) && !isAdminRole(req.membership.role)) {
        throw new ApiError(403, "Only project admins can add another admin")
    }


    // verify project exist 
    const project = await ProjectTable.findById(projectId);
    if(!project) {
        throw new ApiError(404, "Project not found")
    }

    // find user in database using email
    const user = await userTable.findOne({email: email.toLowerCase().trim()})
    if(!user) {
        throw new ApiError(404, "User not found, please ask user to register first")
    }

    // check if user is already a member of the project
    const existingMember = await ProjectMember.findOne({project: projectId, user: user._id})
    if(existingMember) {
        throw new ApiError(400, "User is already a member of the project.you cannot add same user twice")
    }

    // create new project member
    const newMember = await ProjectMember.create({
        project: projectId,
        user: user._id,
        role: role,
        invitedBy: req.user._id,
        permissions: {
            canCreateTasks: permissions?.canCreateTasks  ?? true,
            canEditTasks: permissions?.canEditTasks ?? true,
            canDeleteTasks: permissions?.canDeleteTasks ?? false,
            canManageMembers: permissions?.canManageMembers ?? false,
            canViewReports: permissions?.canViewReports ?? true,
        }
    })

    // update project metadata totalmember ++
    await ProjectTable.findByIdAndUpdate(projectId, {
        $inc: { "metadata.totalMembers": 1 }, // increment total members by 1
        $set: { "metadata.lastActivity": new Date() } // update last activity
    })
    
    // populate user details in the new member object
    const populatedNewMember = await ProjectMember.findById(newMember._id).populate("user", "username fullName email avatar")
    
    // Create and emit notification for the invited user
    if (user._id.toString() !== req.user._id.toString()) {
        const project = await ProjectTable.findById(projectId);
        const notif = await Notification.create({
            recipient: user._id,
            sender: req.user._id,
            type: "project_invite",
            title: "Project Invitation",
            message: `You were added to the project: ${project?.name || 'A new project'}`,
            relatedEntity: projectId,
            entityModel: "Project"
        });
        
        emitToUser(user._id, "new_notification", notif);
    }

    // send response to client
    emitToProject(projectId, "member_added", { member: populatedNewMember })
    logActivity(req.user._id, "added", "member", user._id, { email: user.email, role }, req, projectId)

    res.status(201).json(new ApiResponse(201, "Project member added successfully", populatedNewMember))


})


//-----------------------update member role and permission-----------------------------

export const updateProjectMember = asyncHandler (async (req, res) => {
     // GET the project ID and user ID from request params
    const {projectId, userId} = req.params;

    // throw error if project ID is not provided or invalid
    if(!projectId) {
        throw new ApiError(400, "Project ID is required")
    }
    // GET role and permissions from req.body
     const {role, permissions} = req.body;

     // verify project exist 
     const project = await ProjectTable.findById(projectId);
    if(!project) {
        throw new ApiError(404, "Project not found")
    }

    // find project member in database using project ID and user ID or member ID
    const projectMember = await ProjectMember.findOne({
        project: projectId,
        $or: [
            { user: userId },
            { _id: userId }
        ]
    });
    if(!projectMember) {
        throw new ApiError(404, "Project member not found")
    }

    // only allow admin to update member role and permissions
    if(!isAdminRole(req.membership.role)) {
        throw new ApiError(403, "You are not an admin of this project. Only project admin can update member role and permissions")
    }
    if (role !== undefined && !AvailableUserRole.includes(role)) {
        throw new ApiError(400, `Invalid role. Valid roles: ${AvailableUserRole.join(", ")}`)
    }

    // prevent removing last admin from the project(basic safety)
    if(projectMember.role === "admin" && role && role !== "admin") {
        const adminCount = await ProjectMember.countDocuments({ project: projectId, role: "admin" });
        if (adminCount <= 1) {
            throw new ApiError(400, "This project must atleast have one admin. You cannot remove last admin from the project")
        }
    } 

    // update member role and permissions
    projectMember.role = role ?? projectMember.role;
    projectMember.permissions = {
        canCreateTasks: permissions?.canCreateTasks  ?? projectMember.permissions.canCreateTasks,
        canEditTasks: permissions?.canEditTasks ?? projectMember.permissions.canEditTasks,
        canDeleteTasks: permissions?.canDeleteTasks ?? projectMember.permissions.canDeleteTasks,
        canManageMembers: permissions?.canManageMembers ?? projectMember.permissions.canManageMembers,
        canViewReports: permissions?.canViewReports ?? projectMember.permissions.canViewReports,
    }
    await projectMember.save()

    // populate user details in the updated member object
    await projectMember.populate("user", "username fullName email avatar")

    // send response to client
    res.status(200).json(new ApiResponse(200, "Project member updated successfully", projectMember))
    
})


//-----------------------delete member from the project-----------------------------

export const deleteProjectMember = asyncHandler (async (req, res) => {
    // GET the project ID and user ID from request params
    const {projectId, userId} = req.params;

    // throw error if project ID is not provided or invalid
    if(!projectId) {
        throw new ApiError(400, "Project ID is required")
    }

     // verify project exist 
     const project = await ProjectTable.findById(projectId);
    if(!project) {
        throw new ApiError(404, "Project not found")
    }

    // find project member in database using project ID and user ID or member ID
    const projectMember = await ProjectMember.findOne({
        project: projectId,
        $or: [
            { user: userId },
            { _id: userId }
        ]
    });
    if(!projectMember) {
        throw new ApiError(404, "Project member not found")
    }

     // prevent removing last admin from the project(basic safety)
    if(projectMember.role === "admin") {
        const adminCount = await ProjectMember.countDocuments({ project: projectId, role: "admin" });
        if (adminCount <= 1) {
            throw new ApiError(400, "This project must atleast have one admin. You cannot remove the last admin from the project")
        }
    } 

    // delete member from project
    // Non-admins (with canManageMembers) cannot remove admins
    if (isAdminRole(projectMember.role) && !isAdminRole(req.membership.role)) {
        throw new ApiError(403, "Only project admins can remove another admin")
    }

    await projectMember.deleteOne()

    // Their open tasks go back to the unassigned pool
    await Task.updateMany(
        { project: projectId, assignedTo: projectMember.user, status: { $ne: "done" } },
        { $set: { assignedTo: null } }
    )

    emitToProject(projectId, "member_removed", { userId: projectMember.user })
    logActivity(req.user._id, "removed", "member", projectMember.user, {}, req, projectId)

    // update project metadata totalmember --
    await ProjectTable.findByIdAndUpdate(projectId, {
        $inc: { "metadata.totalMembers": -1 }, // decrement total members by 1
        $set: { "metadata.lastActivity": new Date() } // update last activity
    })

    // send response to client
    res.status(200).json(new ApiResponse(200, "Project member deleted successfully", projectMember))
    
})
