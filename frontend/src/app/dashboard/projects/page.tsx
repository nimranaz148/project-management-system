"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Archive, FolderPlus, RotateCcw, Search } from "lucide-react";
import { listArchivedProjects, listProjects, restoreProject } from "@/services/project.service";
import { getErrorMessage } from "@/lib/api";
import { projectColor } from "@/lib/projectColor";

interface Row {
    project: { _id: string; name: string; key?: string; description?: string; updatedAt?: string; metadata?: { totalMembers?: number; lastActivity?: string } };
    role: string;
    stats: { totalTasks: number; completedTasks: number; overdueTasks: number; progress: number };
}
interface ArchivedProject {
    _id: string;
    name: string;
    key?: string;
    archivedAt?: string;
}

const ROLE_LABEL: Record<string, string> = { admin: "Admin", project_admin: "Project admin", member: "Member" };

function health(stats: Row["stats"]) {
    if (!stats.totalTasks) return { label: "No tasks", dot: "bg-slate-300", text: "text-slate-500" };
    if (stats.overdueTasks >= 3 || stats.overdueTasks / stats.totalTasks > 0.2) return { label: "Off track", dot: "bg-red-500", text: "text-red-600" };
    if (stats.overdueTasks > 0) return { label: "At risk", dot: "bg-amber-500", text: "text-amber-600" };
    return { label: "On track", dot: "bg-emerald-500", text: "text-emerald-600" };
}

