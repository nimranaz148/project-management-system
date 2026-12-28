"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
    Inbox, Radar, Clock, AlertTriangle, UserPlus, Newspaper, Play, Pause, Power, Check, X, ThumbsUp, ThumbsDown, Bell, BellOff, Zap, Lock,
} from "lucide-react";
import { useProject } from "@/hooks/useProject";
import { usePolling } from "@/hooks/usePolling";
import { getSocket } from "@/services/socket.service";
import { getErrorMessage } from "@/lib/api";
import {
    listDuties, saveDuty, activateDuty, pauseDuty, runDutiesNow, listInbox, approveInboxItem, dismissInboxItem, rateInboxItem,
    Duty, DutyType, DutyLevel, InboxItem,
} from "@/services/ai.service";

const DUTY_INFO: Record<DutyType, { title: string; text: string; icon: React.ElementType }> = {
    stale_tasks: { title: "Stale task watch", text: "Work in progress or review that stopped moving", icon: Clock },
    deadline_risk: { title: "Deadline risk", text: "Overdue tasks, or tasks the AI estimate says won't make it", icon: AlertTriangle },
    unassigned_urgent: { title: "Unowned urgent work", text: "High or critical tasks with nobody assigned", icon: UserPlus },
    daily_brief: { title: "Daily brief", text: "One short summary each morning", icon: Newspaper },
};

const LEVELS: { value: DutyLevel; label: string }[] = [
    { value: "observe", label: "Observe: only report" },
    { value: "prepare", label: "Prepare: draft, ask me first" },
    { value: "execute", label: "Execute: post reminders myself" },
];

const STATUS_STYLE: Record<InboxItem["status"], string> = {
    open: "bg-amber-50 text-amber-700",
    executing: "bg-sky-50 text-sky-700",
    executed: "bg-emerald-50 text-emerald-700",
    dismissed: "bg-slate-100 text-slate-500",
    stale: "bg-red-50 text-red-700",
    info: "bg-violet-50 text-violet-700",
};

