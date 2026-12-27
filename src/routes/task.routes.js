import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
    requireProjectMember,
    requireTaskInProject,
    requirePermission,
} from "../middlewares/project.middleware.js";
import {
    createTask,
    listTask,
    listMyTasks,
    getTaskDetails,
    updateTask,
    deleteTask,
    reorderTasks,
    addTaskAttachments,
    deleteTaskAttachment,
} from "../controllers/task.controllers.js";
import {
    listComments,
    createComment,
    updateComment,
    deleteComment,
    toggleReaction,
} from "../controllers/comment.controllers.js";
import { uploadTaskAttachments } from "../middlewares/upload.middleware.js";
import { validate, schemas } from "../middlewares/validate.middleware.js";

const router = express.Router();

router.use(verifyJWT);

// Tasks across all my projects (must be declared before "/:projectId")
router.get("/me/assigned", listMyTasks);

router
    .route("/:projectId")
    .post(
        requireProjectMember,
        requirePermission("canCreateTasks"),
        uploadTaskAttachments.array("attachments", 10),
        validate(schemas.createTask),
        createTask
    )
    .get(requireProjectMember, listTask);

// Drag & drop ordering for the Kanban board
router.patch("/:projectId/reorder", requireProjectMember, validate(schemas.reorderTasks), reorderTasks);

router
    .route("/:projectId/:taskId")
    .get(requireProjectMember, requireTaskInProject, getTaskDetails)
    .put(requireProjectMember, requireTaskInProject, validate(schemas.updateTask), updateTask)
    .patch(requireProjectMember, requireTaskInProject, validate(schemas.updateTask), updateTask)
    .delete(requireProjectMember, requirePermission("canDeleteTasks"), requireTaskInProject, deleteTask);

// Attachments
router.post(
    "/:projectId/:taskId/attachments",
    requireProjectMember,
    requireTaskInProject,
    uploadTaskAttachments.array("attachments", 10),
    addTaskAttachments
);
router.delete("/:projectId/:taskId/attachments/:attachmentId", requireProjectMember, requireTaskInProject, deleteTaskAttachment);

// Comments
router
    .route("/:projectId/:taskId/comments")
    .get(requireProjectMember, requireTaskInProject, listComments)
    .post(requireProjectMember, requireTaskInProject, validate(schemas.comment), createComment);
router
    .route("/:projectId/:taskId/comments/:commentId")
    .patch(requireProjectMember, requireTaskInProject, validate(schemas.comment), updateComment)
    .delete(requireProjectMember, requireTaskInProject, deleteComment);
router.post("/:projectId/:taskId/comments/:commentId/reactions", requireProjectMember, requireTaskInProject, toggleReaction);

export default router;
