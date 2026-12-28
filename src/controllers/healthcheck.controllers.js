import mongoose from "mongoose";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";

const DB_STATES = ["disconnected", "connected", "connecting", "disconnecting"];

const healthcheck = asyncHandler(async (req, res) => {
    const db = DB_STATES[mongoose.connection.readyState] || "unknown";
    const healthy = db === "connected";
    res.status(healthy ? 200 : 503).json(
        new ApiResponse(healthy ? 200 : 503, healthy ? "API is healthy" : "API is degraded", {
            uptimeSeconds: Math.round(process.uptime()),
            database: db,
            timestamp: new Date().toISOString(),
        })
    );
});

export { healthcheck };
