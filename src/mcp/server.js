import mongoose from "mongoose";
import * as z from "zod/v4";
import { createMcpHandler, McpServer, OAuthError, OAuthErrorCode } from "@modelcontextprotocol/server";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { requireBearerAuth } from "@modelcontextprotocol/express";
import { rateLimit } from "express-rate-limit";

import { invoke, errorMessage } from "./invoke.js";
import { PersonalAccessToken } from "../models/personalAccessToken.model.js";
import { userTable } from "../models/user.models.js";
import { ProjectMember } from "../models/projectMemberRole.model.js";
import { ProjectTable } from "../models/project.models.js";
import { Task } from "../models/task.model.js";
import { hashToken, TOKEN_PREFIX } from "../controllers/token.controllers.js";
import { requireProjectMember, requireTaskInProject, requirePermission } from "../middlewares/project.middleware.js";
import { validate, schemas } from "../middlewares/validate.middleware.js";
import { createTask, updateTask, listMyTasks, getTaskDetails } from "../controllers/task.controllers.js";
import { createComment } from "../controllers/comment.controllers.js";
import { globalSearch } from "../controllers/report.controllers.js";
import { getForecast } from "../controllers/insights.controllers.js";
import { listInbox, approveItem } from "../controllers/ambient.controllers.js";
import { AvailableTaskStatus, AvailableTaskPriority } from "../utils/constants.js";

/**
 * MCP server (spec 2026-07-28, stateless): Claude Desktop, Claude Code, Cursor or any MCP client
 * can work with ProjectCamp. Auth is a personal access token (Bearer); each tool runs the app's
 * own route chain as that user, so permissions are identical to the web app.
 */

const SAFE_USER_FIELDS =
    "-password -refreshToken -emailVerificationToken -emailVerificationTokenExpiry -forgotPasswordToken -forgotPasswordTokenExpiry";

//------------------------------- auth -------------------------------

const verifier = {
    async verifyAccessToken(token) {
        if (!token?.startsWith(TOKEN_PREFIX)) throw new OAuthError(OAuthErrorCode.InvalidToken, "Not a ProjectCamp token");
        const pat = await PersonalAccessToken.findOne({ tokenHash: hashToken(token), revokedAt: null });
        if (!pat || pat.expiresAt < new Date()) throw new OAuthError(OAuthErrorCode.InvalidToken, "Token is invalid, revoked or expired");
        PersonalAccessToken.updateOne({ _id: pat._id }, { $set: { lastUsedAt: new Date() } }).catch(() => {});
        return {
            token,
            clientId: String(pat._id),
            scopes: ["projectcamp"],
            expiresAt: Math.floor(pat.expiresAt.getTime() / 1000),
            extra: { userId: String(pat.user) },
        };
    },
};

//------------------------------- helpers -------------------------------

const text = (value) => ({ content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] });
const fail = (message) => ({ content: [{ type: "text", text: message }], isError: true });

const compactTask = (t, key) => ({
    id: String(t._id),
    key: t.issueKey || (key && t.number ? `${key}-${t.number}` : undefined),
    title: t.title,
    status: t.status,
    priority: t.priority,
    due: t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : null,
    assignee: t.assignedTo?.username || null,
    project: t.project?.name ? { id: String(t.project._id), name: t.project.name, key: t.project.key } : undefined,
    aiEstimateDays: t.aiEstimate?.days ?? undefined,
});

const memberProjectIds = (user) => ProjectMember.find({ user: user._id }).distinct("project");

/** A project by id or by key (e.g. "WR"), among the user's projects only. */
const resolveProject = async (user, ref) => {
    const ids = await memberProjectIds(user);
    const filter = mongoose.isValidObjectId(ref)
        ? { _id: { $in: ids.filter((id) => String(id) === String(ref)) } }
        : { _id: { $in: ids }, key: String(ref).toUpperCase() };
    const found = await ProjectTable.find({ ...filter, isArchived: { $ne: true } }).select("name key").lean();
    if (!found.length) throw new Error(`No project "${ref}" among your projects. Use list_projects.`);
    if (found.length > 1) throw new Error(`More than one of your projects uses key "${ref}"; pass the project id instead.`);
    return found[0];
};

/** A task by issue key ("WR-12"), optionally narrowed to one project. */
const resolveTask = async (user, issueKey, projectRef) => {
    const m = /^([A-Z0-9]+)-(\d+)$/i.exec(String(issueKey).trim());
    if (!m) throw new Error(`"${issueKey}" is not an issue key like WR-12`);
    const project = await resolveProject(user, projectRef || m[1]);
    const task = await Task.findOne({ project: project._id, number: Number(m[2]) }).select("_id").lean();
    if (!task) throw new Error(`No task ${issueKey.toUpperCase()} in ${project.name}`);
    return { projectId: String(project._id), taskId: String(task._id), project };
};

