import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireProjectMember, requireTaskAccess } from "../middlewares/project.middleware.js";
import { aiLimiter } from "../middlewares/security.middleware.js";
import {
    suggestTasks,
    analyzeRisks,
    predictTimeline,
    balanceWorkload,
    smartassignTask,
    prioritizeTask,
    summarizeMeeting,
    aiChat,
} from "../controllers/ai.controllers.js";

const router = express.Router();

router.use(verifyJWT);
router.use(aiLimiter); // AI calls cost money: throttle per user

router.post("/chat", aiChat);

router.post("/suggest-tasks/:projectId", requireProjectMember, suggestTasks);
router.get("/analyze-risks/:projectId", requireProjectMember, analyzeRisks);
router.get("/predict-timeline/:projectId", requireProjectMember, predictTimeline);
router.get("/balance-workload/:projectId", requireProjectMember, balanceWorkload);

// Task-scoped AI endpoints: requireTaskAccess verifies project membership via the task
router.post("/assign-task/:taskId", requireTaskAccess, smartassignTask);
router.post("/prioritize/:taskId", requireTaskAccess, prioritizeTask);

router.post("/summarize-meeting", summarizeMeeting);

export default router;
