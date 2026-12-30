"use client";

import { useEffect, useState } from "react";
import { Bot, Brain, Check, Clock, Inbox, RotateCcw, ShieldCheck, Sparkles, X } from "lucide-react";

const TABS = [
    { id: "teammate", icon: Bot, label: "AI Teammate", title: "Plans you can edit before anything changes", text: "Ask for a breakdown and get subtasks with acceptance criteria as a proposal. Apply it, edit it, or reject it with a reason. Nothing changes until you say so." },
    { id: "learning", icon: Brain, label: "Self-improving", title: "It learns, but only behind a gate", text: "Repeated feedback becomes a candidate lesson. It needs evidence from two tasks, a policy check and a regression test, then an admin's approval. Memory is versioned with rollback." },
    { id: "inbox", icon: Inbox, label: "Ambient worker", title: "Finds work nobody assigned", text: "Standing duties watch for stale tasks, deadline risk and unowned urgent work every 10 minutes. Each suggestion is bound to exactly what you saw when you approve it." },
] as const;

type TabId = (typeof TABS)[number]["id"];

const SUBTASKS = ["Audit current checkout drop-off", "Single-page address and payment form", "Stripe test-mode integration", "Accessibility pass on the new form", "Load test the payment endpoint"];

export function TeammatePanel() {
    // Reveal the proposed subtasks one by one, then show the actions
    const [shown, setShown] = useState(0);
    useEffect(() => {
        const t = setInterval(() => setShown((n) => (n >= SUBTASKS.length + 2 ? n : n + 1)), 450);
        return () => clearInterval(t);
    }, []);
    return (
        <div>
            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-[13px] text-zinc-300">
                <Sparkles className="h-4 w-4 text-indigo-300" />
                Break down <span className="font-medium text-white">WEB-12 · Checkout flow redesign</span>
            </div>
            <div className="mt-4 rounded-lg border border-indigo-400/20 bg-indigo-500/[0.06] p-4">
                <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-indigo-300">
                    Proposal · 5 subtasks
                    <span className="normal-case tracking-normal text-zinc-500">uses 2 approved lessons</span>
                </div>
                <ul className="mt-3 space-y-2">
                    {SUBTASKS.slice(0, shown).map((s) => (
                        <li key={s} className="pc-rise flex items-center gap-2.5 text-[13px] text-zinc-200">
                            <span className="flex h-4 w-4 items-center justify-center rounded border border-indigo-300/40"><Check className="h-3 w-3 text-indigo-300" /></span>
                            {s}
                        </li>
                    ))}
                    {shown < SUBTASKS.length && <li className="h-4 w-40 animate-pulse rounded bg-white/10" />}
                </ul>
                {shown > SUBTASKS.length && (
                    <div className="pc-rise mt-4 flex gap-2 border-t border-white/10 pt-4">
                        <span className="rounded-md bg-white px-3 py-1.5 text-[12px] font-semibold text-zinc-900">Apply all</span>
                        <span className="rounded-md border border-white/10 px-3 py-1.5 text-[12px] text-zinc-300">Edit first</span>
                        <span className="rounded-md border border-white/10 px-3 py-1.5 text-[12px] text-zinc-300">Reject with reason</span>
                    </div>
                )}
            </div>
        </div>
    );
}

export function LearningPanel() {
    const checks = [
        { label: "Evidence from 2+ tasks", detail: "Seen on WEB-4 and WEB-9" },
        { label: "Policy check", detail: "No secrets, no people rules" },
        { label: "Regression test", detail: "Old plans still pass" },
    ];
    return (
        <div>
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
                <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Candidate lesson</div>
                <p className="mt-2 text-[14px] leading-relaxed text-white">“Don&apos;t add a separate deployment step. CI deploys every merge to staging.”</p>
                <p className="mt-1.5 text-[12px] text-zinc-500">From 3 rejected plans this week</p>
            </div>
            <ul className="mt-3 space-y-2">
                {checks.map((c, i) => (
                    <li key={c.label} className="pc-rise flex items-center gap-3 rounded-lg border border-white/[0.06] px-3 py-2.5" style={{ animationDelay: `${i * 0.25}s` }}>
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/15"><ShieldCheck className="h-3 w-3 text-emerald-300" /></span>
                        <span className="flex-1 text-[13px] text-zinc-200">{c.label}</span>
                        <span className="text-[11px] text-zinc-500">{c.detail}</span>
                    </li>
                ))}
            </ul>
            <div className="mt-3 flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
                <span className="text-[12px] text-zinc-400">Waiting for an admin · the AI never approves itself</span>
                <span className="flex items-center gap-1 text-[11px] text-zinc-500"><RotateCcw className="h-3 w-3" /> Memory v3</span>
            </div>
        </div>
    );
}