export default function ProjectsPage() {
    const [rows, setRows] = useState<Row[] | null>(null);
    const [archived, setArchived] = useState<ArchivedProject[] | null>(null);
    const [tab, setTab] = useState<"active" | "archived">("active");
    const [query, setQuery] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        listProjects()
            .then((res) => setRows(Array.isArray(res.data?.data) ? res.data.data : []))
            .catch((e) => {
                setRows([]);
                setError(getErrorMessage(e, "Could not load projects"));
            });
    }, []);

    useEffect(() => {
        if (tab !== "archived" || archived) return;
        listArchivedProjects()
            .then((res) => {
                const data = res.data?.data;
                setArchived(Array.isArray(data) ? data.map((d: { project?: ArchivedProject } & ArchivedProject) => d.project ?? d) : []);
            })
            .catch(() => setArchived([]));
    }, [tab, archived]);

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (rows ?? []).filter((r) => !q || r.project.name.toLowerCase().includes(q) || r.project.key?.toLowerCase().includes(q));
    }, [rows, query]);

    const onRestore = async (id: string) => {
        try {
            await restoreProject(id);
            setArchived((prev) => prev?.filter((p) => p._id !== id) ?? null);
            const res = await listProjects();
            setRows(Array.isArray(res.data?.data) ? res.data.data : []);
        } catch (e) {
            setError(getErrorMessage(e, "Could not restore the project"));
        }
    };

    return (
        <div className="mx-auto max-w-6xl">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight text-slate-900">Projects</h1>
                    <p className="mt-0.5 text-[13px] text-slate-500">Every project you are a member of.</p>
                </div>
            </div>

            <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className="flex rounded-md border border-slate-200 bg-white p-0.5 text-[13px]" role="tablist">
                    {(["active", "archived"] as const).map((t) => (
                        <button
                            key={t}
                            role="tab"
                            aria-selected={tab === t}
                            onClick={() => setTab(t)}
                            className={`rounded px-2.5 py-1 font-medium capitalize ${tab === t ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:text-slate-900"}`}
                        >
                            {t} {t === "active" && rows ? <span className="ml-0.5 text-slate-400">{rows.length}</span> : null}
                        </button>
                    ))}
                </div>
                {tab === "active" && (
                    <label className="relative ml-auto">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Filter projects…"
                            aria-label="Filter projects"
                            className="h-8 w-56 rounded-md border border-slate-200 bg-white pl-8 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                        />
                    </label>
                )}
            </div>

            {error && (
                <div role="alert" className="mb-3 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
                    <AlertTriangle className="h-4 w-4" /> {error}
                </div>
            )}

            {tab === "active" ? (
                rows === null ? (
                    <div className="space-y-px overflow-hidden rounded-lg border border-slate-200">
                        {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse bg-slate-50" />)}
                    </div>
                ) : rows.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-16 text-center">
                        <FolderPlus className="mx-auto h-6 w-6 text-indigo-600" />
                        <h2 className="mt-4 text-base font-semibold text-slate-900">No projects yet</h2>
                        <p className="mt-1 text-sm text-slate-500">Create one to get a board, reports and an AI teammate.</p>
                        <Link href="/dashboard/projects/new" className="mt-5 inline-flex h-9 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800">
                            New project
                        </Link>
                    </div>
                ) : (
                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                        <table className="w-full min-w-[720px] text-left text-[13px]">
                            <thead>
                                <tr className="border-b border-slate-200 text-xs text-slate-500">
                                    <th className="px-4 py-2.5 font-medium">Name</th>
                                    <th className="px-4 py-2.5 font-medium">Health</th>
                                    <th className="w-56 px-4 py-2.5 font-medium">Progress</th>
                                    <th className="px-4 py-2.5 text-right font-medium">Tasks</th>
                                    <th className="px-4 py-2.5 text-right font-medium">Members</th>
                                    <th className="px-4 py-2.5 font-medium">Your role</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {visible.map(({ project, stats, role }) => {
                                    const h = health(stats);
                                    return (
                                        <tr key={project._id} className="group relative hover:bg-slate-50">
                                            <td className="px-4 py-3">
                                                <Link href={`/dashboard/projects/${project._id}`} className="flex items-center gap-2.5 after:absolute after:inset-0">
                                                    <span className={`h-2.5 w-2.5 shrink-0 rounded-[3px] ${projectColor(project._id)}`} />
                                                    <span className="min-w-0">
                                                        <span className="block truncate font-medium text-slate-900">{project.name}</span>
                                                        {project.description && <span className="block max-w-xs truncate text-xs text-slate-400">{project.description}</span>}
                                                    </span>
                                                </Link>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${h.text}`}>
                                                    <span className={`h-1.5 w-1.5 rounded-full ${h.dot}`} /> {h.label}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                                                        <div className="h-full rounded-full bg-indigo-500" style={{ width: `${stats.progress}%` }} />
                                                    </div>
                                                    <span className="w-9 text-right text-xs tabular-nums text-slate-500">{stats.progress}%</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                                                {stats.completedTasks}/{stats.totalTasks}
                                                {stats.overdueTasks > 0 && <span className="ml-1.5 text-xs text-red-600">· {stats.overdueTasks} late</span>}
                                            </td>
                                            <td className="px-4 py-3 text-right tabular-nums text-slate-600">{project.metadata?.totalMembers ?? 1}</td>
                                            <td className="px-4 py-3 text-slate-500">{ROLE_LABEL[role] || role}</td>
                                        </tr>
                                    );
                                })}
                                {visible.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-10 text-center text-slate-400">No projects match “{query}”.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )
            ) : archived === null ? (
                <div className="h-28 animate-pulse rounded-lg bg-slate-50" />
            ) : archived.length === 0 ? (
                <div className="flex flex-col items-center rounded-lg border border-dashed border-slate-300 py-14 text-center">
                    <Archive className="h-5 w-5 text-slate-300" />
                    <p className="mt-3 text-sm text-slate-500">No archived projects.</p>
                </div>
            ) : (
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                    {archived.map((p) => (
                        <li key={p._id} className="flex items-center gap-3 px-4 py-3 text-[13px]">
                            <span className={`h-2.5 w-2.5 rounded-[3px] opacity-50 ${projectColor(p._id)}`} />
                            <span className="flex-1 font-medium text-slate-700">{p.name}</span>
                            {p.archivedAt && <span className="text-xs text-slate-400">Archived {new Date(p.archivedAt).toLocaleDateString()}</span>}
                            <button onClick={() => onRestore(p._id)} className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                                <RotateCcw className="h-3 w-3" /> Restore
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
