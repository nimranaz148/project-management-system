import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireProjectMember, requireTaskInProject, requireProjectAdmin } from "../middlewares/project.middleware.js";
import { aiLimiter } from "../middlewares/security.middleware.js";
import {
    proposeBreakdown,
    listProposals,
    applyProposal,
    rejectProposal,
    listMemory,
    addMemory,
    updateMemory,
    deleteMemory,
} from "../controllers/aiTeammate.controllers.js";

const router = express.Router();
router.use(verifyJWT);

// Proposals (human-in-the-loop: nothing changes until someone applies)
router.post("/:projectId/tasks/:taskId/propose", aiLimiter, requireProjectMember, requireTaskInProject, proposeBreakdown);
router.get("/:projectId/proposals", requireProjectMember, listProposals);
router.post("/:projectId/tasks/:taskId/proposals/:proposalId/apply", aiLimiter, requireProjectMember, requireTaskInProject, applyProposal);
router.post("/:projectId/tasks/:taskId/proposals/:proposalId/reject", aiLimiter, requireProjectMember, requireTaskInProject, rejectProposal);

// What the AI learned for this project: everyone can read, admins curate
router.get("/:projectId/memory", requireProjectMember, listMemory);
router.post("/:projectId/memory", requireProjectMember, requireProjectAdmin, addMemory);
router.patch("/:projectId/memory/:memoryId", requireProjectMember, requireProjectAdmin, updateMemory);
router.delete("/:projectId/memory/:memoryId", requireProjectMember, requireProjectAdmin, deleteMemory);

export default router;
