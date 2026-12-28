import crypto from "crypto";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { AiSignal } from "../models/aiSignal.model.js";
import { AiLessonCandidate } from "../models/aiLessonCandidate.model.js";
import { AiProposal } from "../models/aiProposal.model.js";
import { getCurrentMemory, publishVersion, rollbackTo, listVersions } from "../services/memory.service.js";
import { runDream, runGate, approveCandidate, GATE_RULES } from "../services/learning.service.js";
import { isLLMEnabled } from "../services/llm.service.js";
import { logActivity } from "../utils/activity-logger.js";
import logger from "../utils/logger.js";
import { AiDuty } from "../models/aiDuty.model.js";
import { runProjectDuties } from "../services/ambient.service.js";

const loadCandidate = async (req) => {
    const c = await AiLessonCandidate.findOne({ _id: req.params.candidateId, project: req.params.projectId });
    if (!c) throw new ApiError(404, "Candidate not found");
    return c;
};

//----------------------- overview for the AI Learning page ------------------------
export const getLearningOverview = asyncHandler(async (req, res) => {
    const projectId = req.params.projectId;
    const [memory, versions, candidates, pendingSignals, signalCounts, proposalCounts] = await Promise.all([
        getCurrentMemory(projectId),
        listVersions(projectId),
        AiLessonCandidate.find({ project: projectId }).sort({ updatedAt: -1 }).limit(50).populate("decidedBy", "username fullName").lean(),
        AiSignal.countDocuments({ project: projectId, dreamedAt: null }),
        AiSignal.aggregate([{ $match: { project: req.project._id } }, { $group: { _id: "$kind", n: { $sum: 1 } } }]),
        AiProposal.aggregate([{ $match: { project: req.project._id } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
    ]);
    const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.n]));
    return res.status(200).json(
        new ApiResponse(200, "AI learning overview", {
            aiEnabled: isLLMEnabled(),
            rules: GATE_RULES,
            memory: { version: memory.version, lessons: memory.lessons },
            versions,
            candidates,
            pendingSignals,
            signals: toMap(signalCounts),
            proposals: toMap(proposalCounts),
        })
    );
});

//----------------------- dreaming on demand ------------------------
export const dreamNow = asyncHandler(async (req, res) => {
    const result = await runDream(req.params.projectId, { userId: req.user._id });
    logActivity(req.user._id, "ai_dreamed", "project", req.params.projectId, { signals: result.processedSignals, candidates: result.touched.length }, req, req.params.projectId);
    return res.status(200).json(new ApiResponse(200, "Learning run finished", { processedSignals: result.processedSignals, candidates: result.touched }));
});

export const rerunGate = asyncHandler(async (req, res) => {
    const c = await loadCandidate(req);
    if (!["collecting", "failed_gate"].includes(c.status)) throw new ApiError(409, `Candidate is ${c.status}`);
    c.status = "collecting";
    await runGate(c, { userId: req.user._id });
    return res.status(200).json(new ApiResponse(200, "Gate run finished", c));
});

//----------------------- human decisions ------------------------
export const approve = asyncHandler(async (req, res) => {
    const c = await loadCandidate(req);
    const version = await approveCandidate(c, req.user._id);
    logActivity(req.user._id, "ai_lesson_published", "project", req.params.projectId, { candidate: c._id, version: version.version }, req, req.params.projectId);
    return res.status(200).json(new ApiResponse(200, `Published as memory v${version.version}`, { candidate: c, version }));
});

export const rejectCandidate = asyncHandler(async (req, res) => {
    const c = await loadCandidate(req);
    if (c.status === "published") throw new ApiError(409, "Already published; remove it from memory instead");
    c.status = "rejected";
    c.decidedBy = req.user._id;
    c.decidedAt = new Date();
    await c.save();
    return res.status(200).json(new ApiResponse(200, "Candidate rejected", c));
});

//----------------------- memory edits (each publishes a new version) ------------------------
export const editMemory = asyncHandler(async (req, res) => {
    const memory = await getCurrentMemory(req.params.projectId);
    const lessons = [...memory.lessons];
    const { action, text, index } = req.body || {};
    const clean = String(text || "").trim().slice(0, 300);

    if (action === "add") {
        if (clean.length < 3) throw new ApiError(400, "Lesson text is required");
        lessons.push({ text: clean, source: "manual" });
    } else if (action === "remove" || action === "update") {
        const i = Number(index);
        if (!Number.isInteger(i) || i < 0 || i >= lessons.length) throw new ApiError(400, "Invalid lesson index");
        if (action === "remove") lessons.splice(i, 1);
        else {
            if (clean.length < 3) throw new ApiError(400, "Lesson text is required");
            lessons[i] = { ...lessons[i], text: clean, source: "manual" };
        }
    } else {
        throw new ApiError(400, "action must be add, update or remove");
    }

    const version = await publishVersion({ projectId: req.params.projectId, lessons, userId: req.user._id, note: `Manual ${action}` });
    logActivity(req.user._id, "ai_memory_edited", "project", req.params.projectId, { action, version: version.version }, req, req.params.projectId);
    return res.status(200).json(new ApiResponse(200, `Published memory v${version.version}`, version));
});

export const rollback = asyncHandler(async (req, res) => {
    const version = await rollbackTo({ projectId: req.params.projectId, version: Number(req.params.version), userId: req.user._id });
    logActivity(req.user._id, "ai_memory_rollback", "project", req.params.projectId, { to: Number(req.params.version), version: version.version }, req, req.params.projectId);
    return res.status(200).json(new ApiResponse(200, `Rolled back; published as v${version.version}`, version));
});

//----------------------- scheduler tick (every 10 min) ------------------------
const safeEqual = (a, b) => {
    const A = Buffer.from(String(a));
    const B = Buffer.from(String(b));
    return A.length === B.length && crypto.timingSafeEqual(A, B);
};

/** Called by GitHub Actions / cron-job.org. Only projects with new feedback cost anything. */
export const cronTick = asyncHandler(async (req, res) => {
    const secret = process.env.CRON_SECRET;
    const given = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!secret || !given || !safeEqual(given, secret)) throw new ApiError(401, "Invalid cron secret");

    const started = Date.now();
    const BUDGET_MS = 20_000; // stay well inside the serverless time limit
    const projects = await AiSignal.distinct("project", { dreamedAt: null });
    const results = [];
    for (const projectId of projects.slice(0, 5)) {
        if (Date.now() - started > BUDGET_MS) break;
        try {
            const r = await runDream(projectId);
            results.push({ projectId, signals: r.processedSignals, candidates: r.touched.length });
        } catch (err) {
            logger.error(`Dream failed for ${projectId}: ${err.message}`);
            results.push({ projectId, error: err.message.slice(0, 120) });
        }
    }
    // Ambient duties: only projects with a duty switched on
    const ambient = [];
    const dutyProjects = await AiDuty.distinct("project", { enabled: true });
    for (const projectId of dutyProjects) {
        if (Date.now() - started > BUDGET_MS) break;
        try {
            ambient.push({ projectId, duties: await runProjectDuties(projectId) });
        } catch (err) {
            logger.error(`Duties failed for ${projectId}: ${err.message}`);
            ambient.push({ projectId, error: err.message.slice(0, 120) });
        }
    }
    return res.status(200).json(
        new ApiResponse(200, "Tick finished", { projectsWithFeedback: projects.length, results, ambient, ms: Date.now() - started })
    );
});
