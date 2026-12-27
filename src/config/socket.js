import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { userTable } from "../models/user.models.js";
import { ProjectMember } from "../models/projectMemberRole.model.js";
import logger from "../utils/logger.js";

let io = null;

// projectId -> Map<userId, {userId, username, fullName, avatar, count}>
const presence = new Map();

function parseCookie(cookieString) {
    if (!cookieString) return {};
    return cookieString.split(";").reduce((res, c) => {
        const idx = c.indexOf("=");
        if (idx === -1) return res;
        const key = c.slice(0, idx).trim();
        if (key) res[key] = decodeURIComponent(c.slice(idx + 1).trim());
        return res;
    }, {});
}

export const getAllowedOrigins = () =>
    process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim()) : ["http://localhost:3000"];

const presenceList = (projectId) => [...(presence.get(projectId)?.values() || [])].map(({ count, ...u }) => u);

const addPresence = (projectId, user) => {
    if (!presence.has(projectId)) presence.set(projectId, new Map());
    const room = presence.get(projectId);
    const id = String(user._id);
    const entry = room.get(id) || { userId: id, username: user.username, fullName: user.fullName, avatar: user.avatar, count: 0 };
    entry.count += 1;
    room.set(id, entry);
};

const removePresence = (projectId, userId) => {
    const room = presence.get(projectId);
    if (!room) return;
    const entry = room.get(String(userId));
    if (!entry) return;
    entry.count -= 1;
    if (entry.count <= 0) room.delete(String(userId));
    if (room.size === 0) presence.delete(projectId);
};

export const initializeSocket = (server) => {
    io = new Server(server, {
        cors: { origin: getAllowedOrigins(), credentials: true },
    });

    // Authenticate every socket using the same JWT as the REST API
    io.use(async (socket, next) => {
        try {
            const cookies = parseCookie(socket.handshake.headers?.cookie || "");
            const token =
                cookies.accessToken || socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(" ")[1];

            if (!token) return next(new Error("Authentication error: Token missing"));

            const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
            const user = await userTable.findById(decoded._id).select("_id username fullName avatar");
            if (!user) return next(new Error("Authentication error: User not found"));

            socket.user = user;
            socket.data.projects = new Set();
            next();
        } catch (error) {
            next(new Error("Authentication error: Invalid token"));
        }
    });

    io.on("connection", (socket) => {
        // Personal room for notifications
        socket.join(String(socket.user._id));

        // Only members may join a project room (prevents eavesdropping on other projects)
        socket.on("joinProject", async (projectId, ack) => {
            try {
                if (!mongoose.isValidObjectId(projectId)) throw new Error("Invalid project id");
                const isMember = await ProjectMember.exists({ project: projectId, user: socket.user._id });
                if (!isMember) throw new Error("Not a member of this project");

                const room = `project_${projectId}`;
                if (!socket.data.projects.has(projectId)) {
                    socket.join(room);
                    socket.data.projects.add(projectId);
                    addPresence(projectId, socket.user);
                }
                io.to(room).emit("presence_update", { projectId, users: presenceList(projectId) });
                if (typeof ack === "function") ack({ ok: true });
            } catch (err) {
                if (typeof ack === "function") ack({ ok: false, error: err.message });
            }
        });

        socket.on("leaveProject", (projectId) => {
            if (!socket.data.projects?.has(projectId)) return;
            socket.leave(`project_${projectId}`);
            socket.data.projects.delete(projectId);
            removePresence(projectId, socket.user._id);
            io.to(`project_${projectId}`).emit("presence_update", { projectId, users: presenceList(projectId) });
        });

        // "X is typing a comment on task Y"
        socket.on("typing", ({ projectId, taskId } = {}) => {
            if (!socket.data.projects?.has(projectId)) return;
            socket.to(`project_${projectId}`).emit("user_typing", {
                taskId,
                user: { _id: socket.user._id, username: socket.user.username, fullName: socket.user.fullName },
            });
        });

        socket.on("disconnect", () => {
            for (const projectId of socket.data.projects || []) {
                removePresence(projectId, socket.user._id);
                io.to(`project_${projectId}`).emit("presence_update", { projectId, users: presenceList(projectId) });
            }
        });
    });

    logger.info("✅ Socket.io initialized");
    return io;
};

/** Returns the io instance, or null when sockets are not running (tests / serverless). */
export const getIO = () => io;

export const emitToProject = (projectId, event, payload) => {
    if (!io) return;
    io.to(`project_${projectId}`).emit(event, payload);
};

export const emitToUser = (userId, event, payload) => {
    if (!io) return;
    io.to(String(userId)).emit(event, payload);
};
