"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Activity, Bot } from "lucide-react";
import { ActivityLog, describeActivity, getProjectActivity, isAiActivity, timeAgo } from "@/lib/activity";
import { Initials } from "@/components/tasks/TaskBits";

type Filter = "all" | "people" | "ai";

const dayLabel = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date(Date.now() - 864e5);
    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
};

export default function ActivityLogsPage() {
    const { id } = useParams();
    const projectId = String(id);
    const [logs, setLogs] = useState<ActivityLog[] | null>(null);
    const [filter, setFilter] = useState<Filter>("all");

    useEffect(() => {
        getProjectActivity(projectId, 200).then(setLogs).catch(() => setLogs([]));
    }, [projectId]);

    // Filtered entries grouped by calendar day, newest first
    const groups = useMemo(() => {
        const list = (logs ?? []).filter((l) => (filter === "all" ? true : filter === "ai" ? isAiActivity(l) : !isAiActivity(l)));
        const out: { day: string; items: ActivityLog[] }[] = [];
        for (const l of list) {
            const day = dayLabel(l.createdAt);
            if (out.at(-1)?.day !== day) out.push({ day, items: [] });
            out.at(-1)!.items.push(l);
        }
        return out;
    }, [logs, filter]);

    return (
        <div className="mx-auto max-w-3xl">
            <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900">Activity</h2>
                <div className="flex rounded-md border border-slate-200 bg-white p-0.5 text-[13px]" role="tablist" aria-label="Filter activity">
                    {(["all", "people", "ai"] as Filter[]).map((f) => (
                        <button
                            key={f}
                            role="tab"
                            aria-selected={filter === f}
                            onClick={() => setFilter(f)}
                            className={`rounded px-2.5 py-1 font-medium capitalize transition-colors ${filter === f ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:text-slate-900"}`}
                        >
                            {f === "ai" ? "AI" : f}
                        </button>
                    ))}
                </div>
            </div>

            {logs === null ? (
                <div className="space-y-3">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-10 animate-pulse rounded-md bg-slate-100" />)}</div>
            ) : groups.length === 0 ? (
                <div className="flex flex-col items-center rounded-lg border border-dashed border-slate-300 py-16 text-center">
                    <Activity className="h-6 w-6 text-slate-300" />
                    <p className="mt-3 text-sm font-medium text-slate-700">No activity yet</p>
                    <p className="mt-1 text-xs text-slate-400">Task changes, comments and AI actions will appear here.</p>
                </div>
            ) : (
                <div className="space-y-8">
                    {groups.map((g) => (
                        <section key={g.day}>
                            <h3 className="mb-2 text-xs font-medium text-slate-400" suppressHydrationWarning>{g.day}</h3>
                            <ol className="relative space-y-0.5 border-l border-slate-200 pl-5">
                                {g.items.map((log) => {
                                    const who = log.user?.fullName || log.user?.username || "Someone";
                                    return (
                                        <li key={log._id} className="relative flex items-start gap-3 py-2">
                                            <span className="absolute -left-[31px] top-2 rounded-full bg-white p-0.5">
                                                {isAiActivity(log) ? (
                                                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-50 ring-1 ring-indigo-100"><Bot className="h-3 w-3 text-indigo-600" /></span>
                                                ) : (
                                                    <Initials name={who} />
                                                )}
                                            </span>
                                            <p className="min-w-0 flex-1 text-[13px] leading-5 text-slate-600">
                                                <span className="font-medium text-slate-900">{who}</span> {describeActivity(log)}
                                            </p>
                                            <time className="shrink-0 text-xs text-slate-400" dateTime={log.createdAt} title={new Date(log.createdAt).toLocaleString()} suppressHydrationWarning>
                                                {timeAgo(log.createdAt)}
                                            </time>
                                        </li>
                                    );
                                })}
                            </ol>
                        </section>
                    ))}
                </div>
            )}
        </div>
    );
}
