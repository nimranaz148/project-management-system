"use client";

import { useEffect, useState } from "react";
import { Brain, CalendarCheck, Target, TrendingUp, Sparkles } from "lucide-react";
import { getEstimateInsights, getForecast, EstimateInsights, Forecast } from "@/services/ai.service";
import { getErrorMessage } from "@/lib/api";
import { LineChart, BarChart } from "@/components/reports/Charts";
import { StatTile, Panel, DataTable } from "@/components/reports/ReportParts";

const fmtDate = (iso?: string) =>
    iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";
const pctText = (v: number | null) => (v === null ? "—" : `${v}%`);

/** Monte Carlo delivery forecast + "is the estimator learning?" panels for the Reports tab. */
export function AIInsights({ projectId }: { projectId: string }) {
    const [target, setTarget] = useState("");
    const [forecast, setForecast] = useState<Forecast | null>(null);
    const [estimates, setEstimates] = useState<EstimateInsights | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        getEstimateInsights(projectId)
            .then((res) => setEstimates(res.data.data))
            .catch((err) => setError(getErrorMessage(err, "Failed to load AI insights")));
    }, [projectId]);

    useEffect(() => {
        getForecast(projectId, target || undefined)
            .then((res) => setForecast(res.data.data))
            .catch((err) => setError(getErrorMessage(err, "Failed to load forecast")));
    }, [projectId, target]);

    if (error) return <p className="text-sm text-red-600">{error}</p>;

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-2 pt-2">
                <Sparkles className="h-5 w-5 text-indigo-500" />
                <h2 className="font-syne text-2xl font-extrabold text-slate-900">AI forecast &amp; learning</h2>
            </div>

            {/* ── Monte Carlo forecast ── */}
            <section className="rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h3 className="font-bold text-slate-900">When will this project be done?</h3>
                        <p className="text-xs font-medium text-slate-400">
                            {forecast?.runs
                                ? `${forecast.runs.toLocaleString()} simulations replaying your last ${forecast.historyWeeks} weeks of real throughput`
                                : "Simulates the remaining work using your team's real weekly throughput"}
                        </p>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-500">
                        Target date
                        <input
                            type="date"
                            value={target}
                            onChange={(e) => setTarget(e.target.value)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-sm font-semibold text-slate-700"
                        />
                    </label>
                </div>

                {!forecast ? (
                    <div className="h-24 animate-pulse rounded-xl bg-slate-50" />
                ) : forecast.status === "done" ? (
                    <p className="text-sm font-semibold text-slate-600">All tasks are done. 🎉</p>
                ) : forecast.status === "insufficient_history" ? (
                    <p className="text-sm text-slate-500">{forecast.message}</p>
                ) : (
                    <div className="space-y-5">
                        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                            <StatTile label="50% likely by" value={fmtDate(forecast.p50?.date)} hint={`${forecast.remaining} tasks left`} icon={CalendarCheck} />
                            <StatTile label="85% likely by" value={fmtDate(forecast.p85?.date)} hint="Safe date to promise" icon={CalendarCheck} />
                            <StatTile label="95% likely by" value={fmtDate(forecast.p95?.date)} hint="Worst realistic case" icon={CalendarCheck} />
                            <StatTile
                                label="Chance by target"
                                value={forecast.target ? `${forecast.target.probability}%` : "—"}
                                hint={forecast.target ? fmtDate(forecast.target.date) : "Pick a target date"}
                                icon={Target}
                                tone={forecast.target && forecast.target.probability < 50 ? "critical" : forecast.target && forecast.target.probability < 85 ? "warning" : "default"}
                            />
                        </div>
                        <Panel
                            title="Finish-week probability"
                            subtitle="Share of simulations finishing in each week from today"
                            table={
                                <DataTable
                                    headers={["Week", "Probability"]}
                                    rows={(forecast.histogram || []).map((h) => [`Week ${h.week}`, `${h.probability}%`])}
                                />
                            }
                        >
                            <BarChart
                                data={(forecast.histogram || []).map((h) => ({ label: `Wk ${h.week}`, value: h.probability }))}
                                valueLabel="% of simulations"
                            />
                        </Panel>
                    </div>
                )}
            </section>

            {/* ── Self-learning estimates ── */}
            {estimates && (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <StatTile
                            label="AI estimate accuracy"
                            value={pctText(estimates.accuracy)}
                            hint={`${estimates.scoredCount} finished tasks scored`}
                            icon={Brain}
                        />
                        <StatTile
                            label="Without learning"
                            value={pctText(estimates.baselineAccuracy)}
                            hint="Same estimates, no learned correction"
                            icon={Brain}
                        />
                        <StatTile
                            label="Early → recent"
                            value={estimates.earlyAccuracy === null ? "—" : `${estimates.earlyAccuracy}% → ${pctText(estimates.recentAccuracy)}`}
                            hint="First half vs second half of scored tasks"
                            icon={TrendingUp}
                        />
                        <StatTile
                            label="Median error"
                            value={estimates.medianErrorPct === null ? "—" : `${estimates.medianErrorPct}%`}
                            hint="Within 1 day or 30% counts as accurate"
                            icon={Target}
                        />
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                        <Panel
                            title="Accuracy by week"
                            subtitle="Is the estimator getting better?"
                            table={
                                <DataTable
                                    headers={["Week of", "Scored", "Accuracy"]}
                                    rows={estimates.weekly.map((w) => [w.weekStart, w.scored, pctText(w.accuracy)])}
                                />
                            }
                        >
                            {estimates.weekly.some((w) => w.accuracy !== null) ? (
                                <LineChart
                                    data={estimates.weekly
                                        .filter((w) => w.accuracy !== null)
                                        .map((w) => ({ label: w.weekStart.slice(5), value: w.accuracy as number }))}
                                    valueLabel="% accurate"
                                />
                            ) : (
                                <p className="py-10 text-center text-sm text-slate-400">Finish a few estimated tasks to see the trend.</p>
                            )}
                        </Panel>

                        <section className="rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm">
                            <h3 className="font-bold text-slate-900">What the AI learned about pace</h3>
                            <p className="mb-4 text-xs font-medium text-slate-400">
                                ×1.0 = matches project history · above 1 = takes longer · learned from finished tasks
                            </p>
                            {estimates.people.length === 0 ? (
                                <p className="py-6 text-center text-sm text-slate-400">Needs at least 2 finished tasks per person.</p>
                            ) : (
                                <ul className="space-y-2">
                                    {estimates.people.map((p) => (
                                        <li key={p.user._id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm">
                                            <span className="font-semibold text-slate-800">{p.user.fullName || p.user.username}</span>
                                            <span className="tabular-nums text-slate-600">
                                                <strong className="text-slate-900">×{p.factor}</strong> · {p.samples} tasks
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {estimates.teamFactor !== null && (
                                <p className="mt-3 text-xs text-slate-500">
                                    Whole team: ×{estimates.teamFactor} over {estimates.teamSamples} tasks
                                </p>
                            )}
                        </section>
                    </div>
                </div>
            )}
        </div>
    );
}
