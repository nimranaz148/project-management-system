import { ActivityLog } from "../models/activityLog.model.js";
import { Task } from "../models/task.model.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";

export const getProjectActivityLogs = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit) || 50));

    // Legacy logs (before the "project" field existed) are matched by the project's task ids.
    const taskIds = (await Task.find({ project: projectId }).select("_id").lean()).map((t) => t._id);

    const logs = await ActivityLog.find({
        $or: [{ project: projectId }, { entityId: projectId }, { entityId: { $in: taskIds } }],
    })
        .populate("user", "username email avatar fullName")
        .sort({ createdAt: -1 })
        .limit(limit)
        .select("-ipAddress -userAgent"); // never expose other users' IPs to teammates

    return res.status(200).json(new ApiResponse(200, logs, "Activity logs fetched successfully"));
});
