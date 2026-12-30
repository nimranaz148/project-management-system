"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, CircleDot, FolderPlus, Inbox, Plus, Sparkles } from "lucide-react";
import { getCurrentUser } from "@/services/auth.service";
import { listProjects } from "@/services/project.service";
import { getMyTasks, TaskData } from "@/services/task.service";
import { projectColor } from "@/lib/projectColor";

interface ProjectRow {
    project: { _id: string; name: string; key?: string; description?: string };
    role: string;
    stats: { totalTasks: number; completedTasks: number; overdueTasks: number; progress: number };
}

type MyTask = Omit<TaskData, "project"> & { project?: { _id: string; name: string; key?: string } | string };

const DAY = 864e5;

const greeting = () => {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

const STATUS_DOT: Record<string, string> = {
    todo: "border-slate-400",
    "in-progress": "border-blue-500 bg-blue-500/20",
    review: "border-amber-500 bg-amber-500/20",
    done: "border-emerald-500 bg-emerald-500",
};

function dueLabel(due?: string | null) {
    if (!due) return null;
    const d = new Date(due);
    const days = Math.ceil((d.getTime() - Date.now()) / DAY);
    if (days < 0) return { text: `${-days}d overdue`, tone: "text-red-600" };
    if (days === 0) return { text: "Due today", tone: "text-amber-600" };
    if (days === 1) return { text: "Tomorrow", tone: "text-amber-600" };
    return { text: d.toLocaleDateString(undefined, { day: "numeric", month: "short" }), tone: "text-slate-500" };
}

function Stat({ label, value, icon: Icon, tone = "text-neutral-900", hint }: { label: string; value: number; icon: React.ElementType; tone?: string; hint?: string }) {
    return (
        <div className="bg-white p-5">
            <div className="flex items-center gap-2 text-[13px] text-neutral-500">
                <Icon className="h-3.5 w-3.5" /> {label}
            </div>
            <div className={`mt-3 text-3xl font-semibold tracking-tight tabular-nums ${tone}`}>{value}</div>
            {hint && <div className="mt-1 text-xs text-neutral-400">{hint}</div>}
        </div>
    );
}

export default function HomePage() {
    const [name, setName] = useState("");
    const [projects, setProjects] = useState<ProjectRow[]>([]);
    const [tasks, setTasks] = useState<MyTask[]>([]);
    const [loaded, setLoaded] = useState(false);
    // Fixed reference time for date maths (render must stay pure)
    const [now] = useState(() => Date.now());

    useEffect(() => {
        Promise.all([getCurrentUser().catch(() => null), listProjects().catch(() => null), getMyTasks("assigned").catch(() => null)])
            .then(([userRes, projRes, taskRes]) => {
                const u = userRes?.data?.user ?? userRes?.data;
                setName((u?.fullName || u?.username || "").split(" ")[0]);
                setProjects(Array.isArray(projRes?.data?.data) ? projRes.data.data : []);
                setTasks(taskRes?.data?.data?.tasks || []);
            })
            .finally(() => setLoaded(true));
    }, []);

    const view = useMemo(() => {
        const open = tasks.filter((t) => t.status !== "done");
        const overdue = open.filter((t) => t.dueDate && new Date(t.dueDate).getTime() < now);
        const dueSoon = open.filter((t) => t.dueDate && new Date(t.dueDate).getTime() >= now && new Date(t.dueDate).getTime() < now + 7 * DAY);
        const doneThisWeek = tasks.filter((t) => t.status === "done" && t.completedAt && new Date(t.completedAt).getTime() > now - 7 * DAY);
        // Most urgent first: overdue, then by due date, then in progress
        const focus = [...open]
            .sort((a, b) => {
                const da = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
                const db = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
                if (da !== db) return da - db;
                return (b.status === "in-progress" ? 1 : 0) - (a.status === "in-progress" ? 1 : 0);
            })
            .slice(0, 8);
        return { open, overdue, dueSoon, doneThisWeek, focus };
    }, [tasks, now]);

    // Plain-language list of what needs attention, most urgent first
    const briefing = useMemo(() => {
        const out: { text: string; href: string; tone: string }[] = [];
        const keyOf = (t: MyTask) => t.issueKey || (typeof t.project === "object" && t.project?.key && t.number ? `${t.project.key}-${t.number}` : "");
        const linkOf = (t: MyTask) => (typeof t.project === "object" && t.project ? `/dashboard/projects/${t.project._id}/board` : "/dashboard/tasks");
        for (const t of view.overdue.slice(0, 2)) out.push({ text: `${keyOf(t)} “${t.title}” is overdue. Move the date or hand it over?`, href: linkOf(t), tone: "bg-red-500" });
        if (view.dueSoon.length) out.push({ text: `${view.dueSoon.length} ${view.dueSoon.length === 1 ? "task is" : "tasks are"} due in the next 7 days.`, href: "/dashboard/tasks", tone: "bg-amber-500" });
        const behind = projects.filter((p) => p.stats.overdueTasks > 0).sort((a, b) => b.stats.overdueTasks - a.stats.overdueTasks)[0];
        if (behind) out.push({ text: `${behind.project.name} is ${behind.stats.progress}% done with ${behind.stats.overdueTasks} late ${behind.stats.overdueTasks === 1 ? "task" : "tasks"}. Check the forecast.`, href: `/dashboard/projects/${behind.project._id}/reports`, tone: "bg-neutral-400" });
        return out;
    }, [view, projects]);

    const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

    if (!loaded) {
        return (
            <div className="mx-auto max-w-6xl space-y-6">
                <div className="h-14 w-72 animate-pulse rounded-md bg-slate-100" />
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-lg bg-slate-100" />)}
                </div>
                <div className="h-80 animate-pulse rounded-lg bg-slate-100" />
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-6xl">
            <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="font-mono text-[12px] uppercase tracking-wider text-neutral-500" suppressHydrationWarning>{today}</p>
                    <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-neutral-900" suppressHydrationWarning>
                        {greeting()}{name ? `, ${name}` : ""}
                    </h1>
                    <p className="mt-1 text-[15px] text-neutral-600">
                        {projects.length === 0
                            ? "Create your first project to get started."
                            : view.overdue.length
                              ? `${view.open.length} open ${view.open.length === 1 ? "task" : "tasks"}, ${view.overdue.length} overdue.`
                              : view.open.length
                                ? `${view.open.length} open ${view.open.length === 1 ? "task" : "tasks"}. Nothing overdue.`
                                : "You're all caught up."}
                    </p>
                </div>
                <div className="flex gap-2">
                    <Link href="/dashboard/tasks" className="inline-flex h-9 items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-3 text-[13px] font-medium text-neutral-800 hover:bg-neutral-50">
                        <CircleDot className="h-3.5 w-3.5" /> My tasks
                    </Link>
                    <Link href="/dashboard/projects/new" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-neutral-900 px-3 text-[13px] font-medium text-white hover:bg-neutral-700">
                        <Plus className="h-3.5 w-3.5" /> New project
                    </Link>
                </div>
            </header>

            {projects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center">
                    <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-slate-200">
                        <FolderPlus className="h-5 w-5 text-blue-600" />
                    </span>
                    <h2 className="mt-5 text-lg font-semibold text-neutral-900">Create your first project</h2>
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
                        Projects hold your board, reports and AI teammate. You can invite your team any time.
                    </p>
                    <Link href="/dashboard/projects/new" className="mt-6 inline-flex h-9 items-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800">
                        New project <ArrowRight className="h-4 w-4" />
                    </Link>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-neutral-200 bg-neutral-200 lg:grid-cols-4">
                        <Stat label="Assigned to me" value={view.open.length} icon={CircleDot} hint="Open tasks" />
                        <Stat label="Due this week" value={view.dueSoon.length} icon={CalendarClock} tone={view.dueSoon.length ? "text-amber-600" : "text-neutral-900"} hint="Next 7 days" />
                        <Stat label="Overdue" value={view.overdue.length} icon={AlertTriangle} tone={view.overdue.length ? "text-red-600" : "text-neutral-900"} hint="Past due date" />
                        <Stat label="Completed" value={view.doneThisWeek.length} icon={CheckCircle2} hint="Last 7 days" />
                    </div>

                    {/* AI briefing: what needs attention today, from the user's own data */}
                    {briefing.length > 0 && (
                        <section className="mt-4 rounded-xl border border-neutral-200 bg-white">
                            <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3">
                                <span className="flex items-center gap-2 text-[13px] font-semibold text-neutral-900">
                                    <Sparkles className="h-3.5 w-3.5 text-amber-500" /> AI briefing
                                </span>
                                {projects[0] && (
                                    <Link href={`/dashboard/projects/${projects[0].project._id}/ai-inbox`} className="text-[12.5px] text-neutral-500 hover:text-neutral-900">
                                        Open AI Inbox
                                    </Link>
                                )}
                            </div>
                            <ul className="divide-y divide-neutral-100">
                                {briefing.map((b) => (
                                    <li key={b.text}>
                                        <Link href={b.href} className="flex items-center gap-3 px-5 py-3 text-[13.5px] hover:bg-neutral-50">
                                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${b.tone}`} />
                                            <span className="flex-1 text-neutral-700">{b.text}</span>
                                            <ArrowRight className="h-3.5 w-3.5 text-neutral-400" />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
                        {/* My work */}
                        <section>
                            <div className="mb-3 flex items-center justify-between">
                                <h2 className="text-sm font-semibold text-neutral-900">My work</h2>
                                <Link href="/dashboard/tasks" className="text-[13px] text-slate-500 hover:text-neutral-900">View all</Link>
                            </div>
                            <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
                                {view.focus.length === 0 ? (
                                    <div className="flex flex-col items-center px-6 py-12 text-center">
                                        <Inbox className="h-6 w-6 text-slate-300" />
                                        <p className="mt-3 text-sm font-medium text-slate-700">You&apos;re all caught up</p>
                                        <p className="mt-1 text-xs text-slate-400">Tasks assigned to you will show up here.</p>
                                    </div>
                                ) : (
                                    <ul className="divide-y divide-slate-100">
                                        {view.focus.map((t) => {
                                            const project = typeof t.project === "object" ? t.project : undefined;
                                            const due = dueLabel(t.dueDate);
                                            const key = t.issueKey || (project?.key && t.number ? `${project.key}-${t.number}` : "");
                                            return (
                                                <li key={t._id}>
                                                    <Link
                                                        href={project ? `/dashboard/projects/${project._id}/board` : "/dashboard/tasks"}
                                                        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50"
                                                    >
                                                        <span className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${STATUS_DOT[t.status] || STATUS_DOT.todo}`} />
                                                        <span className="w-16 shrink-0 text-xs font-medium text-slate-400">{key}</span>
                                                        <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{t.title}</span>
                                                        {project && (
                                                            <span className="hidden items-center gap-1.5 text-xs text-slate-500 sm:flex">
                                                                <span className={`h-2 w-2 rounded-[2px] ${projectColor(project._id)}`} />
                                                                {project.name}
                                                            </span>
                                                        )}
                                                        {due && <span className={`w-24 shrink-0 text-right text-xs ${due.tone}`}>{due.text}</span>}
                                                    </Link>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </div>
                        </section>

                        {/* Projects */}
                        <section>
                            <div className="mb-3 flex items-center justify-between">
                                <h2 className="text-sm font-semibold text-neutral-900">Projects</h2>
                                <Link href="/dashboard/projects" className="text-[13px] text-slate-500 hover:text-neutral-900">All projects</Link>
                            </div>
                            <div className="space-y-2">
                                {projects.slice(0, 6).map(({ project, stats }) => (
                                    <Link
                                        key={project._id}
                                        href={`/dashboard/projects/${project._id}/board`}
                                        className="block rounded-xl border border-neutral-200 bg-white p-4 transition hover:border-neutral-300"
                                    >
                                        <div className="flex items-center gap-2">
                                            <span className={`h-2.5 w-2.5 rounded-[3px] ${projectColor(project._id)}`} />
                                            <span className="flex-1 truncate text-sm font-medium text-neutral-900">{project.name}</span>
                                            <span className="text-xs tabular-nums text-slate-500">{stats.progress}%</span>
                                        </div>
                                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                            <div className="h-full rounded-full bg-neutral-900" style={{ width: `${stats.progress}%` }} />
                                        </div>
                                        <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                                            <span className="tabular-nums">{stats.completedTasks} of {stats.totalTasks} done</span>
                                            {stats.overdueTasks > 0 && (
                                                <span className="flex items-center gap-1 text-red-600">
                                                    <AlertTriangle className="h-3 w-3" /> {stats.overdueTasks} overdue
                                                </span>
                                            )}
                                        </div>
                                    </Link>
                                ))}
                            </div>
                            <div className="mt-4 flex items-start gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                                <p className="text-xs leading-relaxed text-blue-900">
                                    Open any task and press <strong>Break this down</strong>: the AI Teammate drafts subtasks you can edit before
                                    anything changes.
                                </p>
                            </div>
                        </section>
                    </div>
                </>
            )}
        </div>
    );
}
