import dotenv from "dotenv";
dotenv.config({ path: "./.env" });

import http from "http";
import mongoose from "mongoose";
import app from "./app.js";
import connectMongoDb from "./db/connection.js";
import { initializeSocket } from "./config/socket.js";
import redisClient from "./config/redis.js";
import logger from "./utils/logger.js";
import "./services/queue.service.js"; // background queues (no-op without Redis)

// Fail fast on missing critical configuration instead of crashing later at runtime
const REQUIRED_ENV = ["MONGODB_URL", "ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET"];
const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length) {
    logger.error(`Missing required environment variables: ${missing.join(", ")}`);
    process.exit(1);
}
process.env.ACCESS_TOKEN_EXPIRY ||= "1d";
process.env.REFRESH_TOKEN_EXPIRY ||= "10d";

const PORT = process.env.PORT || 8000;
const server = http.createServer(app);
initializeSocket(server);

connectMongoDb(process.env.MONGODB_URL)
    .then(() => {
        server.listen(PORT, () => logger.info(`✅ Server is up and running on port ${PORT}`));
    })
    .catch((err) => {
        logger.error(`Failed to connect to MongoDB: ${err.message}`);
        process.exit(1);
    });

// Graceful shutdown: finish in-flight requests, then close DB / Redis (Render/Docker send SIGTERM)
const shutdown = (signal) => {
    logger.info(`${signal} received, shutting down gracefully...`);
    server.close(async () => {
        await mongoose.connection.close().catch(() => {});
        if (redisClient) await redisClient.quit().catch(() => {});
        process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => logger.error(`Unhandled rejection: ${reason?.stack || reason}`));
