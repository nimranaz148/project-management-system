import { asyncHandler } from "../utils/async-handler.js";
import { ApiResponse } from "../utils/api-response.js";
import { Task } from "../models/task.model.js";
import { ProjectMember } from "../models/projectMemberRole.model.js";
import { ProjectTable } from "../models/project.models.js";
import { AvailableTaskStatus, AvailableTaskPriority, TaskStatusEnum } from "../utils/constants.js";

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = (d) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
};
const isoDay = (d) => startOfDay(d).toISOString().slice(0, 10);

//----------------------- project analytics ------------------------
export const getProjectReport = asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const days = Math.min(90, Math.max(7, parseInt(req.query.days) || 30));
    const now = new Date();
    const rangeStart = startOfDay(new Date(now.getTime() - (days - 1) * DAY));

    const tasks = await Task.find({ project: projectId })
        .select("status priority assignedTo dueDate createdAt startedAt completedAt estimatedHours actualHours")
        .lean();

    // ---- breakdowns
    const byStatus = Object.fromEntries(AvailableTaskStatus.map((s) => [s, 0]));
    const byPriority = Object.fromEntries(AvailableTaskPriority.map((p) => [p, 0]));
    let overdue = 0;
    let dueThisWeek = 0;
    let unassigned = 0;
    const weekAhead = new Date(now.getTime() + 7 * DAY);

    for (const t of tasks) {
        byStatus[t.status] = (byStatus[t.status] || 0) + 1;
        byPriority[t.priority] = (byPriority[t.priority] || 0) + 1;
        const open = t.status !== TaskStatusEnum.DONE;
        if (open && t.dueDate && new Date(t.dueDate) < now) overdue++;
        if (open && t.dueDate && new Date(t.dueDate) >= now && new Date(t.dueDate) <= weekAhead) dueThisWeek++;
        if (open && !t.assignedTo) unassigned++;
    }

    // ---- burndown / flow: open tasks at end of each day + created/completed per day
    const flow = [];
    for (let i = 0; i < days; i++) {
        const dayStart = new Date(rangeStart.getTime() + i * DAY);
        const dayEnd = new Date(dayStart.getTime() + DAY);
        let created = 0;
        let completed = 0;
        let open = 0;
        for (const t of tasks) {
            const c = new Date(t.createdAt);
            const done = t.completedAt ? new Date(t.completedAt) : null;
            if (c >= dayStart && c < dayEnd) created++;
            if (done && done >= dayStart && done < dayEnd) completed++;
            if (c < dayEnd && (!done || done >= dayEnd)) open++;
        }
        flow.push({ date: isoDay(dayStart), created, completed, open });
    }

    // ---- velocity: tasks completed per week, last 8 weeks
    const velocity = [];
    for (let w = 7; w >= 0; w--) {
        const weekEnd = new Date(startOfDay(now).getTime() + DAY - w * 7 * DAY);
        const weekStart = new Date(weekEnd.getTime() - 7 * DAY);
        const count = tasks.filter((t) => t.completedAt && new Date(t.completedAt) >= weekStart && new Date(t.completedAt) < weekEnd).length;
        velocity.push({ weekStart: isoDay(weekStart), completed: count });
    }

    // ---- cycle time (start -> done) and lead time (created -> done) in hours
    const finished = tasks.filter((t) => t.completedAt);
    const avg = (arr) => (arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : null);
    const cycleTimeHours = avg(
        finished.filter((t) => t.startedAt).map((t) => (new Date(t.completedAt) - new Date(t.startedAt)) / 36e5)
    );
    const leadTimeHours = avg(finished.map((t) => (new Date(t.completedAt) - new Date(t.createdAt)) / 36e5));

    // ---- workload per member
    const members = await ProjectMember.find({ project: projectId }).populate("user", "username fullName avatar").lean();
    const workload = members
        .filter((m) => m.user)
        .map((m) => {
            const mine = tasks.filter((t) => String(t.assignedTo) === String(m.user._id));
            return {
                user: m.user,
                role: m.role,
                open: mine.filter((t) => t.status !== TaskStatusEnum.DONE).length,
                inProgress: mine.filter((t) => t.status === TaskStatusEnum.IN_PROGRESS).length,
                done: mine.filter((t) => t.status === TaskStatusEnum.DONE).length,
                overdue: mine.filter((t) => t.status !== TaskStatusEnum.DONE && t.dueDate && new Date(t.dueDate) < now).length,
                estimatedHours: mine.reduce((sum, t) => sum + (t.estimatedHours || 0), 0),
                actualHours: mine.reduce((sum, t) => sum + (t.actualHours || 0), 0),
            };
        })
        .sort((a, b) => b.open - a.open);

    const total = tasks.length;
    const completedCount = byStatus[TaskStatusEnum.DONE] || 0;

    return res.status(200).json(
        new ApiResponse(200, "Project report generated", {
            summary: {
                total,
                completed: completedCount,
                completionRate: total ? Math.round((completedCount / total) * 100) : 0,
                overdue,
                dueThisWeek,
                unassigned,
                cycleTimeHours,
                leadTimeHours,
            },
            byStatus,
            byPriority,
            flow,
            velocity,
            workload,
        })
    );
});

//----------------------- global search (Cmd+K) ------------------------
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const globalSearch = asyncHandler(async (req, res) => {
    const q = String(req.query.q || "").trim().slice(0, 100);
    if (q.length < 1) {
        return res.status(200).json(new ApiResponse(200, "Search results", { projects: [], tasks: [] }));
    }

    const memberships = await ProjectMember.find({ user: req.user._id }).select("project").lean();
    const projectIds = memberships.map((m) => m.project);

    const regex = { $regex: escapeRegex(q), $options: "i" };
    const projects = await ProjectTable.find({ _id: { $in: projectIds }, isArchived: false, $or: [{ name: regex }, { key: regex }] })
        .select("name key description")
        .limit(5)
        .lean();

    const activeProjectIds = (await ProjectTable.find({ _id: { $in: projectIds }, isArchived: false }).select("_id key").lean());
    const keyToProject = new Map(activeProjectIds.map((p) => [p.key, p._id]));

    // Support "WEB-12" style issue-key lookups
    const taskOr = [{ title: regex }, { description: regex }, { tags: regex }];
    const keyMatch = q.match(/^([A-Za-z0-9]+)-(\d+)$/);
    if (keyMatch && keyToProject.has(keyMatch[1].toUpperCase())) {
        taskOr.push({ project: keyToProject.get(keyMatch[1].toUpperCase()), number: Number(keyMatch[2]) });
    } else if (/^\d+$/.test(q)) {
        taskOr.push({ number: Number(q) });
    }

    const tasks = await Task.find({ project: { $in: activeProjectIds.map((p) => p._id) }, $or: taskOr })
        .select("title number status priority project assignedTo")
        .populate("project", "name key")
        .populate("assignedTo", "username fullName avatar")
        .sort({ updatedAt: -1 })
        .limit(15)
        .lean();

    return res.status(200).json(new ApiResponse(200, "Search results", { projects, tasks }));
});

