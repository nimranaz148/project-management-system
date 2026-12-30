"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, CircleDot, FolderPlus, Inbox, Plus, Sparkles } from "lucide-react";
import { HeroOrb } from "@/components/landing/HeroOrb";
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
    "in-progress": "border-indigo-500 bg-indigo-500/20",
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

const CHIP: Record<string, string> = {
    indigo: "from-indigo-500 to-violet-500 shadow-indigo-500/30",
    amber: "from-amber-400 to-orange-500 shadow-amber-500/30",
    rose: "from-rose-500 to-pink-500 shadow-rose-500/30",
    emerald: "from-emerald-400 to-teal-500 shadow-emerald-500/30",
};

function Stat({ label, value, icon: Icon, tone = "text-slate-900", hint, chip = "indigo" }: { label: string; value: number; icon: React.ElementType; tone?: string; hint?: string; chip?: keyof typeof CHIP }) {
    return (
        <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-12px_rgba(79,70,229,0.25)]">
            <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-slate-500">{label}</span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br text-white shadow-lg ${CHIP[chip]}`}>
                    <Icon className="h-4 w-4" />
                </span>
            </div>
            <div className={`mt-3 text-3xl font-semibold tracking-tight tabular-nums ${tone}`}>{value}</div>
            {hint && <div className="mt-0.5 text-xs text-slate-400">{hint}</div>}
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
            {/* Hero: the landing page's look, inside the app */}
            <section className="relative mb-6 overflow-hidden rounded-3xl bg-[#07070c] px-6 py-8 text-white shadow-[0_30px_80px_-30px_rgba(79,70,229,0.55)] ring-1 ring-white/10 sm:px-10 sm:py-10">
                <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                    <div className="pc-aurora absolute -left-20 -top-32 h-[360px] w-[620px] rounded-full bg-[conic-gradient(from_180deg,rgba(99,102,241,0.45),rgba(168,85,247,0.3),rgba(56,189,248,0.25),rgba(99,102,241,0.45))] opacity-60 blur-[90px]" />
                    <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_at_top_left,black_20%,transparent_70%)]" />
                </div>
                <div className="pointer-events-none absolute -right-20 top-1/2 hidden -translate-y-1/2 md:block lg:-right-6" aria-hidden="true">
                    <HeroOrb className="h-[360px] w-[360px]" />
                </div>
                <div className="relative max-w-xl">
                    <p className="text-[13px] font-medium text-zinc-400" suppressHydrationWarning>{today}</p>
                    <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-[40px]" suppressHydrationWarning>
                        {greeting()}{name ? `, ` : ""}
                        {name && <span className="bg-gradient-to-r from-indigo-300 via-fuchsia-300 to-sky-300 bg-clip-text text-transparent">{name}</span>}
                    </h1>
                    <p className="mt-3 text-[15px] leading-relaxed text-zinc-400">
                        {projects.length === 0
                            ? "Create your first project and your AI teammate starts working with you."
                            : view.overdue.length
                              ? `You have ${view.open.length} open ${view.open.length === 1 ? "task" : "tasks"}, and ${view.overdue.length} ${view.overdue.length === 1 ? "needs" : "need"} attention today.`
                              : view.open.length
                                ? `You have ${view.open.length} open ${view.open.length === 1 ? "task" : "tasks"}. Nothing is overdue. Nice.`
                                : "You're all caught up. A good day to plan what's next."}
                    </p>
                    <div className="mt-6 flex flex-wrap gap-2">
                        <Link href="/dashboard/projects/new" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-zinc-900 transition hover:bg-zinc-200">
                            <Plus className="h-3.5 w-3.5" /> New project
                        </Link>
                        <Link href="/dashboard/tasks" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 text-[13px] font-medium text-zinc-200 backdrop-blur transition hover:bg-white/[0.12]">
                            <CircleDot className="h-3.5 w-3.5" /> My tasks
                        </Link>
                        {projects[0] && (
                            <Link href={`/dashboard/projects/${projects[0].project._id}/ai-inbox`} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-4 text-[13px] font-medium text-indigo-200 backdrop-blur transition hover:bg-indigo-500/25">
                                <Sparkles className="h-3.5 w-3.5" /> AI Inbox
                            </Link>
                        )}
                    </div>
                </div>
            </section>

            {projects.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                    <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-slate-200">
                        <FolderPlus className="h-5 w-5 text-indigo-600" />
                    </span>
                    <h2 className="mt-5 text-lg font-semibold text-slate-900">Create your first project</h2>
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
                        Projects hold your board, reports and AI teammate. You can invite your team any time.
                    </p>
                    <Link href="/dashboard/projects/new" className="mt-6 inline-flex h-9 items-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800">
                        New project <ArrowRight className="h-4 w-4" />
                    </Link>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        <Stat label="Assigned to me" value={view.open.length} icon={CircleDot} hint="Open tasks" chip="indigo" />
                        <Stat label="Due this week" value={view.dueSoon.length} icon={CalendarClock} tone={view.dueSoon.length ? "text-amber-600" : "text-slate-900"} hint="Next 7 days" chip="amber" />
                        <Stat label="Overdue" value={view.overdue.length} icon={AlertTriangle} tone={view.overdue.length ? "text-red-600" : "text-slate-900"} hint="Past due date" chip="rose" />
                        <Stat label="Completed" value={view.doneThisWeek.length} icon={CheckCircle2} hint="Last 7 days" chip="emerald" />
                    </div>

                    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
                        {/* My work */}
                        <section>
                            <div className="mb-3 flex items-center justify-between">
                                <h2 className="text-sm font-semibold text-slate-900">My work</h2>
                                <Link href="/dashboard/tasks" className="text-[13px] text-slate-500 hover:text-slate-900">View all</Link>
                            </div>
                            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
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
                                <h2 className="text-sm font-semibold text-slate-900">Projects</h2>
                                <Link href="/dashboard/projects" className="text-[13px] text-slate-500 hover:text-slate-900">All projects</Link>
                            </div>
                            <div className="space-y-2">
                                {projects.slice(0, 6).map(({ project, stats }) => (
                                    <Link
                                        key={project._id}
                                        href={`/dashboard/projects/${project._id}/board`}
                                        className="block rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-[0_12px_30px_-14px_rgba(79,70,229,0.3)]"
                                    >
                                        <div className="flex items-center gap-2">
                                            <span className={`h-2.5 w-2.5 rounded-[3px] ${projectColor(project._id)}`} />
                                            <span className="flex-1 truncate text-sm font-medium text-slate-900">{project.name}</span>
                                            <span className="text-xs tabular-nums text-slate-500">{stats.progress}%</span>
                                        </div>
                                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                            <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500" style={{ width: `${stats.progress}%` }} />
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
                            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-fuchsia-50/60 p-4">
                                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                                <p className="text-xs leading-relaxed text-indigo-900">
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
