"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, ArrowRight, Bot, CalendarClock, CheckCircle2, CircleDot, ListChecks, Sparkles } from "lucide-react";
import { useProject } from "@/hooks/useProject";
import { useProjectTasks } from "@/hooks/useProjectTasks";
import { TASK_STATUSES, isOverdue, userName } from "@/services/task.service";
import { ActivityLog, describeActivity, getProjectActivity, isAiActivity, timeAgo } from "@/lib/activity";
import { Initials, PriorityIcon } from "@/components/tasks/TaskBits";

const DAY = 864e5;
const BAR_COLOR: Record<string, string> = { todo: "bg-slate-300", "in-progress": "bg-indigo-500", review: "bg-amber-400", done: "bg-emerald-500" };

function Stat({ label, value, icon: Icon, tone = "text-slate-900" }: { label: string; value: number | string; icon: React.ElementType; tone?: string }) {
    return (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-[13px] text-slate-500">
                {label}
                <Icon className="h-4 w-4 text-slate-400" />
            </div>
            <div className={`mt-2 text-2xl font-semibold tabular-nums ${tone}`}>{value}</div>
        </div>
    );
}

export default function ProjectOverviewPage() {
    const { id } = useParams();
    const projectId = String(id);
    const { members, loading: projectLoading } = useProject(projectId);
    const { tasks, projectKey, loading } = useProjectTasks(projectId);
    const [activity, setActivity] = useState<ActivityLog[] | null>(null);
    // Fixed reference time for date maths (render must stay pure)
    const [now] = useState(() => Date.now());

    useEffect(() => {
        getProjectActivity(projectId, 12).then(setActivity).catch(() => setActivity([]));
    }, [projectId]);

    const view = useMemo(() => {
        const done = tasks.filter((t) => t.status === "done");
        const open = tasks.filter((t) => t.status !== "done");
        const overdue = open.filter((t) => isOverdue(t));
        const upcoming = open
            .filter((t) => t.dueDate)
            .sort((a, b) => new Date(a.dueDate as string).getTime() - new Date(b.dueDate as string).getTime())
            .slice(0, 6);
        const doneThisWeek = done.filter((t) => t.completedAt && new Date(t.completedAt).getTime() > now - 7 * DAY).length;
        const byStatus = TASK_STATUSES.map((s) => ({ ...s, count: tasks.filter((t) => t.status === s.id).length }));
        const progress = tasks.length ? Math.round((done.length / tasks.length) * 100) : 0;
        return { done, open, overdue, upcoming, doneThisWeek, byStatus, progress };
    }, [tasks, now]);

    if (loading || projectLoading) {
        return (
            <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-lg bg-slate-100" />)}
                </div>
                <div className="h-72 animate-pulse rounded-lg bg-slate-100" />
            </div>
        );
    }

    const base = `/dashboard/projects/${projectId}`;

    return (
        <div className="mx-auto max-w-6xl">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat label="Progress" value={`${view.progress}%`} icon={CheckCircle2} />
                <Stat label="Open tasks" value={view.open.length} icon={CircleDot} />
                <Stat label="Overdue" value={view.overdue.length} icon={AlertTriangle} tone={view.overdue.length ? "text-red-600" : "text-slate-900"} />
                <Stat label="Done this week" value={view.doneThisWeek} icon={ListChecks} />
            </div>

            {/* Status breakdown */}
            <section className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">Status</h2>
                    <span className="text-xs tabular-nums text-slate-500">{tasks.length} {tasks.length === 1 ? "task" : "tasks"}</span>
                </div>
                <div className="mt-3 flex h-2 gap-[2px] overflow-hidden rounded-full bg-slate-100">
                    {view.byStatus.map((s) =>
                        s.count ? <div key={s.id} className={BAR_COLOR[s.id]} style={{ width: `${(s.count / Math.max(1, tasks.length)) * 100}%` }} title={`${s.title}: ${s.count}`} /> : null
                    )}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
                    {view.byStatus.map((s) => (
                        <span key={s.id} className="flex items-center gap-1.5 text-xs text-slate-600">
                            <span className={`h-2 w-2 rounded-full ${BAR_COLOR[s.id]}`} />
                            {s.title} <span className="tabular-nums text-slate-400">{s.count}</span>
                        </span>
                    ))}
                </div>
            </section>

            <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
                <div className="space-y-8">
                    {/* Upcoming */}
                    <section>
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-sm font-semibold text-slate-900">Upcoming deadlines</h2>
                            <Link href={`${base}/calendar`} className="text-[13px] text-slate-500 hover:text-slate-900">Calendar</Link>
                        </div>
                        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                            {view.upcoming.length === 0 ? (
                                <p className="px-4 py-10 text-center text-sm text-slate-400">No open tasks have a due date.</p>
                            ) : (
                                <ul className="divide-y divide-slate-100">
                                    {view.upcoming.map((t) => {
                                        const late = isOverdue(t);
                                        return (
                                            <li key={t._id}>
                                                <Link href={`${base}/board`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                                                    <PriorityIcon priority={t.priority} />
                                                    <span className="w-16 shrink-0 text-xs font-medium text-slate-400">{t.issueKey || `${projectKey}-${t.number}`}</span>
                                                    <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{t.title}</span>
                                                    <Initials name={t.assignedTo ? userName(t.assignedTo) : undefined} />
                                                    <span className={`flex w-20 shrink-0 items-center justify-end gap-1 text-xs ${late ? "text-red-600" : "text-slate-500"}`}>
                                                        <CalendarClock className="h-3 w-3" />
                                                        {new Date(t.dueDate as string).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                                                    </span>
                                                </Link>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>
                    </section>

                    {/* Activity */}
                    <section>
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-sm font-semibold text-slate-900">Recent activity</h2>
                            <Link href={`${base}/activity`} className="text-[13px] text-slate-500 hover:text-slate-900">View all</Link>
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-white px-4 py-2">
                            {activity === null ? (
                                <div className="space-y-3 py-2">{[0, 1, 2].map((i) => <div key={i} className="h-4 animate-pulse rounded bg-slate-100" />)}</div>
                            ) : activity.length === 0 ? (
                                <p className="py-8 text-center text-sm text-slate-400">Nothing has happened here yet.</p>
                            ) : (
                                <ul>
                                    {activity.slice(0, 8).map((log) => {
                                        const who = log.user?.fullName || log.user?.username || "Someone";
                                        return (
                                            <li key={log._id} className="flex items-start gap-3 py-2">
                                                {isAiActivity(log) ? (
                                                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-50"><Bot className="h-3 w-3 text-indigo-600" /></span>
                                                ) : (
                                                    <span className="mt-0.5"><Initials name={who} /></span>
                                                )}
                                                <p className="min-w-0 flex-1 text-[13px] leading-5 text-slate-600">
                                                    <span className="font-medium text-slate-900">{who}</span> {describeActivity(log)}
                                                </p>
                                                <span className="shrink-0 text-xs text-slate-400" suppressHydrationWarning>{timeAgo(log.createdAt)}</span>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>
                    </section>
                </div>

                <aside className="space-y-8">
                    <section>
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-sm font-semibold text-slate-900">Team</h2>
                            <Link href={`${base}/team`} className="text-[13px] text-slate-500 hover:text-slate-900">Manage</Link>
                        </div>
                        <ul className="rounded-lg border border-slate-200 bg-white p-2">
                            {members.map((m) => {
                                const name = m.user?.fullName || m.user?.username || m.user?.email;
                                const openCount = view.open.filter((t) => t.assignedTo && typeof t.assignedTo !== "string" && t.assignedTo._id === m.user?._id).length;
                                return (
                                    <li key={m._id} className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
                                        <Initials name={name} size="h-6 w-6 text-[10px]" />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-[13px] font-medium text-slate-800">{name}</span>
                                            <span className="block text-[11px] capitalize text-slate-400">{m.role.replace("_", " ")}</span>
                                        </span>
                                        <span className="text-xs tabular-nums text-slate-500" title="Open tasks">{openCount} open</span>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>

                    <section className="rounded-lg border border-slate-200 bg-gradient-to-b from-indigo-50/70 to-white p-4">
                        <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-indigo-600" />
                            <h2 className="text-sm font-semibold text-slate-900">AI for this project</h2>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                            Forecast the finish date, let the AI watch deadlines, and review what it has learned.
                        </p>
                        <div className="mt-3 space-y-1">
                            {[
                                { href: `${base}/reports`, label: "Delivery forecast" },
                                { href: `${base}/ai-inbox`, label: "AI Inbox" },
                                { href: `${base}/ai-learning`, label: "AI Learning" },
                            ].map((l) => (
                                <Link key={l.href} href={l.href} className="flex items-center justify-between rounded-md px-2 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-white">
                                    {l.label} <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                                </Link>
                            ))}
                        </div>
                    </section>
                </aside>
            </div>
        </div>
    );
}
