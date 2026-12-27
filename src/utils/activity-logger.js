import { ActivityLog } from "../models/activityLog.model.js";

const SENSITIVE_KEYS = ["password", "newPassword", "oldPassword", "token", "refreshToken", "accessToken"];

const scrub = (changes) => {
    if (!changes || typeof changes !== "object") return {};
    const copy = { ...changes };
    for (const key of SENSITIVE_KEYS) delete copy[key];
    return copy;
};

/**
 * Log an activity asynchronously (never blocks or breaks the request).
 * @param projectId optional - scopes the entry to a project so feeds never leak across tenants
 */
export const logActivity = async (userId, action, entityType, entityId, changes = {}, req = null, projectId = null) => {
    try {
        const ipAddress = req ? req.ip || req.socket?.remoteAddress : "system";
        const userAgent = req ? req.get("User-Agent") : "system";

        await ActivityLog.create({
            user: userId,
            project: projectId || (entityType === "project" ? entityId : null),
            action,
            entityType,
            entityId,
            changes: scrub(changes),
            ipAddress,
            userAgent,
        });
    } catch (error) {
        console.error("❌ Failed to log activity:", error.message);
    }
};
