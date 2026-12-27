// Vercel serverless entry point.
// Vercel cannot hold WebSocket connections, so Socket.io is not started here: every
// emitToProject / emitToUser call becomes a no-op and the frontend falls back to polling.
// Long-running hosts (Render, Railway, Docker) use src/index.js instead, with live sockets.
import app from "../src/app.js";
import connectMongoDb from "../src/db/connection.js";

process.env.ACCESS_TOKEN_EXPIRY ||= "1d";
process.env.REFRESH_TOKEN_EXPIRY ||= "10d";

// Reuse one MongoDB connection across invocations of the same warm instance
const cached = (globalThis.__mongo ||= { promise: null });

const ensureDb = () => {
    if (!cached.promise) {
        cached.promise = connectMongoDb(process.env.MONGODB_URL).catch((err) => {
            cached.promise = null; // retry on the next request instead of caching the failure
            throw err;
        });
    }
    return cached.promise;
};

export default async function handler(req, res) {
    const missing = ["MONGODB_URL", "ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET"].filter((k) => !process.env[k]);
    if (missing.length) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ success: false, message: `Server misconfigured: missing ${missing.join(", ")}` }));
    }
    try {
        await ensureDb();
    } catch {
        res.statusCode = 503;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ success: false, message: "Database unavailable, please retry" }));
    }
    return app(req, res);
}
