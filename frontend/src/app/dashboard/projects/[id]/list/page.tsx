"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, MessageSquare, CheckSquare } from "lucide-react";
import {
    TASK_STATUSES, TASK_PRIORITIES, TaskData, priorityClass, statusMeta, updateTask, userName, userId, isOverdue,
} from "@/services/task.service";
import { getErrorMessage } from "@/lib/api";
import { useProject } from "@/hooks/useProject";
import { useProjectTasks } from "@/hooks/useProjectTasks";
import { TaskFilters, EMPTY_FILTERS, applyFilters, Filters } from "@/components/tasks/TaskFilters";
import { ViewTaskModal } from "@/components/tasks/ViewTaskModal";
import { CreateTaskModal } from "@/components/tasks/CreateTaskModal";

type SortKey = "number" | "title" | "status" | "priority" | "assignee" | "dueDate";

const PRIORITY_RANK: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const STATUS_RANK: Record<string, number> = Object.fromEntries(TASK_STATUSES.map((s, i) => [s.id, i]));

function SortHeader({ label, k, className = "", sort, onSort }: { label: string; k: SortKey; className?: string; sort: { key: SortKey; dir: 1 | -1 }; onSort: (k: SortKey) => void }) {
    return (
        <th scope="col" className={`px-4 py-2.5 text-left ${className}`} aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
            <button onClick={() => onSort(k)} className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900">
                {label}
                {sort.key === k && (sort.dir === 1 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
            </button>
        </th>
    );
}

export default function TaskListPage() {
    const { id } = useParams();
    const projectId = id as string;
    const { isAdmin, can, members, me } = useProject(projectId);
    const { tasks, setTasks, projectKey, loading, reload } = useProjectTasks(projectId);

    const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
    const [statusFilter, setStatusFilter] = useState<string>("");
    const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "number", dir: -1 });
    const [selected, setSelected] = useState<TaskData | null>(null);
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState("");

    const rows = useMemo(() => {
        const list = applyFilters(tasks, filters, me?._id, projectKey).filter((t) => !statusFilter || t.status === statusFilter);
        const value = (t: TaskData): string | number => {
            switch (sort.key) {
                case "number": return t.number ?? 0;
                case "title": return t.title.toLowerCase();
                case "status": return STATUS_RANK[t.status] ?? 0;
                case "priority": return PRIORITY_RANK[t.priority] ?? 9;
                case "assignee": return userName(t.assignedTo).toLowerCase();
                case "dueDate": return t.dueDate ? new Date(t.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
            }
        };
        return [...list].sort((a, b) => (value(a) > value(b) ? sort.dir : value(a) < value(b) ? -sort.dir : 0));
    }, [tasks, filters, statusFilter, sort, me?._id, projectKey]);

    const toggleSort = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }));

    const canEditRow = (t: TaskData) => isAdmin || (!!me && (userId(t.assignedTo) === me._id || userId(t.assignedBy) === me._id));

    const quickUpdate = async (t: TaskData, patch: Record<string, unknown>) => {
        const snapshot = tasks;
        setTasks((prev) => prev.map((x) => (x._id === t._id ? ({ ...x, ...patch } as TaskData) : x)));
        try {
            await updateTask(projectId, t._id as string, patch);
        } catch (err) {
            setTasks(snapshot);
            setError(getErrorMessage(err));
            setTimeout(() => setError(""), 4000);
        }
    };


    return (
        <div>
            {creating && <CreateTaskModal isOpen onClose={() => setCreating(false)} projectId={projectId} onTaskCreated={reload} />}
            <ViewTaskModal
                key={selected?._id || "none"}
                isOpen={!!selected}
                onClose={() => setSelected(null)}
                projectId={projectId}
                task={selected}
                projectKey={projectKey}
                members={members}
                allTasks={tasks}
                currentUserId={me?._id}
                isAdmin={isAdmin}
                canDelete={can("canDeleteTasks")}
                onChanged={(t) => setTasks((prev) => prev.map((x) => (x._id === t._id ? { ...x, ...t } : x)))}
                onDeleted={(tid) => setTasks((prev) => prev.filter((x) => x._id !== tid))}
            />

            <div className="mb-4 flex flex-wrap items-center gap-2">
                <div className="flex max-w-full overflow-x-auto rounded-md border border-slate-200 bg-white p-0.5" role="tablist" aria-label="Status">
                    {[{ id: "", title: "All" }, ...TASK_STATUSES].map((s) => {
                        const count = s.id ? tasks.filter((t) => t.status === s.id).length : tasks.length;
                        return (
                            <button
                                key={s.id || "all"}
                                onClick={() => setStatusFilter(s.id)}
                                role="tab"
                                aria-selected={statusFilter === s.id}
                                className={`whitespace-nowrap rounded px-2.5 py-1 text-[13px] font-medium transition-colors ${
                                    statusFilter === s.id ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:text-slate-900"
                                }`}
                            >
                                {s.title} <span className="tabular-nums text-slate-400">{count}</span>
                            </button>
                        );
                    })}
                </div>
                <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                    <TaskFilters value={filters} onChange={setFilters} members={members} />
                    {can("canCreateTasks") && (
                        <button onClick={() => setCreating(true)} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-900 px-3 text-[13px] font-medium text-white shadow-sm hover:bg-slate-800">
                            <Plus className="h-3.5 w-3.5" /> New task
                        </button>
                    )}
                </div>
            </div>

            {error && <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700" role="alert">{error}</div>}

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] text-[13px]">
                        <thead className="border-b border-slate-200">
                            <tr>
                                <SortHeader sort={sort} onSort={toggleSort} label="Key" k="number" className="w-24" />
                                <SortHeader sort={sort} onSort={toggleSort} label="Title" k="title" />
                                <SortHeader sort={sort} onSort={toggleSort} label="Status" k="status" className="w-40" />
                                <SortHeader sort={sort} onSort={toggleSort} label="Priority" k="priority" className="w-36" />
                                <SortHeader sort={sort} onSort={toggleSort} label="Assignee" k="assignee" className="w-44" />
                                <SortHeader sort={sort} onSort={toggleSort} label="Due" k="dueDate" className="w-32" />
                            </tr>
                        </thead>
                        <tbody>
                            {loading && (
                                <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-400">Loading tasks…</td></tr>
                            )}
                            {!loading && rows.length === 0 && (
                                <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-400">No tasks match these filters.</td></tr>
                            )}
                            {rows.map((t) => {
                                const editable = canEditRow(t);
                                return (
                                    <tr key={t._id} className="border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50">
                                        <td className="px-4 py-2.5 text-xs font-medium text-slate-400">{t.issueKey || `${projectKey}-${t.number}`}</td>
                                        <td className="px-4 py-2.5">
                                            <button onClick={() => setSelected(t)} className="text-left font-medium text-slate-900 hover:text-blue-600">
                                                {t.title}
                                            </button>
                                            <div className="mt-0.5 flex gap-3 text-[11px] text-slate-400">
                                                {!!t.subtaskStats?.total && <span className="flex items-center gap-1"><CheckSquare className="h-3 w-3" />{t.subtaskStats.done}/{t.subtaskStats.total}</span>}
                                                {!!t.commentCount && <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" />{t.commentCount}</span>}
                                                {t.tags?.slice(0, 2).map((tag) => <span key={tag}>#{tag}</span>)}
                                            </div>
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <div className="flex items-center gap-2">
                                                <span className={`h-2 w-2 shrink-0 rounded-full ${statusMeta(t.status).dot}`} />
                                                <select
                                                    value={t.status}
                                                    disabled={!editable}
                                                    onChange={(e) => quickUpdate(t, { status: e.target.value })}
                                                    aria-label={`Status of ${t.title}`}
                                                    className="rounded border border-transparent bg-transparent py-0.5 text-[13px] text-slate-700 outline-none hover:border-slate-200 disabled:opacity-70"
                                                >
                                                    {TASK_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                                                </select>
                                            </div>
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <select
                                                value={t.priority}
                                                disabled={!editable}
                                                onChange={(e) => quickUpdate(t, { priority: e.target.value })}
                                                aria-label={`Priority of ${t.title}`}
                                                className={`rounded border px-1.5 py-0.5 text-[11px] font-medium capitalize outline-none disabled:opacity-80 ${priorityClass(t.priority)}`}
                                            >
                                                {TASK_PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                                            </select>
                                        </td>
                                        <td className="px-4 py-2.5 text-slate-600">{userName(t.assignedTo)}</td>
                                        <td className={`px-4 py-2.5 text-[13px] ${isOverdue(t) ? "text-red-600" : "text-slate-500"}`}>
                                            {t.dueDate ? new Date(t.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "2-digit" }) : "—"}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
            <p className="mt-3 text-xs text-slate-400">{rows.length} of {tasks.length} {tasks.length === 1 ? "task" : "tasks"}</p>
        </div>
    );
}
