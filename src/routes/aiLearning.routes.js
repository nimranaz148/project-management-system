import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireProjectMember, requireProjectAdmin } from "../middlewares/project.middleware.js";
import { aiLimiter } from "../middlewares/security.middleware.js";
import {
    getLearningOverview,
    dreamNow,
    rerunGate,
    approve,
    rejectCandidate,
    editMemory,
    rollback,
    cronTick,
} from "../controllers/aiLearning.controllers.js";

const router = express.Router();

// Scheduler (no user session; protected by CRON_SECRET)
router.post("/cron/tick", cronTick);

router.use(verifyJWT);

// Everyone in the project can see what the AI learned and why
router.get("/:projectId", requireProjectMember, getLearningOverview);

// Only admins run, approve or curate learning. The AI never approves its own lessons.
const admin = [requireProjectMember, requireProjectAdmin];
router.post("/:projectId/dream", aiLimiter, ...admin, dreamNow);
router.post("/:projectId/candidates/:candidateId/gate", aiLimiter, ...admin, rerunGate);
router.post("/:projectId/candidates/:candidateId/approve", ...admin, approve);
router.post("/:projectId/candidates/:candidateId/reject", ...admin, rejectCandidate);
router.post("/:projectId/memory", ...admin, editMemory);
router.post("/:projectId/memory/rollback/:version", ...admin, rollback);

export default router;
