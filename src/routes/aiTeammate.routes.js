import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireProjectMember, requireTaskInProject } from "../middlewares/project.middleware.js";
import { aiLimiter } from "../middlewares/security.middleware.js";
import { proposeBreakdown, listProposals, applyProposal, rejectProposal } from "../controllers/aiTeammate.controllers.js";

const router = express.Router();
router.use(verifyJWT);

// Proposals (human-in-the-loop: nothing changes until someone applies)
router.post("/:projectId/tasks/:taskId/propose", aiLimiter, requireProjectMember, requireTaskInProject, proposeBreakdown);
router.get("/:projectId/proposals", requireProjectMember, listProposals);
router.post("/:projectId/tasks/:taskId/proposals/:proposalId/apply", requireProjectMember, requireTaskInProject, applyProposal);
router.post("/:projectId/tasks/:taskId/proposals/:proposalId/reject", requireProjectMember, requireTaskInProject, rejectProposal);

export default router;
