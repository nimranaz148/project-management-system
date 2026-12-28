import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { Task } from "../models/task.model.js";
import { EstimationProfile } from "../models/estimationProfile.model.js";
import { TaskStatusEnum } from "../utils/constants.js";
import { estimateTask } from "../services/estimation.service.js";
import { emitToProject } from "../config/socket.js";

const DAY_MS = 864e5;
const WEEK_MS = 7 * DAY_MS;
const pct = (part, total) => (total ? Math.round((part / total) * 100) : null);

//----------------------- estimate accuracy (is the AI learning?) ------------------------
export const getEstimateInsights = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const scored = await Task.find({ project: projectId, "aiEstimate.evaluatedAt": { $ne: null } })
        .select("aiEstimate assignedTo")
        .sort({ "aiEstimate.evaluatedAt": 1 })
        .lean();

    const accurate = scored.filter((t) => t.aiEstimate.accurate).length;
    const rawAccurate = scored.filter((t) => t.aiEstimate.rawAccurate).length;
    const errors = scored.map((t) => t.aiEstimate.errorPct).sort((a, b) => a - b);

    // Accuracy per week for the last 8 weeks (oldest first)
    const now = Date.now();
    const weekly = Array.from({ length: 8 }, (_, i) => {
        const end = now - (7 - i) * WEEK_MS;
        const start = end - WEEK_MS;
        const inWeek = scored.filter((t) => {
            const at = new Date(t.aiEstimate.evaluatedAt).getTime();
            return at > start && at <= end;
        });
        return {
            weekStart: new Date(start).toISOString().slice(0, 10),
            scored: inWeek.length,
            accuracy: pct(inWeek.filter((t) => t.aiEstimate.accurate).length, inWeek.length),
        };
    });

    // First half vs second half of all scored estimates: is it getting better?
    const half = Math.floor(scored.length / 2);
    const early = scored.slice(0, half);
    const recent = scored.slice(half);

    const profiles = await EstimationProfile.find({ project: projectId, scope: "assignee", samples: { $gte: 2 } })
        .populate("subject", "username fullName avatar")
        .lean();

    const projectProfile = await EstimationProfile.findOne({ project: projectId, scope: "project" }).lean();

    return res.status(200).json(
        new ApiResponse(200, "Estimate insights fetched", {
            scoredCount: scored.length,
            accuracy: pct(accurate, scored.length),
            baselineAccuracy: pct(rawAccurate, scored.length),
            medianErrorPct: errors.length ? errors[Math.floor(errors.length / 2)] : null,
            earlyAccuracy: pct(early.filter((t) => t.aiEstimate.accurate).length, early.length),
            recentAccuracy: pct(recent.filter((t) => t.aiEstimate.accurate).length, recent.length),
            weekly,
            teamFactor: projectProfile ? Math.round(Math.exp(projectProfile.logBias) * 100) / 100 : null,
            teamSamples: projectProfile?.samples || 0,
            people: profiles
                .filter((p) => p.subject)
                .map((p) => ({
                    user: p.subject,
                    factor: Math.round(Math.exp(p.logBias) * 100) / 100,
                    samples: p.samples,
                }))
                .sort((a, b) => b.factor - a.factor),
        })
    );
});

//----------------------- re-estimate a single task ------------------------
export const reestimateTask = asyncHandler(async (req, res) => {
    const task = req.task;
    if (task.status === TaskStatusEnum.DONE) throw new ApiError(400, "Task is already done");
    await estimateTask(task);
    await task.save();
    emitToProject(req.params.projectId, "task_updated", { task });
    return res.status(200).json(new ApiResponse(200, "Task re-estimated", task.aiEstimate));
});

//----------------------- Monte Carlo delivery forecast ------------------------

/** Small seeded PRNG so a forecast is stable between refreshes for the same data. */
const mulberry32 = (seed) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const hashString = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

/**
 * Simulates the remaining work thousands of times by replaying random weeks of this team's
 * real throughput. Returns the spread of likely finish dates instead of one guess.
 */
export const simulateDelivery = ({ remaining, weeklyThroughput, runs = 2000, seed = 1, maxWeeks = 104 }) => {
    const random = mulberry32(seed);
    const outcomes = [];
    for (let r = 0; r < runs; r++) {
        let left = remaining;
        let weeks = 0;
        while (left > 0 && weeks < maxWeeks) {
            const done = weeklyThroughput[Math.floor(random() * weeklyThroughput.length)];
            if (done >= left && done > 0) {
                weeks += left / done; // finished part-way through this week
                left = 0;
            } else {
                left -= done;
                weeks += 1;
            }
        }
        outcomes.push(weeks * 7);
    }
    return outcomes.sort((a, b) => a - b);
};

export const getForecast = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const HISTORY_WEEKS = 8;
    const now = Date.now();

    const [remaining, completions] = await Promise.all([
        Task.countDocuments({ project: projectId, status: { $ne: TaskStatusEnum.DONE } }),
        Task.find({
            project: projectId,
            status: TaskStatusEnum.DONE,
            completedAt: { $gte: new Date(now - HISTORY_WEEKS * WEEK_MS) },
        })
            .select("completedAt")
            .lean(),
    ]);

    const weeklyThroughput = Array.from({ length: HISTORY_WEEKS }, (_, i) => {
        const end = now - i * WEEK_MS;
        return completions.filter((t) => {
            const at = new Date(t.completedAt).getTime();
            return at > end - WEEK_MS && at <= end;
        }).length;
    }).reverse();

    const base = { remaining, weeklyThroughput, historyWeeks: HISTORY_WEEKS };

    if (remaining === 0) {
        return res.status(200).json(new ApiResponse(200, "Forecast ready", { ...base, status: "done" }));
    }
    if (weeklyThroughput.reduce((a, b) => a + b, 0) === 0) {
        return res.status(200).json(
            new ApiResponse(200, "Forecast needs history", {
                ...base,
                status: "insufficient_history",
                message: "Complete a few tasks first: the forecast replays your real weekly throughput.",
            })
        );
    }

    const outcomes = simulateDelivery({ remaining, weeklyThroughput, seed: hashString(`${projectId}:${remaining}:${weeklyThroughput.join(",")}`) });
    const at = (p) => outcomes[Math.min(outcomes.length - 1, Math.floor(p * outcomes.length))];
    const toDate = (days) => new Date(now + days * DAY_MS).toISOString().slice(0, 10);

    // Distribution by finish week, for a histogram
    const maxWeek = Math.ceil(at(0.99) / 7);
    const histogram = Array.from({ length: Math.max(1, maxWeek) }, (_, i) => {
        const count = outcomes.filter((d) => d > i * 7 && d <= (i + 1) * 7).length;
        return { week: i + 1, probability: Math.round((count / outcomes.length) * 1000) / 10 };
    });

    let target = null;
    if (req.query.target) {
        const t = new Date(String(req.query.target));
        if (Number.isNaN(t.getTime())) throw new ApiError(400, "Invalid target date");
        const days = (t.getTime() - now) / DAY_MS;
        target = {
            date: t.toISOString().slice(0, 10),
            probability: Math.round((outcomes.filter((d) => d <= days).length / outcomes.length) * 100),
        };
    }

    return res.status(200).json(
        new ApiResponse(200, "Forecast ready", {
            ...base,
            status: "ok",
            runs: outcomes.length,
            p50: { days: Math.round(at(0.5)), date: toDate(at(0.5)) },
            p85: { days: Math.round(at(0.85)), date: toDate(at(0.85)) },
            p95: { days: Math.round(at(0.95)), date: toDate(at(0.95)) },
            histogram,
            target,
        })
    );
});
