import { Task } from "../models/task.model.js";
import { EstimationProfile } from "../models/estimationProfile.model.js";
import { TaskStatusEnum } from "../utils/constants.js";

/**
 * Self-learning task estimates.
 *
 * 1. Raw estimate: median duration of similar finished tasks in the project (same tag, then same
 *    priority, then any), or a priority default when there is no history yet.
 * 2. Learned correction: every finished task updates an exponentially-weighted average of
 *    log(actual / raw) for its assignee and for the project. Future estimates are multiplied by
 *    exp(bias), so the estimator adapts to how fast this team and this person really work.
 * 3. Accuracy is recorded for both the raw and the learned estimate, which shows whether the
 *    learning actually helps.
 */

const DAY_MS = 864e5;
const LEARNING_RATE = 0.3; // weight of the newest outcome in the moving average
const MIN_SAMPLES_FOR_FACTOR = 2;
const MIN_SIMILAR = 3;
const DEFAULT_DAYS = { low: 2, medium: 3, high: 4, critical: 1.5 };

const round1 = (n) => Math.round(n * 10) / 10;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export const durationDays = (task) => {
    if (!task.completedAt) return null;
    const start = task.startedAt || task.createdAt;
    return Math.max(0.05, (new Date(task.completedAt) - new Date(start)) / DAY_MS);
};

const median = (values) => {
    const s = [...values].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** Within one day, or 30% of the estimate for longer tasks. */
export const isAccurate = (estimate, actual) => Math.abs(actual - estimate) <= Math.max(1, 0.3 * estimate);

const rawEstimate = async (task) => {
    const history = await Task.find({
        project: task.project,
        status: TaskStatusEnum.DONE,
        completedAt: { $ne: null },
        _id: { $ne: task._id },
    })
        .sort({ completedAt: -1 })
        .limit(300)
        .select("tags priority startedAt createdAt completedAt")
        .lean();

    const withDays = history.map((t) => ({ ...t, days: durationDays(t) }));
    const tags = new Set((task.tags || []).map((t) => t.toLowerCase()));

    if (tags.size) {
        const similar = withDays.filter((t) => (t.tags || []).some((tag) => tags.has(tag.toLowerCase())));
        if (similar.length >= MIN_SIMILAR) {
            return { days: median(similar.map((t) => t.days)), sampleSize: similar.length, basis: `median of ${similar.length} finished tasks with the same tag` };
        }
    }
    const samePriority = withDays.filter((t) => t.priority === task.priority);
    if (samePriority.length >= MIN_SIMILAR) {
        return { days: median(samePriority.map((t) => t.days)), sampleSize: samePriority.length, basis: `median of ${samePriority.length} finished ${task.priority}-priority tasks` };
    }
    if (withDays.length >= MIN_SIMILAR) {
        return { days: median(withDays.map((t) => t.days)), sampleSize: withDays.length, basis: `median of ${withDays.length} finished tasks in this project` };
    }
    return { days: DEFAULT_DAYS[task.priority] ?? 3, sampleSize: 0, basis: "starting default (not enough history yet)" };
};

const learnedFactor = async (task) => {
    const profiles = await EstimationProfile.find({
        project: task.project,
        $or: [{ scope: "project" }, ...(task.assignedTo ? [{ scope: "assignee", subject: task.assignedTo }] : [])],
    }).lean();
    const person = profiles.find((p) => p.scope === "assignee" && p.samples >= MIN_SAMPLES_FOR_FACTOR);
    const project = profiles.find((p) => p.scope === "project" && p.samples >= MIN_SAMPLES_FOR_FACTOR);
    const chosen = person || project;
    if (!chosen) return { factor: 1, note: "" };
    const factor = clamp(Math.exp(chosen.logBias), 1 / 3, 3);
    const who = person ? "this assignee" : "this team";
    return { factor, note: `, adjusted ×${round1(factor)} from ${chosen.samples} past outcomes for ${who}` };
};

/** Compute and store a fresh estimate on the task document (caller saves). */
export const estimateTask = async (task) => {
    const raw = await rawEstimate(task);
    const { factor, note } = await learnedFactor(task);
    task.aiEstimate = {
        days: round1(Math.max(0.1, raw.days * factor)),
        rawDays: round1(raw.days),
        factor: Math.round(factor * 100) / 100,
        basis: raw.basis + note,
        sampleSize: raw.sampleSize,
        estimatedAt: new Date(),
        actualDays: null,
        errorPct: null,
        accurate: null,
        rawAccurate: null,
        evaluatedAt: null,
    };
    return task.aiEstimate;
};

const updateProfile = async (filter, observedLog) => {
    const current = await EstimationProfile.findOne(filter);
    if (!current) {
        await EstimationProfile.create({ ...filter, logBias: observedLog, samples: 1 });
        return;
    }
    current.logBias = (1 - LEARNING_RATE) * current.logBias + LEARNING_RATE * observedLog;
    current.samples += 1;
    await current.save();
};

/**
 * Called when a task is completed: score the estimate and teach the profiles.
 * Never throws: learning must not break the request that completed the task.
 */
export const recordOutcome = async (task) => {
    try {
        const est = task.aiEstimate;
        const actual = durationDays(task);
        if (!est?.days || !est.rawDays || actual == null || est.evaluatedAt) return;

        const observedLog = clamp(Math.log(actual / est.rawDays), -2, 2);
        await updateProfile({ project: task.project, scope: "project", subject: null }, observedLog);
        if (task.assignedTo) {
            await updateProfile({ project: task.project, scope: "assignee", subject: task.assignedTo }, observedLog);
        }

        await Task.updateOne(
            { _id: task._id },
            {
                $set: {
                    "aiEstimate.actualDays": round1(actual),
                    "aiEstimate.errorPct": Math.round((Math.abs(actual - est.days) / est.days) * 100),
                    "aiEstimate.accurate": isAccurate(est.days, actual),
                    "aiEstimate.rawAccurate": isAccurate(est.rawDays, actual),
                    "aiEstimate.evaluatedAt": new Date(),
                },
            }
        );
    } catch (err) {
        console.error("Estimate learning failed:", err.message);
    }
};

/** A reopened task gets a fresh estimate next time; its old score stays in history. */
export const safeEstimate = async (task) => {
    try {
        await estimateTask(task);
    } catch (err) {
        console.error("Estimation failed:", err.message);
    }
};
