"use client";

import { useEffect, useState } from "react";
import { Bot, Check, Plus, Sparkles, Trash2, X, Lightbulb } from "lucide-react";
import Link from "next/link";
import {
    proposeBreakdown,
    listProposals,
    applyProposal,
    rejectProposal,
    Proposal,
    Plan,
    Feedback,
} from "@/services/ai.service";
import { getErrorMessage } from "@/lib/api";

/**
 * AI Teammate inside a task: it proposes a breakdown, the person edits and applies (or rejects
 * with a reason). Nothing changes until "Apply". What the person changed is saved as feedback;
 * the learning loop turns repeated feedback into lessons that an admin approves (AI Learning tab).
 */
export function AITeammatePanel({ projectId, taskId, onApplied }: { projectId: string; taskId: string; onApplied: () => void }) {
    const [proposal, setProposal] = useState<Proposal | null>(null);
    const [draft, setDraft] = useState<Plan | null>(null);
    const [busy, setBusy] = useState<"" | "propose" | "apply" | "reject">("");
    const [rejecting, setRejecting] = useState(false);
    const [reason, setReason] = useState("");
    const [learned, setLearned] = useState<Feedback | null>(null);
    const [error, setError] = useState("");

    // Resume a pending proposal if one exists for this task
    useEffect(() => {
        listProposals(projectId, { taskId, status: "pending" })
            .then((res) => {
                const pending = res.data.data[0];
                if (pending) {
                    setProposal(pending);
                    setDraft({ ...pending.suggestion });
                }
            })
            .catch(() => {});
    }, [projectId, taskId]);

    const reset = () => {
        setProposal(null);
        setDraft(null);
        setRejecting(false);
        setReason("");
    };

    const propose = () => {
        setBusy("propose");
        setError("");
        setLearned(null);
        proposeBreakdown(projectId, taskId)
            .then((res) => {
                setProposal(res.data.data);
                setDraft({ ...res.data.data.suggestion });
            })
            .catch((err) => setError(getErrorMessage(err, "AI Teammate is unavailable")))
            .finally(() => setBusy(""));
    };

    const apply = () => {
        if (!proposal || !draft) return;
        setBusy("apply");
        setError("");
        applyProposal(projectId, taskId, proposal._id, {
            subtasks: draft.subtasks.map((s) => s.trim()).filter(Boolean),
            acceptanceCriteria: draft.acceptanceCriteria.map((s) => s.trim()).filter(Boolean),
            comment: draft.comment,
        })
            .then((res) => {
                setLearned(res.data.data.feedback);
                reset();
                onApplied();
            })
            .catch((err) => setError(getErrorMessage(err, "Could not apply the plan")))
            .finally(() => setBusy(""));
    };

    const reject = () => {
        if (!proposal) return;
        setBusy("reject");
        setError("");
        rejectProposal(projectId, taskId, proposal._id, reason)
            .then((res) => {
                setLearned(res.data.data.feedback);
                reset();
            })
            .catch((err) => setError(getErrorMessage(err, "Could not reject")))
            .finally(() => setBusy(""));
    };

    const editList = (field: "subtasks" | "acceptanceCriteria", index: number, value: string | null) =>
        setDraft((d) => {
            if (!d) return d;
            const list = [...d[field]];
            if (value === null) list.splice(index, 1);
            else list[index] = value;
            return { ...d, [field]: list };
        });

    const addItem = (field: "subtasks" | "acceptanceCriteria") =>
        setDraft((d) => (d ? { ...d, [field]: [...d[field], ""] } : d));

    return (
        <section className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/70 to-white p-4">
            <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-violet-700">
                    <Bot className="h-4 w-4" /> AI Teammate
                </h3>
                {!draft && (
                    <button
                        onClick={propose}
                        disabled={busy === "propose"}
                        className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-60"
                    >
                        <Sparkles className={`h-3.5 w-3.5 ${busy === "propose" ? "animate-pulse" : ""}`} />
                        {busy === "propose" ? "Thinking…" : "Break this down"}
                    </button>
                )}
            </div>

            {!draft && !learned && (
                <p className="mt-2 text-xs text-slate-500">
                    Suggests subtasks and acceptance criteria. Nothing changes until you apply; your edits help it learn.
                </p>
            )}

            {learned && (
                <div className="mt-3 rounded-xl bg-white p-3 text-xs text-slate-600 ring-1 ring-violet-100">
                    <p className="mb-1 flex items-center gap-1.5 font-bold text-violet-700">
                        <Lightbulb className="h-3.5 w-3.5" />
                        {learned.kind === "accepted" ? "Applied as suggested" : "Feedback saved"}
                    </p>
                    {learned.kind === "accepted" ? (
                        <p>Thanks! Plans you accept unchanged tell the AI it is on track.</p>
                    ) : (
                        <p>
                            The AI will look for patterns in feedback like this. A lesson reaches its memory only after it repeats,
                            passes the safety and regression checks, and an admin approves it in{" "}
                            <Link href={`/dashboard/projects/${projectId}/ai-learning`} className="font-bold text-violet-700 hover:underline">
                                AI Learning
                            </Link>
                            .
                        </p>
                    )}
                </div>
            )}

            {draft && (
                <div className="mt-3 space-y-4">
                    {!!proposal?.lessonsUsed && (
                        <p className="text-[11px] font-semibold text-violet-600">
                            Followed {proposal.lessonsUsed} approved lesson{proposal.lessonsUsed > 1 ? "s" : ""} (memory v{proposal.memoryVersion})
                        </p>
                    )}

                    {(["subtasks", "acceptanceCriteria"] as const).map((field) => (
                        <div key={field}>
                            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                {field === "subtasks" ? "Subtasks" : "Acceptance criteria"}
                            </p>
                            <ul className="space-y-1.5">
                                {draft[field].map((item, i) => (
                                    <li key={i} className="flex items-center gap-2">
                                        <input
                                            value={item}
                                            onChange={(e) => editList(field, i, e.target.value)}
                                            maxLength={field === "subtasks" ? 100 : 300}
                                            aria-label={`${field === "subtasks" ? "Subtask" : "Criterion"} ${i + 1}`}
                                            className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-800 focus:border-violet-400 focus:outline-none"
                                        />
                                        <button
                                            onClick={() => editList(field, i, null)}
                                            aria-label="Remove"
                                            className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-500"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                            <button onClick={() => addItem(field)} className="mt-1.5 flex items-center gap-1 text-xs font-bold text-violet-600 hover:underline">
                                <Plus className="h-3 w-3" /> Add
                            </button>
                        </div>
                    ))}

                    <div>
                        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Plan note (posted as a comment)</p>
                        <textarea
                            value={draft.comment}
                            onChange={(e) => setDraft({ ...draft, comment: e.target.value })}
                            rows={2}
                            maxLength={1500}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-800 focus:border-violet-400 focus:outline-none"
                        />
                    </div>

                    {rejecting ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <input
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                placeholder="Why? (the AI learns from this)"
                                maxLength={500}
                                autoFocus
                                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm focus:border-violet-400 focus:outline-none"
                            />
                            <button
                                onClick={reject}
                                disabled={reason.trim().length < 3 || busy === "reject"}
                                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                            >
                                Reject
                            </button>
                            <button onClick={() => setRejecting(false)} className="text-xs font-bold text-slate-500">Cancel</button>
                        </div>
                    ) : (
                        <div className="flex gap-2">
                            <button
                                onClick={apply}
                                disabled={busy === "apply"}
                                className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-60"
                            >
                                <Check className="h-3.5 w-3.5" /> {busy === "apply" ? "Applying…" : "Apply plan"}
                            </button>
                            <button
                                onClick={() => setRejecting(true)}
                                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                            >
                                <X className="h-3.5 w-3.5" /> Reject
                            </button>
                        </div>
                    )}
                </div>
            )}

            {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        </section>
    );
}
