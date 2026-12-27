import mongoose from "mongoose";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { Comment } from "../models/comment.model.js";
import { ProjectMember } from "../models/projectMemberRole.model.js";
import { Notification } from "../models/notification.model.js";
import { emitToProject, emitToUser } from "../config/socket.js";
import { logActivity } from "../utils/activity-logger.js";
import { isAdminRole } from "../middlewares/project.middleware.js";

const AUTHOR_FIELDS = "username fullName email avatar";
const ALLOWED_REACTIONS = ["👍", "🎉", "❤️", "🚀", "👀", "😄"];

/** Find @username tokens in the text and resolve them to members of this project only. */
const resolveMentions = async (projectId, content) => {
    const usernames = [...new Set((content.match(/@([a-z0-9_.-]{2,30})/gi) || []).map((m) => m.slice(1).toLowerCase()))];
    if (usernames.length === 0) return [];

    const members = await ProjectMember.find({ project: projectId }).populate("user", "username");
    return members.filter((m) => m.user && usernames.includes(m.user.username)).map((m) => m.user._id);
};

const populateComment = (query) => query.populate("author", AUTHOR_FIELDS).populate("mentions", "username fullName");

//----------------------- list comments for a task ------------------------
export const listComments = asyncHandler(async (req, res) => {
    const comments = await populateComment(Comment.find({ task: req.task._id }).sort({ createdAt: 1 }).limit(500));
    return res.status(200).json(new ApiResponse(200, "Comments fetched successfully", comments));
});

//----------------------- create comment ------------------------
export const createComment = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const task = req.task;
    const content = String(req.body.content || "").trim();
    const { parent } = req.body;

    if (!content) throw new ApiError(400, "Comment cannot be empty");

    if (parent) {
        if (!mongoose.isValidObjectId(parent)) throw new ApiError(400, "Invalid parent comment");
        const parentComment = await Comment.findOne({ _id: parent, task: task._id });
        if (!parentComment) throw new ApiError(404, "Parent comment not found");
    }

    const mentions = await resolveMentions(projectId, content);

    const comment = await Comment.create({
        task: task._id,
        project: projectId,
        author: req.user._id,
        content,
        mentions,
        parent: parent || null,
    });

    const populated = await populateComment(Comment.findById(comment._id));
    emitToProject(projectId, "comment_created", { taskId: task._id, comment: populated });

    // Notify: mentioned users get "mention", assignee/creator get "comment"
    const issueKey = `${req.project.key}-${task.number}`;
    const actor = req.user.fullName || req.user.username;
    const notified = new Set([String(req.user._id)]);

    const send = async (recipient, type, title, message) => {
        const id = String(recipient);
        if (notified.has(id)) return;
        notified.add(id);
        const notif = await Notification.create({
            recipient,
            sender: req.user._id,
            type,
            title,
            message,
            relatedEntity: task._id,
            entityModel: "Task",
            project: projectId,
        });
        emitToUser(recipient, "new_notification", notif);
    };

    try {
        for (const userId of mentions) {
            await send(userId, "mention", "You were mentioned", `${actor} mentioned you on ${issueKey}: "${content.slice(0, 80)}"`);
        }
        for (const userId of [task.assignedTo, task.assignedBy].filter(Boolean)) {
            await send(userId, "comment", "New comment", `${actor} commented on ${issueKey}: "${content.slice(0, 80)}"`);
        }
    } catch (err) {
        console.error("Comment notification failed:", err.message);
    }

    logActivity(req.user._id, "commented", "task", task._id, { comment: content.slice(0, 200) }, req, projectId);

    return res.status(201).json(new ApiResponse(201, "Comment added successfully", populated));
});

//----------------------- edit comment (author only) ------------------------
export const updateComment = asyncHandler(async (req, res) => {
    const { projectId, commentId } = req.params;
    const content = String(req.body.content || "").trim();
    if (!content) throw new ApiError(400, "Comment cannot be empty");

    const comment = await Comment.findOne({ _id: commentId, task: req.task._id });
    if (!comment) throw new ApiError(404, "Comment not found");
    if (String(comment.author) !== String(req.user._id)) throw new ApiError(403, "You can only edit your own comments");

    comment.content = content;
    comment.mentions = await resolveMentions(projectId, content);
    comment.isEdited = true;
    await comment.save();

    const populated = await populateComment(Comment.findById(comment._id));
    emitToProject(projectId, "comment_updated", { taskId: req.task._id, comment: populated });

    return res.status(200).json(new ApiResponse(200, "Comment updated successfully", populated));
});

//----------------------- delete comment (author or admin) ------------------------
export const deleteComment = asyncHandler(async (req, res) => {
    const { projectId, commentId } = req.params;

    const comment = await Comment.findOne({ _id: commentId, task: req.task._id });
    if (!comment) throw new ApiError(404, "Comment not found");

    const isAuthor = String(comment.author) === String(req.user._id);
    if (!isAuthor && !isAdminRole(req.membership.role)) {
        throw new ApiError(403, "Only the author or a project admin can delete this comment");
    }

    // Delete the comment together with its replies
    await Comment.deleteMany({ $or: [{ _id: comment._id }, { parent: comment._id }] });
    emitToProject(projectId, "comment_deleted", { taskId: req.task._id, commentId: comment._id });

    return res.status(200).json(new ApiResponse(200, "Comment deleted successfully", { commentId: comment._id }));
});

//----------------------- toggle reaction ------------------------
export const toggleReaction = asyncHandler(async (req, res) => {
    const { projectId, commentId } = req.params;
    const { emoji } = req.body;
    if (!ALLOWED_REACTIONS.includes(emoji)) {
        throw new ApiError(400, `Reaction must be one of ${ALLOWED_REACTIONS.join(" ")}`);
    }

    const comment = await Comment.findOne({ _id: commentId, task: req.task._id });
    if (!comment) throw new ApiError(404, "Comment not found");

    const existing = comment.reactions.find((r) => r.emoji === emoji && String(r.user) === String(req.user._id));
    if (existing) existing.deleteOne();
    else comment.reactions.push({ emoji, user: req.user._id });
    await comment.save();

    const populated = await populateComment(Comment.findById(comment._id));
    emitToProject(projectId, "comment_updated", { taskId: req.task._id, comment: populated });

    return res.status(200).json(new ApiResponse(200, "Reaction updated", populated));
});
