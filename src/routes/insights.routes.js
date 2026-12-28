import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireProjectMember, requireTaskInProject } from "../middlewares/project.middleware.js";
import { getEstimateInsights, getForecast, reestimateTask } from "../controllers/insights.controllers.js";

const router = express.Router();
router.use(verifyJWT);

router.get("/:projectId/estimates", requireProjectMember, getEstimateInsights);
router.get("/:projectId/forecast", requireProjectMember, getForecast);
router.post("/:projectId/tasks/:taskId/estimate", requireProjectMember, requireTaskInProject, reestimateTask);

export default router;
