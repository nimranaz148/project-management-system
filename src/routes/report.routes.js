import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireProjectMember, requirePermission } from "../middlewares/project.middleware.js";
import { getProjectReport, globalSearch } from "../controllers/report.controllers.js";

const router = express.Router();
router.use(verifyJWT);

// GET /api/v1/reports/search?q=WEB-12
router.get("/search", globalSearch);

// GET /api/v1/reports/:projectId?days=30
router.get("/:projectId", requireProjectMember, requirePermission("canViewReports"), getProjectReport);

export default router;