const run = async (fn) => {
    try {
        return await fn();
    } catch (err) {
        return fail(err.message || "Something went wrong");
    }
};

//------------------------------- tools -------------------------------

const buildServer = (user) => {
    const server = new McpServer({ name: "projectcamp", version: "1.0.0" });
    const READ = { readOnlyHint: true, openWorldHint: false };

    server.registerTool("whoami", { title: "Who am I", description: "The ProjectCamp user this token acts as", annotations: READ }, async () =>
        text({ username: user.username, fullName: user.fullName, email: user.email })
    );

    server.registerTool(
        "list_projects",
        { title: "List projects", description: "Your active projects with their issue key and your role", annotations: READ },
        async () =>
            run(async () => {
                const memberships = await ProjectMember.find({ user: user._id }).populate("project", "name key isArchived").lean();
                return text(
                    memberships
                        .filter((m) => m.project && !m.project.isArchived)
                        .map((m) => ({ id: String(m.project._id), name: m.project.name, key: m.project.key, role: m.role }))
                );
            })
    );

    server.registerTool(
        "my_tasks",
        {
            title: "My tasks",
            description: "Tasks assigned to you across all projects",
            inputSchema: z.object({
                status: z.array(z.enum(AvailableTaskStatus)).optional().describe("Only these statuses, e.g. [\"todo\",\"in-progress\"]"),
                limit: z.number().int().min(1).max(100).optional(),
            }),
            annotations: READ,
        },
        async ({ status, limit }) =>
            run(async () => {
                const r = await invoke([listMyTasks], { user, query: status?.length ? { status: status.join(",") } : {} });
                if (r.status >= 400) return fail(errorMessage(r));
                return text(r.body.data.tasks.slice(0, limit ?? 50).map((t) => compactTask(t, t.project?.key)));
            })
    );

    server.registerTool(
        "search",
        {
            title: "Search",
            description: "Search projects and tasks you can see, by words or by issue key (e.g. WR-12)",
            inputSchema: z.object({ query: z.string().min(1).max(100) }),
            annotations: READ,
        },
        async ({ query }) =>
            run(async () => {
                const r = await invoke([globalSearch], { user, query: { q: query } });
                if (r.status >= 400) return fail(errorMessage(r));
                return text(r.body.data);
            })
    );

    server.registerTool(
        "get_task",
        {
            title: "Get task",
            description: "Full details of one task, including its AI estimate",
            inputSchema: z.object({ issueKey: z.string().describe("e.g. WR-12"), project: z.string().optional().describe("Project id or key, if the key is ambiguous") }),
            annotations: READ,
        },
        async ({ issueKey, project }) =>
            run(async () => {
                const { projectId, taskId } = await resolveTask(user, issueKey, project);
                const r = await invoke([requireProjectMember, requireTaskInProject, getTaskDetails], { user, params: { projectId, taskId } });
                if (r.status >= 400) return fail(errorMessage(r));
                const t = r.body.data;
                return text({ ...compactTask(t, t.issueKey?.split("-")[0]), description: t.description, tags: t.tags, aiEstimate: t.aiEstimate });
            })
    );

    server.registerTool(
        "create_task",
        {
            title: "Create task",
            description: "Create a task in a project (needs permission to create tasks there)",
            inputSchema: z.object({
                project: z.string().describe("Project id or key, e.g. WR"),
                title: z.string().min(1).max(200),
                description: z.string().max(5000).optional(),
                priority: z.enum(AvailableTaskPriority).optional(),
                status: z.enum(AvailableTaskStatus).optional(),
                dueDate: z.string().optional().describe("ISO date, e.g. 2027-01-31"),
                assignee: z.string().optional().describe("Username of a project member"),
                tags: z.array(z.string().max(50)).max(10).optional(),
            }),
            annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
        },
        async ({ project, assignee, ...fields }) =>
            run(async () => {
                const p = await resolveProject(user, project);
                let assignedTo;
                if (assignee) {
                    const member = await userTable.findOne({ username: assignee }).select("_id").lean();
                    if (!member) return fail(`No user "${assignee}"`);
                    assignedTo = String(member._id);
                }
                const r = await invoke([requireProjectMember, requirePermission("canCreateTasks"), validate(schemas.createTask), createTask], {
                    user,
                    params: { projectId: String(p._id) },
                    body: { ...fields, ...(assignedTo ? { assignedTo } : {}) },
                });
                if (r.status >= 400) return fail(errorMessage(r));
                return text({ created: compactTask(r.body.data, p.key) });
            })
    );

    server.registerTool(
        "update_task",
        {
            title: "Update task",
            description: "Change a task's status, priority, due date or title (same rules as the web app)",
            inputSchema: z.object({
                issueKey: z.string().describe("e.g. WR-12"),
                project: z.string().optional(),
                status: z.enum(AvailableTaskStatus).optional(),
                priority: z.enum(AvailableTaskPriority).optional(),
                dueDate: z.string().nullable().optional().describe("ISO date, or null to clear"),
                title: z.string().min(1).max(200).optional(),
            }),
            annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
        },
        async ({ issueKey, project, ...changes }) =>
            run(async () => {
                const body = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
                if (!Object.keys(body).length) return fail("Nothing to change");
                const { projectId, taskId, project: p } = await resolveTask(user, issueKey, project);
                const r = await invoke([requireProjectMember, requireTaskInProject, validate(schemas.updateTask), updateTask], {
                    user,
                    params: { projectId, taskId },
                    body,
                });
                if (r.status >= 400) return fail(errorMessage(r));
                return text({ updated: compactTask(r.body.data, p.key) });
            })
    );

    server.registerTool(
        "add_comment",
        {
            title: "Comment on a task",
            description: "Post a comment on a task as you (@username mentions notify members)",
            inputSchema: z.object({ issueKey: z.string(), project: z.string().optional(), content: z.string().min(1).max(5000) }),
            annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
        },
        async ({ issueKey, project, content }) =>
            run(async () => {
                const { projectId, taskId } = await resolveTask(user, issueKey, project);
                const r = await invoke([requireProjectMember, requireTaskInProject, validate(schemas.comment), createComment], {
                    user,
                    params: { projectId, taskId },
                    body: { content },
                });
                if (r.status >= 400) return fail(errorMessage(r));
                return text("Comment posted");
            })
    );

    server.registerTool(
        "project_forecast",
        {
            title: "Delivery forecast",
            description: "Monte Carlo forecast of when a project's open work will be done, from its real weekly throughput",
            inputSchema: z.object({ project: z.string(), targetDate: z.string().optional().describe("ISO date to get the chance of finishing by") }),
            annotations: READ,
        },
        async ({ project, targetDate }) =>
            run(async () => {
                const p = await resolveProject(user, project);
                const r = await invoke([requireProjectMember, getForecast], { user, params: { projectId: String(p._id) }, query: targetDate ? { target: targetDate } : {} });
                if (r.status >= 400) return fail(errorMessage(r));
                const { histogram, ...rest } = r.body.data;
                return text({ project: p.name, ...rest });
            })
    );

    server.registerTool(
        "ai_inbox",
        {
            title: "AI Inbox",
            description: "Open items the project's ambient AI worker found and prepared, waiting for a decision",
            inputSchema: z.object({ project: z.string() }),
            annotations: READ,
        },
        async ({ project }) =>
            run(async () => {
                const p = await resolveProject(user, project);
                const r = await invoke([requireProjectMember, listInbox], { user, params: { projectId: String(p._id) }, query: { status: "open" } });
                if (r.status >= 400) return fail(errorMessage(r));
                return text(
                    r.body.data.items.map((i) => ({ id: String(i._id), severity: i.severity, title: i.title, summary: i.summary, proposedAction: i.action?.preview || null }))
                );
            })
    );

    server.registerTool(
        "approve_inbox_item",
        {
            title: "Approve an AI Inbox item",
            description: "Run the action the AI prepared. Refused if the task changed since it was prepared. Confirm with the user first.",
            inputSchema: z.object({ project: z.string(), itemId: z.string() }),
            annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
        },
        async ({ project, itemId }) =>
            run(async () => {
                const p = await resolveProject(user, project);
                const r = await invoke([requireProjectMember, approveItem], { user, params: { projectId: String(p._id), itemId } });
                if (r.status >= 400) return fail(errorMessage(r));
                return text(r.body.message || "Done");
            })
    );

    return server;
};

//------------------------------- mount -------------------------------

// One fresh, stateless server per request, built for the token's user
const handler = createMcpHandler(({ authInfo }) => buildServer(authInfo.extra.user));
const nodeHandler = toNodeHandler(handler);

const mcpLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === "test",
    keyGenerator: (req) => req.auth?.clientId || "anonymous",
    handler: (req, res) => res.status(429).json({ error: "rate_limited", error_description: "Too many MCP requests, slow down" }),
});

/** Attach the token's user (same safe fields as the web session) before the MCP handler runs. */
const loadUser = async (req, res, next) => {
    try {
        const user = await userTable.findById(req.auth?.extra?.userId).select(SAFE_USER_FIELDS);
        if (!user) return res.status(401).json({ error: "invalid_token", error_description: "User no longer exists" });
        req.auth = { ...req.auth, extra: { ...req.auth.extra, user } };
        next();
    } catch (err) {
        next(err);
    }
};

/** Mount at /mcp on the main Express app. */
export const mountMcp = (app) => {
    app.all("/mcp", requireBearerAuth({ verifier }), mcpLimiter, loadUser, (req, res) => void nodeHandler(req, res, req.body));
};