function DutyCard({ type, duty, isAdmin, meId, onSave, onActivate, onPause, onOff }: {
    type: DutyType;
    duty?: Duty;
    isAdmin: boolean;
    meId?: string;
    onSave: (level: DutyLevel, days: number) => void;
    onActivate: () => void;
    onPause: () => void;
    onOff: () => void;
}) {
    const info = DUTY_INFO[type];
    const [level, setLevel] = useState<DutyLevel>(duty?.level || "prepare");
    const [days, setDays] = useState<number>(type === "deadline_risk" ? duty?.config.riskDays ?? 2 : duty?.config.staleDays ?? 3);
    const isOwner = !!duty && !!meId && String(duty.owner?._id ?? duty.owner) === String(meId);
    const paused = !!duty?.pausedUntil && new Date(duty.pausedUntil) > new Date();
    const state = !duty ? "Not set up" : !duty.enabled ? "Waiting for your yes" : paused ? "Paused" : "On";

    return (
        <article className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                    <info.icon className="h-4 w-4 text-violet-600" />
                    <h4 className="font-bold text-slate-900">{info.title}</h4>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${state === "On" ? "bg-emerald-50 text-emerald-700" : state === "Paused" ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-700"}`}>
                    {state}
                </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">{info.text}</p>

            {isAdmin && (
                <div className="mt-3 space-y-2 text-xs">
                    {type !== "daily_brief" && (
                        <select
                            value={level}
                            onChange={(e) => setLevel(e.target.value as DutyLevel)}
                            aria-label="Initiative level"
                            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 font-semibold text-slate-700"
                        >
                            {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                        </select>
                    )}
                    {(type === "stale_tasks" || type === "deadline_risk") && (
                        <label className="flex items-center justify-between gap-2 font-semibold text-slate-600">
                            {type === "stale_tasks" ? "Stale after (days)" : "Warn this many days before due"}
                            <input
                                type="number"
                                min={type === "stale_tasks" ? 1 : 0}
                                max={30}
                                value={days}
                                onChange={(e) => setDays(Number(e.target.value))}
                                className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-right"
                            />
                        </label>
                    )}
                    <button
                        onClick={() => onSave(level, days)}
                        className="w-full rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 font-bold text-violet-700 hover:bg-violet-100"
                    >
                        {duty ? "Update & read back" : "Set up"}
                    </button>
                </div>
            )}

            {duty && (
                <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    <p className="mb-1 font-bold text-slate-700">The AI says (v{duty.version}):</p>
                    <p>“{duty.readBack}”</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                        {!duty.enabled && isOwner && (
                            <button
                                onClick={onActivate}
                                className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white hover:bg-emerald-700"
                            >
                                <Check className="h-3.5 w-3.5" /> Yes, start
                            </button>
                        )}
                        {!duty.enabled && !isOwner && <span className="text-slate-400">Waiting for {duty.owner?.fullName || duty.owner?.username} to confirm</span>}
                        {duty.enabled && (isOwner || isAdmin) && (
                            <>
                                {!paused && (
                                    <button onClick={onPause} className="flex items-center gap-1 font-bold text-slate-500 hover:text-slate-900">
                                        <Pause className="h-3.5 w-3.5" /> Pause 24h
                                    </button>
                                )}
                                <button onClick={onOff} className="flex items-center gap-1 font-bold text-slate-500 hover:text-red-600">
                                    <Power className="h-3.5 w-3.5" /> Switch off
                                </button>
                            </>
                        )}
                    </div>
                </div>
            )}
        </article>
    );
}

export default function AIInboxPage() {
    const { id } = useParams();
    const projectId = id as string;
    const { isAdmin, me } = useProject(projectId);
    const [duties, setDuties] = useState<Duty[]>([]);
    const [items, setItems] = useState<InboxItem[]>([]);
    const [precision, setPrecision] = useState<{ value: number | null; rated: number }>({ value: null, rated: 0 });
    const [filter, setFilter] = useState<"open" | "all">("open");
    const [loaded, setLoaded] = useState(false);
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const load = useCallback(
        () =>
            Promise.all([listDuties(projectId), listInbox(projectId, filter === "open" ? "open" : undefined)])
                .then(([d, i]) => {
                    setDuties(d.data.data.duties);
                    setItems(i.data.data.items);
                    setPrecision({ value: i.data.data.alertPrecision, rated: i.data.data.ratedAlerts });
                })
                .catch((err) => setError(getErrorMessage(err, "Failed to load the AI Inbox")))
                .finally(() => setLoaded(true)),
        [projectId, filter]
    );

    useEffect(() => {
        load();
        const socket = getSocket();
        const onChange = () => load();
        socket.on("ai_inbox_changed", onChange);
        return () => {
            socket.off("ai_inbox_changed", onChange);
        };
    }, [load]);
    usePolling(load, 15000);

    const act = (key: string, fn: () => Promise<unknown>) => {
        setBusy(key);
        setError("");
        setNotice("");
        fn()
            .then((res) => {
                const msg = (res as { data?: { message?: string } })?.data?.message;
                if (msg) setNotice(msg);
                return load();
            })
            .catch((err) => setError(getErrorMessage(err, "Action failed")))
            .finally(() => setBusy(""));
    };

    if (error && !loaded) {
        return <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-slate-600"><Lock className="h-5 w-5 text-slate-400" /> {error}</div>;
    }

    const openCount = items.filter((i) => i.status === "open").length;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="flex items-center gap-2 font-syne text-2xl font-extrabold text-slate-900">
                        <Inbox className="h-6 w-6 text-violet-600" /> AI Inbox
                    </h2>
                    <p className="mt-1 max-w-2xl text-sm text-slate-500">
                        The AI watches this project every 10 minutes and finds work nobody assigned. It only ever acts with your yes,
                        and only on exactly what you saw.
                    </p>
                </div>
                {isAdmin && (
                    <button
                        onClick={() => act("run", () => runDutiesNow(projectId))}
                        disabled={busy === "run"}
                        className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-50"
                    >
                        <Radar className={`h-4 w-4 ${busy === "run" ? "animate-spin" : ""}`} /> Check now
                    </button>
                )}
            </div>

            {(notice || error) && (
                <p className={`rounded-xl px-4 py-2 text-sm font-semibold ${error ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>{error || notice}</p>
            )}

            <section>
                <h3 className="mb-3 font-bold text-slate-900">Standing duties</h3>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    {(Object.keys(DUTY_INFO) as DutyType[]).map((type) => {
                        const duty = duties.find((d) => d.type === type);
                        return (
                            <DutyCard
                                key={`${type}-${duty?.version ?? 0}`}
                                type={type}
                                duty={duty}
                                isAdmin={isAdmin}
                                meId={me?._id}
                                onSave={(level, days) =>
                                    act(`save-${type}`, () =>
                                        saveDuty(projectId, {
                                            type,
                                            level,
                                            ...(type === "stale_tasks" ? { staleDays: days } : type === "deadline_risk" ? { riskDays: days } : {}),
                                        })
                                    )
                                }
                                onActivate={() => duty && act(`on-${type}`, () => activateDuty(projectId, duty._id))}
                                onPause={() => duty && act(`pause-${type}`, () => pauseDuty(projectId, duty._id, { hours: 24 }))}
                                onOff={() => duty && act(`off-${type}`, () => pauseDuty(projectId, duty._id, { off: true }))}
                            />
                        );
                    })}
                </div>
            </section>

            <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-bold text-slate-900">
                        Needs a decision {openCount > 0 && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{openCount}</span>}
                    </h3>
                    <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-slate-500" title="Of the alerts people rated, how many were worth the interruption">
                            Alert precision: {precision.value === null ? "not rated yet" : `${precision.value}% of ${precision.rated}`}
                        </span>
                        <div className="flex rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="Filter">
                            {(["open", "all"] as const).map((f) => (
                                <button
                                    key={f}
                                    onClick={() => setFilter(f)}
                                    aria-pressed={filter === f}
                                    className={`rounded-lg px-3 py-1 text-xs font-bold capitalize ${filter === f ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-100"}`}
                                >
                                    {f}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {loaded && items.length === 0 && (
                    <p className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">
                        {filter === "open" ? "Nothing needs you right now." : "Nothing yet. Set up a duty above and switch it on."}
                    </p>
                )}

                {items.map((item) => (
                    <article key={item._id} className={`rounded-2xl border bg-white p-4 shadow-sm ${item.severity === "urgent" && item.status === "open" ? "border-red-200" : "border-slate-200/80"}`}>
                        <div className="flex flex-wrap items-start gap-2">
                            {item.severity === "urgent" && <span className="flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700"><Zap className="h-3 w-3" /> Urgent</span>}
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLE[item.status]}`}>
                                {item.status === "info" ? "Brief" : item.autoExecuted ? "Done by AI" : item.status}
                            </span>
                            <span className="ml-auto flex items-center gap-1 text-[11px] text-slate-400">
                                {item.notifiedAt ? <Bell className="h-3 w-3" /> : <BellOff className="h-3 w-3" />}
                                {new Date(item.createdAt).toLocaleString()}
                            </span>
                        </div>
                        <h4 className="mt-2 font-bold text-slate-900">{item.title}</h4>
                        {item.summary && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{item.summary}</p>}
                        {item.action.kind !== "none" && (
                            <p className="mt-2 rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800">
                                Proposed: {item.action.preview}
                            </p>
                        )}
                        {item.receipt && <p className="mt-2 text-xs font-semibold text-emerald-700">✓ {item.receipt}</p>}
                        {item.status === "stale" && <p className="mt-2 text-xs font-semibold text-red-600">The task changed after this was prepared, so it was not applied.</p>}

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            {item.status === "open" && item.action.kind !== "none" && (
                                <button
                                    onClick={() => act(`ok-${item._id}`, () => approveInboxItem(projectId, item._id))}
                                    disabled={!!busy}
                                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                    <Play className="h-3.5 w-3.5" /> Approve
                                </button>
                            )}
                            {["open", "stale", "info"].includes(item.status) && (
                                <button
                                    onClick={() => act(`no-${item._id}`, () => dismissInboxItem(projectId, item._id))}
                                    disabled={!!busy}
                                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                                >
                                    <X className="h-3.5 w-3.5" /> Dismiss
                                </button>
                            )}
                            {item.notifiedAt && (
                                <span className="ml-auto flex items-center gap-1 text-xs text-slate-400">
                                    Worth the ping?
                                    <button
                                        onClick={() => act(`up-${item._id}`, () => rateInboxItem(projectId, item._id, item.feedback === "useful" ? null : "useful"))}
                                        aria-label="Useful"
                                        aria-pressed={item.feedback === "useful"}
                                        className={`rounded-md p-1 ${item.feedback === "useful" ? "bg-emerald-100 text-emerald-700" : "hover:bg-slate-100"}`}
                                    >
                                        <ThumbsUp className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                        onClick={() => act(`down-${item._id}`, () => rateInboxItem(projectId, item._id, item.feedback === "noise" ? null : "noise"))}
                                        aria-label="Noise"
                                        aria-pressed={item.feedback === "noise"}
                                        className={`rounded-md p-1 ${item.feedback === "noise" ? "bg-red-100 text-red-700" : "hover:bg-slate-100"}`}
                                    >
                                        <ThumbsDown className="h-3.5 w-3.5" />
                                    </button>
                                </span>
                            )}
                        </div>
                    </article>
                ))}
            </section>
        </div>
    );
}
