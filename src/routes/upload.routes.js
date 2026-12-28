import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireProjectMember, requireTaskInProject } from "../middlewares/project.middleware.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { createPresignedUpload } from "../utils/direct-upload.js";
import { canEditTask } from "../controllers/task.controllers.js";

/**
 * Presigned URLs for uploading straight from the browser to S3.
 * Flow: POST .../presign -> PUT file to uploadUrl -> send { files: [{ key, filename }] } to the
 * normal attachments / notes / avatar endpoint, which verifies the object before saving it.
 */
const router = express.Router();
router.use(verifyJWT);

const presign = (scope, getEntityId) =>
    asyncHandler(async (req, res) => {
        const { filename, contentType, size } = req.body || {};
        const data = await createPresignedUpload({ scope, entityId: getEntityId(req), filename, contentType, size });
        return res.status(200).json(new ApiResponse(200, "Upload URL created", data));
    });

router.post("/avatar/presign", presign("avatar", (req) => req.user._id));

router.post("/projects/:projectId/notes/presign", requireProjectMember, presign("note", (req) => req.params.projectId));

router.post(
    "/projects/:projectId/tasks/:taskId/presign",
    requireProjectMember,
    requireTaskInProject,
    (req, res, next) =>
        canEditTask(req.membership, req.task, req.user._id)
            ? next()
            : next(new ApiError(403, "You cannot add attachments to this task")),
    presign("task", (req) => req.task._id)
);

export default router;
