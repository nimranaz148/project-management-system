import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { AiDuty, DUTY_TYPES, DUTY_LEVELS } from "../models/aiDuty.model.js";
import { AiInboxItem } from "../models/aiInboxItem.model.js";
import { ProjectMember } from "../models/projectMemberRole.model.js";
import { readBack, executeItem, runProjectDuties } from "../services/ambient.service.js";
import { isAdminRole } from "../middlewares/project.middleware.js";
import { logActivity } from "../utils/activity-logger.js";

const CONFIG_KEYS = ["staleDays", "riskDays", "quietStart", "quietEnd", "utcOffsetMinutes"];

const pickConfig = (body = {}) =>
    Object.fromEntries(CONFIG_KEYS.filter((k) => body[k] !== undefined).map((k) => [k, Number(body[k])]));

const loadDuty = async (req) => {
    const duty = await AiDuty.findOne({ _id: req.params.dutyId, project: req.params.projectId });
    if (!duty) throw new ApiError(404, "Duty not found");
    return duty;
};

const loadItem = async (req) => {
    const item = await AiInboxItem.findOne({ _id: req.params.itemId, project: req.params.projectId }).populate("duty", "owner level");
    if (!item) throw new ApiError(404, "Inbox item not found");
    return item;
};

const isOwnerOrAdmin = (req, ownerId) => isAdminRole(req.membership.role) || String(ownerId) === String(req.user._id);

//----------------------- duties ------------------------
export const listDuties = asyncHandler(async (req, res) => {
    const duties = await AiDuty.find({ project: req.params.projectId }).populate("owner", "username fullName avatar").lean();
    return res.status(200).json(new ApiResponse(200, "Duties fetched", { duties, types: DUTY_TYPES, levels: DUTY_LEVELS }));
});

/** Create (or redefine) a duty. It is saved switched off, with its read-back for the owner to confirm. */
export const upsertDuty = asyncHandler(async (req, res) => {
    const { type, level } = req.body || {};
    if (!DUTY_TYPES.includes(type)) throw new ApiError(400, `type must be one of: ${DUTY_TYPES.join(", ")}`);
    if (level !== undefined && !DUTY_LEVELS.includes(level)) throw new ApiError(400, `level must be one of: ${DUTY_LEVELS.join(", ")}`);

    let duty = await AiDuty.findOne({ project: req.params.projectId, type });
    if (duty) {
        if (level) duty.level = level;
        Object.assign(duty.config, pickConfig(req.body));
        duty.version += 1;
    } else {
        duty = new AiDuty({ project: req.params.projectId, type, owner: req.user._id, level: level || "prepare", config: pickConfig(req.body) });
    }
    // Any change switches the duty off until its owner confirms the new read-back
    duty.enabled = false;
    duty.activatedAt = null;
    duty.readBack = readBack(duty);
    await duty.validate();
    await duty.save();
    return res.status(200).json(new ApiResponse(200, "Here is what I will do. Activate to start.", duty));
});

export const activateDuty = asyncHandler(async (req, res) => {
    const duty = await loadDuty(req);
    if (String(duty.owner) !== String(req.user._id)) throw new ApiError(403, "Only the duty's owner can switch it on");
    duty.enabled = true;
    duty.activatedAt = new Date();
    duty.pausedUntil = null;
    await duty.save();
    logActivity(req.user._id, "ai_duty_activated", "project", req.params.projectId, { type: duty.type, version: duty.version }, req, req.params.projectId);
    return res.status(200).json(new ApiResponse(200, "Duty is on", duty));
});

export const pauseDuty = asyncHandler(async (req, res) => {
    const duty = await loadDuty(req);
    if (!isOwnerOrAdmin(req, duty.owner)) throw new ApiError(403, "Only the owner or an admin can pause this duty");
    const hours = Number(req.body?.hours);
    if (req.body?.off) {
        duty.enabled = false;
        duty.pausedUntil = null;
    } else {
        if (!Number.isFinite(hours) || hours <= 0 || hours > 24 * 30) throw new ApiError(400, "hours must be between 0 and 720");
        duty.pausedUntil = new Date(Date.now() + hours * 3600_000);
    }
    await duty.save();
    return res.status(200).json(new ApiResponse(200, req.body?.off ? "Duty switched off" : "Duty paused", duty));
});

