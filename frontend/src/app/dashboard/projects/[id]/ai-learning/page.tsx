"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
    Brain, Play, CheckCircle2, XCircle, Clock, ShieldCheck, FlaskConical, UserCheck, History, Plus, Trash2, Pencil, RotateCcw, MessageSquare, Lock,
} from "lucide-react";
import { useProject } from "@/hooks/useProject";
import { getErrorMessage } from "@/lib/api";
import {
    getLearningOverview, runLearningNow, rerunGate, approveCandidate, rejectCandidate, editMemory, rollbackMemory,
    LearningOverview, LessonCandidate,
} from "@/services/ai.service";

const STATUS_LABEL: Record<LessonCandidate["status"], { text: string; className: string }> = {
    collecting: { text: "Collecting evidence", className: "bg-slate-100 text-slate-600" },
    failed_gate: { text: "Failed the gate", className: "bg-red-50 text-red-700" },
    awaiting_approval: { text: "Awaiting approval", className: "bg-amber-50 text-amber-700" },
    published: { text: "Published", className: "bg-emerald-50 text-emerald-700" },
    rejected: { text: "Rejected", className: "bg-slate-100 text-slate-500" },
};

function Check({ label, check, icon: Icon }: { label: string; check?: { ok: boolean; detail: string } | null; icon: React.ElementType }) {
    const state = !check ? "pending" : check.ok ? "ok" : "fail";
    return (
        <div className="flex items-start gap-2 text-xs">
            <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${state === "ok" ? "text-emerald-600" : state === "fail" ? "text-red-600" : "text-slate-300"}`} />
            <div>
                <span className="font-bold text-slate-700">{label}: </span>
                <span className="text-slate-500">{check?.detail ?? "not run yet"}</span>
            </div>
        </div>
    );
}

export default function AILearningPage() {
    const { id } = useParams();
    const projectId = id as string;
    const { isAdmin } = useProject(projectId);
    const [data, setData] = useState<LearningOverview | null>(null);
    const [nonce, setNonce] = useState(0);
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [newLesson, setNewLesson] = useState("");
    const [editing, setEditing] = useState<{ index: number; text: string } | null>(null);

    useEffect(() => {
        getLearningOverview(projectId)
            .then((res) => setData(res.data.data))
            .catch((err) => setError(getErrorMessage(err, "Failed to load AI learning")));
    }, [projectId, nonce]);

    const act = (key: string, fn: () => Promise<{ data?: { message?: string } }>) => {
        setBusy(key);
        setError("");
        setNotice("");
        fn()
            .then((res) => {
                if (res?.data?.message) setNotice(res.data.message);
                setNonce((n) => n + 1);
            })
            .catch((err) => setError(getErrorMessage(err, "Action failed")))
            .finally(() => setBusy(""));
    };

    if (error && !data) {
        return <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-slate-600"><Lock className="h-5 w-5 text-slate-400" /> {error}</div>;
    }
    if (!data) {
        return <div className="flex min-h-[40vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-900 border-t-transparent" /></div>;
    }

    const awaiting = data.candidates.filter((c) => c.status === "awaiting_approval");
    const others = data.candidates.filter((c) => c.status !== "awaiting_approval");
    const feedbackTotal = (data.signals.accepted || 0) + (data.signals.edited || 0) + (data.signals.rejected || 0);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="flex items-center gap-2 font-syne text-2xl font-extrabold text-slate-900">
                        <Brain className="h-6 w-6 text-violet-600" /> AI Learning
                    </h2>
                    <p className="mt-1 max-w-2xl text-sm text-slate-500">
                        The AI Teammate improves from your feedback, but never on its own word: every lesson needs repeated evidence,
                        passes a safety check and a regression test, and is published only when an admin approves it.
                    </p>
                </div>
                {isAdmin && (
                    <button
                        onClick={() => act("dream", () => runLearningNow(projectId))}
                        disabled={busy === "dream" || !data.pendingSignals || !data.aiEnabled}
                        title={!data.aiEnabled ? "AI is not configured on the server" : !data.pendingSignals ? "No new feedback to learn from" : ""}
                        className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-50"
                    >
                        <Play className={`h-4 w-4 ${busy === "dream" ? "animate-pulse" : ""}`} />
                        {busy === "dream" ? "Learning…" : `Run learning now (${data.pendingSignals} new)`}
                    </button>
                )}
            </div>

            {(notice || error) && (
                <p className={`rounded-xl px-4 py-2 text-sm font-semibold ${error ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>{error || notice}</p>
            )}

            {/* The loop, step by step */}
            <ol className="grid gap-3 sm:grid-cols-5">
                {[
                    { icon: MessageSquare, title: "Feedback", text: `${feedbackTotal} plans reviewed by people` },
                    { icon: Brain, title: "Dream", text: "Every 10 min, finds patterns in new feedback" },
                    { icon: ShieldCheck, title: "Gate", text: `Evidence from ${data.rules.minEvidenceTasks}+ tasks, policy, regression` },
                    { icon: UserCheck, title: "Approve", text: "An admin decides; the AI never approves itself" },
                    { icon: History, title: `Memory v${data.memory.version}`, text: "Versioned, with one-click rollback" },
                ].map((s, i) => (
                    <li key={s.title} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-700">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-100 text-[10px]">{i + 1}</span>
                            <s.icon className="h-3.5 w-3.5" /> {s.title}
                        </div>
                        <p className="text-xs text-slate-500">{s.text}</p>
                    </li>
                ))}
            </ol>

            {/* Candidates awaiting a human decision */}
            <section className="space-y-3">
                <h3 className="font-bold text-slate-900">Waiting for approval ({awaiting.length})</h3>
                {awaiting.length === 0 && (
                    <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
                        Nothing to approve. Apply, edit or reject AI Teammate plans on tasks to give it feedback.
                    </p>
                )}
                {awaiting.map((c) => (
                    <article key={c._id} className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
                        <p className="text-base font-bold text-slate-900">“{c.text}”</p>
                        <div className="mt-2 grid gap-1 text-xs text-slate-500 sm:grid-cols-2">
                            {c.observation && <p><span className="font-bold text-slate-700">Seen: </span>{c.observation}</p>}
                            {c.cause && <p><span className="font-bold text-slate-700">Likely why (a guess): </span>{c.cause}</p>}
                        </div>
                        <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-3">
                            <Check label="Evidence" check={c.gate.evidence} icon={CheckCircle2} />
                            <Check label="Policy" check={c.gate.policy} icon={ShieldCheck} />
                            <Check label="Regression" check={c.gate.regression} icon={FlaskConical} />
                        </div>
                        {isAdmin && (
                            <div className="mt-3 flex gap-2">
                                <button
                                    onClick={() => act(`approve-${c._id}`, () => approveCandidate(projectId, c._id))}
                                    disabled={!!busy}
                                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; publish
                                </button>
                                <button
                                    onClick={() => act(`reject-${c._id}`, () => rejectCandidate(projectId, c._id))}
                                    disabled={!!busy}
                                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                                >
                                    <XCircle className="h-3.5 w-3.5" /> Reject
                                </button>
                            </div>
                        )}
                    </article>
                ))}
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
                {/* Current memory */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                    <h3 className="font-bold text-slate-900">What the AI follows now · memory v{data.memory.version}</h3>
                    <p className="mb-3 text-xs text-slate-400">Every AI Teammate plan reads exactly this list. Edits publish a new version.</p>
                    {data.memory.lessons.length === 0 && <p className="py-4 text-center text-sm text-slate-400">No lessons yet.</p>}
                    <ul className="space-y-2">
                        {data.memory.lessons.map((l, i) => (
                            <li key={`${i}-${l.text}`} className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                                {editing?.index === i ? (
                                    <form
                                        className="flex flex-1 gap-2"
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            act("edit", () => editMemory(projectId, { action: "update", index: i, text: editing.text }));
                                            setEditing(null);
                                        }}
                                    >
                                        <input
                                            value={editing.text}
                                            onChange={(e) => setEditing({ index: i, text: e.target.value })}
                                            maxLength={300}
                                            aria-label="Edit lesson"
                                            className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-sm"
                                        />
                                        <button className="text-xs font-bold text-violet-700">Save</button>
                                    </form>
                                ) : (
                                    <>
                                        <span className="flex-1 text-slate-700">{l.text}</span>
                                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${l.source === "manual" ? "bg-sky-50 text-sky-700" : "bg-violet-50 text-violet-700"}`}>
                                            {l.source}
                                        </span>
                                        {isAdmin && (
                                            <>
                                                <button onClick={() => setEditing({ index: i, text: l.text })} aria-label="Edit lesson" className="text-slate-400 hover:text-slate-700">
                                                    <Pencil className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    onClick={() => act("remove", () => editMemory(projectId, { action: "remove", index: i }))}
                                                    aria-label="Remove lesson"
                                                    className="text-slate-400 hover:text-red-600"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </>
                                        )}
                                    </>
                                )}
                            </li>
                        ))}
                    </ul>
                    {isAdmin && (
                        <form
                            className="mt-3 flex gap-2"
                            onSubmit={(e) => {
                                e.preventDefault();
                                if (newLesson.trim().length < 3) return;
                                act("add", () => editMemory(projectId, { action: "add", text: newLesson }));
                                setNewLesson("");
                            }}
                        >
                            <input
                                value={newLesson}
                                onChange={(e) => setNewLesson(e.target.value)}
                                placeholder="Add a rule yourself, e.g. “Keep plans under 5 steps”"
                                maxLength={300}
                                className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                            />
                            <button className="flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white">
                                <Plus className="h-3.5 w-3.5" /> Add
                            </button>
                        </form>
                    )}
                </section>

                {/* Version history */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                    <h3 className="font-bold text-slate-900">Version history</h3>
                    <p className="mb-3 text-xs text-slate-400">Rollback publishes a copy of an older version; history is never rewritten.</p>
                    {data.versions.length === 0 && <p className="py-4 text-center text-sm text-slate-400">No versions yet.</p>}
                    <ul className="max-h-80 space-y-2 overflow-auto">
                        {data.versions.map((v) => (
                            <li key={v._id} className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-2 text-sm">
                                <span className="w-10 font-extrabold tabular-nums text-slate-900">v{v.version}</span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-slate-700">{v.note || "Published"}</p>
                                    <p className="text-[11px] text-slate-400">
                                        {v.lessons.length} lessons · {new Date(v.createdAt).toLocaleString()} · {v.createdBy?.fullName || v.createdBy?.username}
                                    </p>
                                </div>
                                {v.isCurrent ? (
                                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">Current</span>
                                ) : (
                                    isAdmin && (
                                        <button
                                            onClick={() => act(`rb-${v.version}`, () => rollbackMemory(projectId, v.version))}
                                            disabled={!!busy}
                                            className="flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900 disabled:opacity-50"
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" /> Restore
                                        </button>
                                    )
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            </div>

            {/* Everything else the dream proposed */}
            {others.length > 0 && (
                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                    <h3 className="mb-3 font-bold text-slate-900">All candidate lessons</h3>
                    <ul className="divide-y divide-slate-100">
                        {others.map((c) => (
                            <li key={c._id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_LABEL[c.status].className}`}>
                                    {STATUS_LABEL[c.status].text}
                                </span>
                                <span className="min-w-0 flex-1 text-slate-700">{c.text}</span>
                                <span className="flex items-center gap-1 text-xs text-slate-400">
                                    <Clock className="h-3 w-3" /> {c.evidenceTasks}/{data.rules.minEvidenceTasks} tasks
                                </span>
                                {c.status === "failed_gate" && (
                                    <span className="w-full text-xs text-red-600">
                                        {[c.gate.policy, c.gate.regression].find((g) => g && !g.ok)?.detail}
                                    </span>
                                )}
                                {isAdmin && c.status === "failed_gate" && (
                                    <button onClick={() => act(`gate-${c._id}`, () => rerunGate(projectId, c._id))} className="text-xs font-bold text-violet-700 hover:underline">
                                        Re-run gate
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}
