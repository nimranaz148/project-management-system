"use client";

import { Search, X } from "lucide-react";
import { TASK_PRIORITIES, TaskData, userId } from "@/services/task.service";
import { TeamMember } from "@/services/team.service";

export interface Filters {
    search: string;
    assignee: string; // "" | "me" | "unassigned" | userId
    priority: string;
}

export const EMPTY_FILTERS: Filters = { search: "", assignee: "", priority: "" };

export const applyFilters = (tasks: TaskData[], f: Filters, meId?: string, projectKey = "") => {
    const q = f.search.trim().toLowerCase();
    return tasks.filter((t) => {
        if (q) {
            const key = (t.issueKey || `${projectKey}-${t.number}`).toLowerCase();
            const hay = `${t.title} ${t.description || ""} ${(t.tags || []).join(" ")} ${key}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        const a = userId(t.assignedTo);
        if (f.assignee === "me" && a !== meId) return false;
        if (f.assignee === "unassigned" && a) return false;
        if (f.assignee && !["me", "unassigned"].includes(f.assignee) && a !== f.assignee) return false;
        if (f.priority && t.priority !== f.priority) return false;
        return true;
    });
};

export function TaskFilters({ value, onChange, members }: { value: Filters; onChange: (f: Filters) => void; members: TeamMember[] }) {
    const active = value.search || value.assignee || value.priority;
    return (
        <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:w-60 sm:flex-none">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                    value={value.search}
                    onChange={(e) => onChange({ ...value, search: e.target.value })}
                    placeholder="Filter by title, tag or key…"
                    aria-label="Filter tasks"
                    className="h-8 w-full rounded-md border border-slate-200 bg-white pl-8 pr-3 text-[13px] text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/15"
                />
            </div>
            <select
                value={value.assignee}
                onChange={(e) => onChange({ ...value, assignee: e.target.value })}
                aria-label="Filter by assignee"
                className="h-8 rounded-md border border-slate-200 bg-white px-2 text-[13px] text-slate-700 outline-none hover:border-slate-300 focus:border-indigo-400"
            >
                <option value="">All assignees</option>
                <option value="me">Assigned to me</option>
                <option value="unassigned">Unassigned</option>
                {members.map((m) => (
                    <option key={m.user._id} value={m.user._id}>{m.user.fullName || m.user.username}</option>
                ))}
            </select>
            <select
                value={value.priority}
                onChange={(e) => onChange({ ...value, priority: e.target.value })}
                aria-label="Filter by priority"
                className="h-8 rounded-md border border-slate-200 bg-white px-2 text-[13px] text-slate-700 outline-none hover:border-slate-300 focus:border-indigo-400"
            >
                <option value="">All priorities</option>
                {TASK_PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            {active && (
                <button onClick={() => onChange(EMPTY_FILTERS)} className="flex h-8 items-center gap-1 rounded-md px-2 text-[13px] font-medium text-slate-500 hover:bg-slate-100">
                    <X className="h-3.5 w-3.5" /> Clear
                </button>
            )}
        </div>
    );
}

export function PresenceStack({ users }: { users: { userId: string; username: string; fullName?: string }[] }) {
    if (!users.length) return null;
    return (
        <div className="flex items-center gap-2" aria-label={`${users.length} viewing now`}>
            <div className="flex -space-x-2">
                {users.slice(0, 5).map((u) => (
                    <div
                        key={u.userId}
                        title={`${u.fullName || u.username} is viewing`}
                        className="relative flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-indigo-100 text-[10px] font-semibold uppercase text-indigo-700"
                    >
                        {(u.fullName || u.username).charAt(0)}
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
                    </div>
                ))}
            </div>
            <span className="hidden text-xs text-slate-500 sm:inline">{users.length} online</span>
        </div>
    );
}