export const runNow = asyncHandler(async (req, res) => {
    const results = await runProjectDuties(req.params.projectId);
    return res.status(200).json(new ApiResponse(200, "Duties ran", results));
});

//----------------------- inbox ------------------------
export const listInbox = asyncHandler(async (req, res) => {
    const filter = { project: req.params.projectId };
    if (req.query.status === "open") filter.status = "open";
    const [items, rated] = await Promise.all([
        AiInboxItem.find(filter)
            .sort({ status: 1, severity: 1, createdAt: -1 })
            .limit(100)
            .populate("task", "title number status")
            .populate("decidedBy", "username fullName")
            .lean(),
        AiInboxItem.aggregate([
            { $match: { project: req.project._id, notifiedAt: { $ne: null }, feedback: { $ne: null } } },
            { $group: { _id: "$feedback", n: { $sum: 1 } } },
        ]),
    ]);
    const counts = Object.fromEntries(rated.map((r) => [r._id, r.n]));
    const ratedTotal = (counts.useful || 0) + (counts.noise || 0);
    return res.status(200).json(
        new ApiResponse(200, "Inbox fetched", {
            items,
            // Alert precision: of the notifications people rated, how many were worth the interruption
            alertPrecision: ratedTotal ? Math.round(((counts.useful || 0) / ratedTotal) * 100) : null,
            ratedAlerts: ratedTotal,
        })
    );
});

export const approveItem = asyncHandler(async (req, res) => {
    const item = await loadItem(req);
    if (!isOwnerOrAdmin(req, item.duty?.owner)) throw new ApiError(403, "Only the duty's owner or an admin can approve");
    if (item.action.kind === "reassign" && !isAdminRole(req.membership.role)) throw new ApiError(403, "Only an admin can approve reassigning a task");
    if (item.status !== "open") throw new ApiError(409, `This item is ${item.status}`);
    if (item.action.kind === "reassign" && !(await ProjectMember.exists({ project: item.project, user: item.action.params.userId }))) {
        throw new ApiError(409, "That person is no longer in the project");
    }

    const done = await executeItem(item, { actorId: req.user._id });
    logActivity(req.user._id, "ai_action_approved", "task", item.task, { item: item._id, action: item.action.kind, receipt: done.receipt }, req, req.params.projectId);
    return res.status(200).json(new ApiResponse(200, done.receipt, done));
});

export const dismissItem = asyncHandler(async (req, res) => {
    const item = await loadItem(req);
    if (!isOwnerOrAdmin(req, item.duty?.owner) && !item.recipients.map(String).includes(String(req.user._id))) {
        throw new ApiError(403, "You cannot dismiss this item");
    }
    const updated = await AiInboxItem.findOneAndUpdate(
        { _id: item._id, status: { $in: ["open", "stale", "info"] } },
        { $set: { status: "dismissed", decidedBy: req.user._id, decidedAt: new Date() } },
        { new: true }
    );
    if (!updated) throw new ApiError(409, `This item is ${item.status}`);
    return res.status(200).json(new ApiResponse(200, "Dismissed", updated));
});

export const rateItem = asyncHandler(async (req, res) => {
    const value = req.body?.value;
    if (!["useful", "noise", null].includes(value)) throw new ApiError(400, "value must be useful, noise or null");
    const item = await AiInboxItem.findOneAndUpdate({ _id: req.params.itemId, project: req.params.projectId }, { $set: { feedback: value } }, { new: true });
    if (!item) throw new ApiError(404, "Inbox item not found");
    return res.status(200).json(new ApiResponse(200, "Thanks for the feedback", item));
});
