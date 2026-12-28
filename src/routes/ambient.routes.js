import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireProjectMember, requireProjectAdmin } from "../middlewares/project.middleware.js";
import {
    listDuties, upsertDuty, activateDuty, pauseDuty, runNow, listInbox, approveItem, dismissItem, rateItem,
} from "../controllers/ambient.controllers.js";

const router = express.Router();
router.use(verifyJWT);

// Standing duties: admins define them, the owner switches them on after the read-back
router.get("/:projectId/duties", requireProjectMember, listDuties);
router.post("/:projectId/duties", requireProjectMember, requireProjectAdmin, upsertDuty);
router.post("/:projectId/duties/:dutyId/activate", requireProjectMember, activateDuty);
router.post("/:projectId/duties/:dutyId/pause", requireProjectMember, pauseDuty);
router.post("/:projectId/run", requireProjectMember, requireProjectAdmin, runNow);

// AI Inbox: one decision per item
router.get("/:projectId/inbox", requireProjectMember, listInbox);
router.post("/:projectId/inbox/:itemId/approve", requireProjectMember, approveItem);
router.post("/:projectId/inbox/:itemId/dismiss", requireProjectMember, dismissItem);
router.post("/:projectId/inbox/:itemId/feedback", requireProjectMember, rateItem);

export default router;