export function InboxPanel() {
    const items = [
        { sev: "Urgent", tone: "bg-red-500/15 text-red-300", title: "WEB-12 will miss its date", text: "Due Fri, estimate says 4 more days.", action: "Move to next Wed" },
        { sev: "Stale", tone: "bg-amber-500/15 text-amber-300", title: "WEB-9 hasn't moved in 5 days", text: "In Progress since Monday, no comments.", action: "Ask Hamza for status" },
        { sev: "Unowned", tone: "bg-indigo-500/15 text-indigo-300", title: "Critical task with nobody on it", text: "PII redaction in event pipeline.", action: "Assign to Zainab" },
    ];
    return (
        <ul className="space-y-2.5">
            {items.map((it, i) => (
                <li key={it.title} className="pc-rise rounded-lg border border-white/[0.07] bg-white/[0.02] p-3.5" style={{ animationDelay: `${i * 0.2}s` }}>
                    <div className="flex items-center gap-2">
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${it.tone}`}>{it.sev}</span>
                        <span className="text-[13px] font-medium text-white">{it.title}</span>
                    </div>
                    <p className="mt-1 text-[12px] text-zinc-400">{it.text}</p>
                    <div className="mt-2.5 flex items-center gap-2">
                        <span className="rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-zinc-900">{it.action}</span>
                        <span className="flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[11px] text-zinc-400"><X className="h-3 w-3" /> Dismiss</span>
                        <span className="ml-auto flex items-center gap-1 text-[10px] text-zinc-600"><Clock className="h-3 w-3" /> 10-min check</span>
                    </div>
                </li>
            ))}
        </ul>
    );
}

export function AIDemo() {
    const [tab, setTab] = useState<TabId>("teammate");
    const [auto, setAuto] = useState(true);

    // Cycle through the tabs until the visitor picks one
    useEffect(() => {
        if (!auto) return;
        const t = setInterval(() => setTab((cur) => TABS[(TABS.findIndex((x) => x.id === cur) + 1) % TABS.length].id), 7000);
        return () => clearInterval(t);
    }, [auto]);

    const active = TABS.find((t) => t.id === tab)!;

    return (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center">
            <div>
                <div className="flex flex-col gap-2" role="tablist" aria-label="AI capabilities">
                    {TABS.map((t) => {
                        const on = t.id === tab;
                        return (
                            <button
                                key={t.id}
                                role="tab"
                                aria-selected={on}
                                onClick={() => {
                                    setTab(t.id);
                                    setAuto(false);
                                }}
                                className={`relative overflow-hidden rounded-xl border p-5 text-left transition ${
                                    on ? "border-white/15 bg-white/[0.05]" : "border-transparent hover:bg-white/[0.02]"
                                }`}
                            >
                                <span className={`flex items-center gap-2 text-xs font-medium ${on ? "text-indigo-300" : "text-zinc-500"}`}>
                                    <t.icon className="h-4 w-4" /> {t.label}
                                </span>
                                <span className={`mt-2 block text-[17px] font-semibold ${on ? "text-white" : "text-zinc-400"}`}>{t.title}</span>
                                {on && <span className="pc-rise mt-2 block text-sm leading-relaxed text-zinc-400">{t.text}</span>}
                                {on && auto && (
                                    <span className="absolute inset-x-0 bottom-0 h-px bg-white/5">
                                        <span key={t.id} className="block h-px bg-indigo-400" style={{ animation: "pc-progress 7s linear both" }} />
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="relative">
                <div className="pointer-events-none absolute -inset-6 rounded-3xl bg-[radial-gradient(ellipse_at_center,rgba(99,102,241,0.18),transparent_70%)] blur-xl" aria-hidden="true" />
                <div className="relative min-h-[400px] rounded-2xl border border-white/10 bg-[#0c0d11] p-5 shadow-2xl shadow-black/50 sm:p-6" role="tabpanel" aria-label={active.label}>
                    <div className="mb-5 flex items-center gap-1.5" aria-hidden="true">
                        <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
                        <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
                        <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
                        <span className="ml-3 text-[11px] text-zinc-500">ProjectCamp · {active.label}</span>
                    </div>
                    {tab === "teammate" && <TeammatePanel key="t" />}
                    {tab === "learning" && <LearningPanel key="l" />}
                    {tab === "inbox" && <InboxPanel key="i" />}
                </div>
            </div>
        </div>
    );
}
