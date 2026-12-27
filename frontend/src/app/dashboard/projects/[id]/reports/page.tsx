"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AlertTriangle, CalendarClock, CheckCircle2, Timer, UserX, Table2, BarChart3, Lock } from "lucide-react";
import { getProjectReport, TASK_STATUSES, TASK_PRIORITIES } from "@/services/task.service";
import { getErrorMessage } from "@/lib/api";
import { LineChart, BarChart, HBarList } from "@/components/reports/Charts";

interface Report {
    summary: {
        total: number;
        completed: number;
        completionRate: number;
        overdue: number;
        dueThisWeek: number;
        unassigned: number;
        cycleTimeHours: number | null;
        leadTimeHours: number | null;
    };
    byStatus: Record<string, number>;
    byPriority: Record<string, number>;
    flow: { date: string; created: number; completed: number; open: number }[];
    velocity: { weekStart: string; completed: number }[];
    workload: {
        user: { _id: string; username: string; fullName?: string };
        role: string;
        open: number;
        inProgress: number;
        done: number;
        overdue: number;
        estimatedHours: number;
        actualHours: number;
    }[];
}

const formatHours = (h: number | null) => (h === null ? "—" : h < 24 ? `${h}h` : `${(h / 24).toFixed(1)}d`);

function StatTile({ label, value, hint, icon: Icon, tone = "default" }: { label: string; value: string | number; hint?: string; icon: React.ElementType; tone?: "default" | "critical" | "warning" }) {
    const toneClass = tone === "critical" ? "text-red-600" : tone === "warning" ? "text-amber-600" : "text-slate-900";
    return (
        <div className="rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Icon className={`h-4 w-4 ${tone === "default" ? "text-slate-400" : toneClass}`} /> {label}
            </div>
            <div className={`text-3xl font-extrabold tabular-nums ${toneClass}`}>{value}</div>
            {hint && <p className="mt-1 text-xs font-medium text-slate-400">{hint}</p>}
        </div>
    );
}

function Panel({ title, subtitle, children, table }: { title: string; subtitle?: string; children: React.ReactNode; table?: React.ReactNode }) {
    const [showTable, setShowTable] = useState(false);
    return (
        <section className="rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                    <h3 className="font-bold text-slate-900">{title}</h3>
                    {subtitle && <p className="text-xs font-medium text-slate-400">{subtitle}</p>}
                </div>
                {table && (
                    <button
                        onClick={() => setShowTable((s) => !s)}
                        className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-100"
                        aria-pressed={showTable}
                    >
                        {showTable ? <BarChart3 className="h-3.5 w-3.5" /> : <Table2 className="h-3.5 w-3.5" />}
                        {showTable ? "Chart" : "Table"}
                    </button>
                )}
            </div>
            {showTable ? table : children}
        </section>
    );
}

