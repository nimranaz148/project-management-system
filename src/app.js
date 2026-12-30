import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import multer from "multer";
import mongoose from "mongoose";

import healthCheckRoutes from "./routes/healthCheck.routes.js";
import authRouter from "./routes/auth.routes.js";
import projectRouter from "./routes/projects.routes.js";
import ProjectMemberRouter from "./routes/projectMembers.routes.js";
import TaskRouter from "./routes/task.routes.js";
import subTaskRouter from "./routes/subtask.routes.js";
import noteRouter from "./routes/note.routes.js";
import aiRouter from "./routes/ai.routes.js";
import notificationRouter from "./routes/notification.routes.js";
import activityRouter from "./routes/activity.routes.js";
import reportRouter from "./routes/report.routes.js";
import uploadRouter from "./routes/upload.routes.js";
import aiTeammateRouter from "./routes/aiTeammate.routes.js";
import insightsRouter from "./routes/insights.routes.js";
import aiLearningRouter from "./routes/aiLearning.routes.js";
import ambientRouter from "./routes/ambient.routes.js";
import { mountMcp } from "./mcp/server.js";
import { apiLimiter, sanitizeInput } from "./middlewares/security.middleware.js";
import { getAllowedOrigins } from "./config/socket.js";
import logger from "./utils/logger.js";
import { ApiError } from "./utils/api-error.js";

const app = express();

// Behind Render / Railway / Nginx: needed for correct client IPs (rate limiting) and secure cookies
app.set("trust proxy", 1);
app.disable("x-powered-by");

//--------------------------security & parsing------------------------
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(compression());
app.use(cookieParser());
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(sanitizeInput);

//-----------------------CORS------------------------
const allowedOrigins = getAllowedOrigins();
// Vercel preview deployments get a new URL per branch/commit. CORS_ORIGIN_PATTERN (a regex)
// lets this team's previews in without listing each one, e.g.
//   ^https://projectcamp-[a-z0-9-]+-nimra-nazs-projects\.vercel\.app$
// Only this team can create URLs under its own scope, so the pattern stays narrow.
const originPattern = (() => {
    try {
        return process.env.CORS_ORIGIN_PATTERN ? new RegExp(process.env.CORS_ORIGIN_PATTERN) : null;
    } catch {
        return null;
    }
})();

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin) return callback(null, true); // curl, server-to-server, health checks
            if (allowedOrigins.includes(origin) || originPattern?.test(origin)) return callback(null, true);
            return callback(new Error(`CORS blocked for origin: ${origin}`));
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
    })
);

//---------------------root---------------------------
app.get("/", (req, res) => {
    res.json({ name: "ProjectCamp API", version: "1.1.0", docs: "/api/v1/healthcheck" });
});

//---------------------API routes---------------------------
app.use("/api/v1", apiLimiter);
app.use("/api/v1/healthcheck", healthCheckRoutes);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/project", projectRouter);
app.use("/api/v1/projects", ProjectMemberRouter);
app.use("/api/v1/tasks", TaskRouter);
app.use("/api/v1/tasks", subTaskRouter);
app.use("/api/v1/notes", noteRouter);
app.use("/api/v1/ai", aiRouter);
app.use("/api/v1/notifications", notificationRouter);
app.use("/api/v1/activity", activityRouter);
app.use("/api/v1/reports", reportRouter);
app.use("/api/v1/uploads", uploadRouter);
app.use("/api/v1/ai-teammate", aiTeammateRouter);
app.use("/api/v1/insights", insightsRouter);
app.use("/api/v1/ai-learning", aiLearningRouter);
app.use("/api/v1/ambient", ambientRouter);

//---------------------MCP (Claude Desktop, Claude Code, Cursor)---------------------------
mountMcp(app);

//---------------------404---------------------------
app.use((req, res) => {
    res.status(404).json({ success: false, statusCode: 404, message: `Route not found: ${req.method} ${req.originalUrl}` });
});

//---------------------global error handler---------------------------
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    let statusCode = err.statusCode || 500;
    let message = err.message || "Internal Server Error";
    let errors = err.error || err.errors;

    if (err instanceof mongoose.Error.CastError) {
        statusCode = 400;
        message = `Invalid ${err.path}`;
    } else if (err instanceof mongoose.Error.ValidationError) {
        statusCode = 400;
        errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
        message = errors[0]?.message || "Validation failed";
    } else if (err?.code === 11000) {
        statusCode = 409;
        const field = Object.keys(err.keyValue || {})[0] || "field";
        message = `A record with this ${field} already exists`;
    } else if (err instanceof multer.MulterError) {
        statusCode = 400;
        message = err.code === "LIMIT_FILE_SIZE" ? "File is too large (max 25MB)" : err.message;
    } else if (message.startsWith("CORS blocked")) {
        statusCode = 403;
    } else if (err.type === "entity.too.large") {
        statusCode = 413;
        message = "Request body is too large";
    }

    if (statusCode >= 500) {
        logger.error(`${req.method} ${req.originalUrl} -> ${err.stack || message}`);
    }

    const isProd = process.env.NODE_ENV === "production";
    res.status(statusCode).json({
        success: false,
        statusCode,
        // Hide only unexpected crashes; deliberate ApiErrors (e.g. "AI is busy") carry a safe message
        message: statusCode >= 500 && isProd && !(err instanceof ApiError) ? "Internal Server Error" : message,
        errors: Array.isArray(errors) && errors.length ? errors : undefined,
    });
});

export default app;
