import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireProjectMember, requirePermission } from "../middlewares/project.middleware.js";
import {
    listProjectMember,
    addProjectMember,
    updateProjectMember,
    deleteProjectMember,
} from "../controllers/projectMember.controllers.js";

const router = express.Router();

router.use(verifyJWT);

router
    .route("/:projectId/members")
    .get(requireProjectMember, listProjectMember)
    .post(requireProjectMember, requirePermission("canManageMembers"), addProjectMember);

router
    .route("/:projectId/members/:userId")
    .put(requireProjectMember, requirePermission("canManageMembers"), updateProjectMember)
    .delete(requireProjectMember, requirePermission("canManageMembers"), deleteProjectMember);

export default router;