function DataTable({ headers, rows }: { headers: string[]; rows: (string | number)[][] }) {
    return (
        <div className="max-h-64 overflow-auto">
            <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white">
                    <tr>{headers.map((h) => <th key={h} className="border-b border-slate-100 px-2 py-2 text-left text-[11px] font-bold uppercase text-slate-500">{h}</th>)}</tr>
                </thead>
                <tbody>
                    {rows.map((r, i) => (
                        <tr key={i} className="border-b border-slate-50">
                            {r.map((c, j) => <td key={j} className={`px-2 py-1.5 ${j ? "text-right tabular-nums font-semibold" : "text-slate-600"}`}>{c}</td>)}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default function ReportsPage() {
    const { id } = useParams();
    const projectId = id as string;
    const [days, setDays] = useState(30);
    const [report, setReport] = useState<Report | null>(null);
    const [error, setError] = useState("");
    const [loadedDays, setLoadedDays] = useState<number | null>(null);

    useEffect(() => {
        getProjectReport(projectId, days)
            .then((res) => {
                setReport(res.data.data);
                setError("");
            })
            .catch((err) => setError(getErrorMessage(err, "Failed to load report")))
            .finally(() => setLoadedDays(days));
    }, [projectId, days]);

    if (error) {
        return (
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-slate-600">
                <Lock className="h-5 w-5 text-slate-400" /> {error}
            </div>
        );
    }

    const loading = loadedDays !== days;
    if (loading && !report) {
        return <div className="flex min-h-[40vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-900 border-t-transparent" /></div>;
    }
    if (!report) return null;

    const { summary } = report;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-syne text-2xl font-extrabold text-slate-900">Project insights</h2>
                {/* Single time-range control above all charts */}
                <div className="flex rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="Time range">
                    {[14, 30, 90].map((d) => (
                        <button
                            key={d}
                            onClick={() => setDays(d)}
                            aria-pressed={days === d}
                            className={`rounded-lg px-3 py-1.5 text-sm font-bold ${days === d ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-100"}`}
                        >
                            {d}d
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                <StatTile label="Completion" value={`${summary.completionRate}%`} hint={`${summary.completed} of ${summary.total} tasks`} icon={CheckCircle2} />
                <StatTile label="Overdue" value={summary.overdue} hint="open past due date" icon={AlertTriangle} tone={summary.overdue ? "critical" : "default"} />
                <StatTile label="Due this week" value={summary.dueThisWeek} hint="next 7 days" icon={CalendarClock} tone={summary.dueThisWeek ? "warning" : "default"} />
                <StatTile label="Cycle time" value={formatHours(summary.cycleTimeHours)} hint={`lead time ${formatHours(summary.leadTimeHours)}`} icon={Timer} />
                <StatTile label="Unassigned" value={summary.unassigned} hint="open tasks without owner" icon={UserX} />
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
                <Panel
                    title="Open tasks (burndown)"
                    subtitle={`Tasks still open at the end of each day, last ${days} days`}
                    table={<DataTable headers={["Date", "Open", "Created", "Completed"]} rows={report.flow.map((f) => [f.date, f.open, f.created, f.completed])} />}
                >
                    <LineChart data={report.flow.map((f) => ({ label: f.date, value: f.open }))} valueLabel="open tasks" />
                </Panel>
                <Panel
                    title="Velocity"
                    subtitle="Tasks completed per week, last 8 weeks"
                    table={<DataTable headers={["Week of", "Completed"]} rows={report.velocity.map((v) => [v.weekStart, v.completed])} />}
                >
                    <BarChart data={report.velocity.map((v) => ({ label: v.weekStart, value: v.completed }))} valueLabel="completed" />
                </Panel>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <Panel title="By status">
                    <HBarList items={TASK_STATUSES.map((s) => ({ label: s.title, value: report.byStatus[s.id] || 0 }))} />
                </Panel>
                <Panel title="By priority">
                    <HBarList items={TASK_PRIORITIES.map((p) => ({ label: p.label, value: report.byPriority[p.id] || 0 }))} />
                </Panel>
            </div>

            <section className="overflow-hidden rounded-[20px] border border-slate-200/80 bg-white shadow-sm">
                <div className="border-b border-slate-100 p-5">
                    <h3 className="font-bold text-slate-900">Team workload</h3>
                    <p className="text-xs font-medium text-slate-400">Open work per member - spot who is overloaded</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-sm">
                        <thead className="bg-slate-50/80">
                            <tr>
                                {["Member", "Open", "In progress", "Done", "Overdue", "Est. / logged h"].map((h, i) => (
                                    <th key={h} className={`px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 ${i ? "text-right" : "text-left"}`}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {report.workload.map((w) => {
                                const maxOpen = Math.max(1, ...report.workload.map((x) => x.open));
                                return (
                                    <tr key={w.user._id} className="border-t border-slate-50">
                                        <td className="px-5 py-3">
                                            <div className="font-semibold text-slate-900">{w.user.fullName || w.user.username}</div>
                                            <div className="text-xs text-slate-400">{w.role}</div>
                                        </td>
                                        <td className="px-5 py-3">
                                            <div className="flex items-center justify-end gap-2">
                                                <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                                                    <div className="h-full rounded-full" style={{ width: `${(w.open / maxOpen) * 100}%`, background: "#257de0" }} />
                                                </div>
                                                <span className="w-6 text-right font-bold tabular-nums text-slate-900">{w.open}</span>
                                            </div>
                                        </td>
                                        <td className="px-5 py-3 text-right font-semibold tabular-nums">{w.inProgress}</td>
                                        <td className="px-5 py-3 text-right font-semibold tabular-nums">{w.done}</td>
                                        <td className={`px-5 py-3 text-right font-bold tabular-nums ${w.overdue ? "text-red-600" : "text-slate-400"}`}>
                                            {w.overdue ? <span className="inline-flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5" />{w.overdue}</span> : 0}
                                        </td>
                                        <td className="px-5 py-3 text-right font-semibold tabular-nums text-slate-500">{w.estimatedHours} / {w.actualHours}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}
