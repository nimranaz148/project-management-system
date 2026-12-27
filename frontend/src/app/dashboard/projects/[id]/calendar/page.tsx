"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ChevronLeft, ChevronRight, CalendarX2 } from "lucide-react";
import { TaskData, statusMeta, updateTask, userId, isOverdue } from "@/services/task.service";
import { getErrorMessage } from "@/lib/api";
import { useProject } from "@/hooks/useProject";
import { useProjectTasks } from "@/hooks/useProjectTasks";
import { ViewTaskModal } from "@/components/tasks/ViewTaskModal";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function CalendarPage() {
    const { id } = useParams();
    const projectId = id as string;
    const { isAdmin, can, members, me } = useProject(projectId);
    const { tasks, setTasks, projectKey, loading } = useProjectTasks(projectId);

    const [cursor, setCursor] = useState(() => {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), 1);
    });
    const [selected, setSelected] = useState<TaskData | null>(null);
    const [dragId, setDragId] = useState<string | null>(null);
    const [error, setError] = useState("");

    // 6x7 grid starting on Monday
    const days = useMemo(() => {
        const first = new Date(cursor);
        const offset = (first.getDay() + 6) % 7;
        const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
        return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    }, [cursor]);

    const byDay = useMemo(() => {
        const map = new Map<string, TaskData[]>();
        for (const t of tasks) {
            if (!t.dueDate) continue;
            const k = t.dueDate.slice(0, 10);
            map.set(k, [...(map.get(k) || []), t]);
        }
        return map;
    }, [tasks]);

    const unscheduled = tasks.filter((t) => !t.dueDate && t.status !== "done");
    const todayKey = dayKey(new Date());

    const canEdit = (t: TaskData) => isAdmin || (!!me && (userId(t.assignedTo) === me._id || userId(t.assignedBy) === me._id));

    // Drag a task onto a day to reschedule it
    const reschedule = async (taskId: string, day: Date) => {
        const t = tasks.find((x) => x._id === taskId);
        if (!t || !canEdit(t)) return;
        const iso = dayKey(day);
        const snapshot = tasks;
        setTasks((prev) => prev.map((x) => (x._id === taskId ? { ...x, dueDate: `${iso}T00:00:00.000Z` } : x)));
        try {
            await updateTask(projectId, taskId, { dueDate: iso });
        } catch (err) {
            setTasks(snapshot);
            setError(getErrorMessage(err));
            setTimeout(() => setError(""), 4000);
        }
    };

    const TaskChip = ({ t }: { t: TaskData }) => (
        <button
            draggable={canEdit(t)}
            onDragStart={() => setDragId(t._id as string)}
            onDragEnd={() => setDragId(null)}
            onClick={() => setSelected(t)}
            title={t.title}
            className={`flex w-full items-center gap-1.5 truncate rounded-md border px-1.5 py-1 text-left text-[11px] font-semibold transition-colors hover:border-indigo-300 ${
                t.status === "done" ? "border-slate-100 bg-slate-50 text-slate-400 line-through" : isOverdue(t) ? "border-red-200 bg-red-50 text-red-700" : "border-slate-200 bg-white text-slate-700"
            }`}
        >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusMeta(t.status).dot}`} />
            <span className="truncate">{t.title}</span>
        </button>
    );

    return (
        <div>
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

            <div className="mb-5 flex items-center justify-between">
                <h2 className="font-syne text-2xl font-extrabold text-slate-900">
                    {cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
                </h2>
                <div className="flex items-center gap-2">
                    <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} aria-label="Previous month" className="rounded-xl border border-slate-200 bg-white p-2 hover:bg-slate-50">
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button onClick={() => { const d = new Date(); setCursor(new Date(d.getFullYear(), d.getMonth(), 1)); }} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold hover:bg-slate-50">
                        Today
                    </button>
                    <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} aria-label="Next month" className="rounded-xl border border-slate-200 bg-white p-2 hover:bg-slate-50">
                        <ChevronRight className="h-4 w-4" />
                    </button>
                </div>
            </div>

            {error && <div className="mb-3 rounded-xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600" role="alert">{error}</div>}

            <div className="flex flex-col gap-5 xl:flex-row">
                <div className="flex-1 overflow-x-auto rounded-[20px] border border-slate-200/80 bg-white shadow-sm">
                    <div className="grid min-w-[700px] grid-cols-7 border-b border-slate-100 bg-slate-50/80">
                        {WEEKDAYS.map((d) => <div key={d} className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">{d}</div>)}
                    </div>
                    <div className="grid min-w-[700px] grid-cols-7">
                        {days.map((day) => {
                            const k = dayKey(day);
                            const inMonth = day.getMonth() === cursor.getMonth();
                            const items = byDay.get(k) || [];
                            return (
                                <div
                                    key={k}
                                    onDragOver={(e) => dragId && e.preventDefault()}
                                    onDrop={() => dragId && reschedule(dragId, day)}
                                    className={`min-h-[110px] border-b border-r border-slate-100 p-1.5 ${inMonth ? "bg-white" : "bg-slate-50/60"} ${dragId ? "hover:bg-indigo-50/60" : ""}`}
                                >
                                    <div className={`mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                                        k === todayKey ? "bg-[#113248] text-white" : inMonth ? "text-slate-700" : "text-slate-300"
                                    }`}>
                                        {day.getDate()}
                                    </div>
                                    <div className="space-y-1">
                                        {items.slice(0, 3).map((t) => <TaskChip key={t._id} t={t} />)}
                                        {items.length > 3 && <p className="px-1 text-[10px] font-bold text-slate-400">+{items.length - 3} more</p>}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <aside className="w-full shrink-0 rounded-[20px] border border-slate-200/80 bg-white p-4 shadow-sm xl:w-64">
                    <h3 className="mb-1 flex items-center gap-2 text-sm font-bold text-slate-900"><CalendarX2 className="h-4 w-4" /> Unscheduled</h3>
                    <p className="mb-3 text-xs text-slate-400">Drag onto a day to set a due date.</p>
                    <div className="space-y-1.5">
                        {loading && <p className="text-xs text-slate-400">Loading…</p>}
                        {!loading && unscheduled.length === 0 && <p className="text-xs font-semibold text-slate-400">Everything has a date 🎉</p>}
                        {unscheduled.map((t) => <TaskChip key={t._id} t={t} />)}
                    </div>
                </aside>
            </div>
        </div>
    );
}
