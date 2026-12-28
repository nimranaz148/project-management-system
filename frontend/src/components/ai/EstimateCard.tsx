"use client";

import { useState } from "react";
import { Brain, RefreshCw, CheckCircle2, XCircle } from "lucide-react";
import type { AiEstimate } from "@/services/task.service";
import { reestimateTask } from "@/services/ai.service";
import { getErrorMessage } from "@/lib/api";

/** Shows the self-learning estimate for a task, and how it scored once the task is done. */
export function EstimateCard({
    projectId,
    taskId,
    estimate,
    isDone,
    canEdit,
    onChange,
}: {
    projectId: string;
    taskId: string;
    estimate?: AiEstimate | null;
    isDone: boolean;
    canEdit: boolean;
    onChange: () => void;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const refresh = () => {
        setBusy(true);
        setError("");
        reestimateTask(projectId, taskId)
            .then(() => onChange())
            .catch((err) => setError(getErrorMessage(err, "Could not re-estimate")))
            .finally(() => setBusy(false));
    };

    if (!estimate) {
        return isDone || !canEdit ? null : (
            <button onClick={refresh} disabled={busy} className="flex items-center gap-2 text-xs font-bold text-indigo-600 hover:underline">
                <Brain className="h-3.5 w-3.5" /> Get an AI estimate
            </button>
        );
    }

    const scored = estimate.evaluatedAt && estimate.actualDays !== null;

    return (
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-indigo-700">
                        <Brain className="h-3.5 w-3.5" /> AI estimate
                    </div>
                    <div className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                        {estimate.days} <span className="text-sm font-semibold text-slate-500">days</span>
                    </div>
                </div>
                {!isDone && canEdit && (
                    <button
                        onClick={refresh}
                        disabled={busy}
                        aria-label="Re-estimate"
                        className="rounded-lg p-1.5 text-indigo-500 hover:bg-indigo-100 disabled:opacity-50"
                    >
                        <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
                    </button>
                )}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">Based on {estimate.basis}.</p>
            {scored && (
                <p className={`mt-2 flex items-center gap-1.5 text-xs font-bold ${estimate.accurate ? "text-emerald-700" : "text-amber-700"}`}>
                    {estimate.accurate ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                    Took {estimate.actualDays} days · {estimate.accurate ? "accurate" : `off by ${estimate.errorPct}%`} · the AI learned from this
                </p>
            )}
            {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        </div>
    );
}
