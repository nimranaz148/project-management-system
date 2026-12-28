"use client";

import { useState } from "react";
import { Table2, BarChart3 } from "lucide-react";

export function StatTile({ label, value, hint, icon: Icon, tone = "default" }: { label: string; value: string | number; hint?: string; icon: React.ElementType; tone?: "default" | "critical" | "warning" }) {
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

export function Panel({ title, subtitle, children, table }: { title: string; subtitle?: string; children: React.ReactNode; table?: React.ReactNode }) {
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

export function DataTable({ headers, rows }: { headers: string[]; rows: (string | number)[][] }) {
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
