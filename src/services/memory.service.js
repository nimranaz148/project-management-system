import { AiMemoryVersion } from "../models/aiMemoryVersion.model.js";
import { ApiError } from "../utils/api-error.js";

/**
 * Versioned project memory. Reads always return one published snapshot; writes publish a new
 * version (v1, v2, ...). Version 0 means "no memory yet".
 */

export const MAX_LESSONS = 25;

export const getCurrentMemory = async (projectId) => {
    const current = await AiMemoryVersion.findOne({ project: projectId, isCurrent: true }).lean();
    return current || { version: 0, lessons: [] };
};

/** Publish a new version with the given lessons and make it current. */
export const publishVersion = async ({ projectId, lessons, userId, note }) => {
    if (lessons.length > MAX_LESSONS) {
        throw new ApiError(400, `Memory is full (max ${MAX_LESSONS} lessons). Remove one first.`);
    }
    const latest = await AiMemoryVersion.findOne({ project: projectId }).sort({ version: -1 }).select("version").lean();
    const version = (latest?.version || 0) + 1;

    await AiMemoryVersion.updateMany({ project: projectId, isCurrent: true }, { $set: { isCurrent: false } });
    try {
        return await AiMemoryVersion.create({
            project: projectId,
            version,
            lessons: lessons.map((l) => ({ text: l.text, source: l.source || "learned", candidate: l.candidate || null })),
            note,
            createdBy: userId,
            isCurrent: true,
        });
    } catch (err) {
        // Lost a race with another publish: restore the previous current version
        if (latest) await AiMemoryVersion.updateOne({ project: projectId, version: latest.version }, { $set: { isCurrent: true } });
        throw err;
    }
};

/** Rollback = publish a copy of an older version, so history is never rewritten. */
export const rollbackTo = async ({ projectId, version, userId }) => {
    const target = await AiMemoryVersion.findOne({ project: projectId, version }).lean();
    if (!target) throw new ApiError(404, `Memory version v${version} not found`);
    return publishVersion({ projectId, lessons: target.lessons, userId, note: `Rollback to v${version}` });
};

export const listVersions = (projectId) =>
    AiMemoryVersion.find({ project: projectId })
        .sort({ version: -1 })
        .limit(30)
        .populate("createdBy", "username fullName avatar")
        .lean();
