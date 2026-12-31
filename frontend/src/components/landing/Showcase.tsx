import { ArrowRight, Check, CircleDot, CornerDownLeft, Search, ShieldCheck } from "lucide-react";

/* ───────────────────────── three cards with a visual each (Linear style) ───────────────────────── */

function InboxVisual() {
    // Stacked notification cards with depth
    return (
        <div className="relative mx-auto h-44 w-[260px]">
            <div className="absolute inset-x-6 top-0 h-24 rounded-lg border border-white/[0.06] bg-[#16171b] opacity-50" />
            <div className="absolute inset-x-3 top-3 h-24 rounded-lg border border-white/[0.08] bg-[#191a1f] opacity-80" />
            <div className="soft-float absolute inset-x-0 top-7 rounded-lg border border-white/10 bg-[#1c1d22] p-3 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.8)]">
                <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1.5 rounded bg-[#e5484d]/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[#ff8f92]"><span className="live-dot h-1.5 w-1.5 rounded-full bg-[#e5484d]" />At risk</span>
                    <span className="text-[12px] text-white">WEB-12 will miss Friday</span>
                </div>
                <p className="mt-1.5 text-[11px] text-[#9a9ba3]">Estimate says 4 more days. Move the date?</p>
                <div className="mt-2.5 flex gap-1.5">
                    <span className="rounded bg-white px-2 py-0.5 text-[10.5px] font-medium text-black">Move to Wed</span>
                    <span className="rounded border border-white/10 px-2 py-0.5 text-[10.5px] text-[#9a9ba3]">Dismiss</span>
                </div>
            </div>
        </div>
    );
}

function GateVisual() {
    // A lesson travelling through checks
    const steps = ["Evidence from 2 tasks", "Policy check", "Regression test", "Admin approval"];
    return (
        <div className="mx-auto w-[260px]">
            <div className="rounded-lg border border-white/10 bg-[#1c1d22] p-3 text-[11.5px] leading-snug text-[#d0d1d6]">
                “Skip a separate deploy step. CI deploys every merge.”
            </div>
            <div className="ml-4 border-l border-white/10 pl-4 pt-2">
                {steps.map((s, i) => (
                    <div key={s} className="relative flex items-center gap-2 py-1.5 text-[11.5px]">
                        <span className="absolute -left-[21px] h-2 w-2 rounded-full border border-white/20 bg-[#0f1012]" />
                        {i < 3 ? (
                            <Check className="gate-tick h-3 w-3 text-[#3fb27f]" style={{ animationDelay: `${i * 0.7}s` }} />
                        ) : (
                            <CircleDot className="live-amber h-3 w-3 rounded-full text-[#f5a524]" />
                        )}
                        <span className={i < 3 ? "gate-row text-[#9a9ba3]" : "text-white"} style={i < 3 ? { animationDelay: `${i * 0.7}s` } : undefined}>{s}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function ForecastVisual() {
    const bars = [3, 7, 13, 19, 16, 10, 5, 2];
    return (
        <div className="mx-auto w-[260px]">
            <div className="flex items-baseline justify-between">
                <span className="text-[28px] font-semibold tracking-tight text-white">91%</span>
                <span className="text-[11px] text-[#9a9ba3]">chance by Mar 1</span>
            </div>
            <div className="mt-3 flex h-24 items-end gap-1.5">
                {bars.map((b, i) => (
                    <span key={i} className={`grow-bar flex-1 origin-bottom rounded-sm ${i <= 4 ? "bg-white/80" : "bg-white/15"}`} style={{ height: `${(b / 19) * 100}%`, animationDelay: `${i * 70}ms` }} />
                ))}
            </div>
            <div className="mt-2 flex justify-between text-[10px] text-[#6c6d75]">
                <span>Feb 10</span>
                <span>Mar 1</span>
                <span>Mar 20</span>
            </div>
        </div>
    );
}

const TRIO = [
    { visual: InboxVisual, title: "AI Inbox.", text: "Every ten minutes it looks for stale work, deadline risk and urgent tasks nobody owns, then asks." },
    { visual: GateVisual, title: "Learns behind a gate.", text: "Feedback becomes a lesson only after evidence, tests and an admin's approval." },
    { visual: ForecastVisual, title: "Honest forecasts.", text: "2,000 simulations of your real throughput, not a date someone guessed." },
];

export function Trio() {
    return (
        <div className="grid overflow-hidden rounded-xl border border-white/[0.08] md:grid-cols-3">
            {TRIO.map(({ visual: Visual, title, text }, i) => (
                <div key={title} className={`group flex flex-col transition-colors duration-300 hover:bg-white/[0.015] ${i > 0 ? "border-t border-white/[0.08] md:border-l md:border-t-0" : ""}`}>
                    <div className="flex h-64 items-center justify-center px-6">
                        <Visual />
                    </div>
                    <div className="flex items-end justify-between gap-6 px-7 pb-7">
                        <p className="text-[17px] leading-snug text-[#9a9ba3]">
                            <span className="font-medium text-white">{title}</span> {text}
                        </p>
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 text-[#9a9ba3] transition group-hover:border-white/30 group-hover:text-white">
                            <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                    </div>
                </div>
            ))}
        </div>
    );
}

/* ───────────────────────── product panels ───────────────────────── */

const COLS = [
    { name: "Todo", dot: "bg-[#6c6d75]", cards: [["WEB-14", "Pricing page copy"], ["WEB-17", "SSO for admins"]] },
    { name: "In Progress", dot: "bg-[#f5a524]", cards: [["WEB-12", "Checkout redesign"], ["WEB-9", "Queue email jobs"]] },
    { name: "Done", dot: "bg-[#3fb27f]", cards: [["WEB-5", "Sitemap"]] },
];

function Panel({ title, text, children, className = "" }: { title: string; text: string; children: React.ReactNode; className?: string }) {
    return (
        <div className={`flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0f1012] transition-colors duration-300 hover:border-white/[0.16] ${className}`}>
            <div className="relative flex-1 overflow-hidden px-6 pt-6 [mask-image:linear-gradient(to_bottom,black_75%,transparent)]">{children}</div>
            <p className="px-6 pb-6 pt-4 text-[15px] leading-snug text-[#9a9ba3]">
                <span className="font-medium text-white">{title}</span> {text}
            </p>
        </div>
    );
}

export function Panels() {
    return (
        <div className="grid gap-4 lg:grid-cols-5">
            <Panel className="lg:col-span-3" title="Board, list and calendar." text="Drag work between columns; order is saved and shared.">
                <div className="grid grid-cols-3 gap-3">
                    {COLS.map((c) => (
                        <div key={c.name}>
                            <div className="mb-2 flex items-center gap-1.5 text-[12px] text-[#d0d1d6]">
                                <span className={`h-2 w-2 rounded-full ${c.dot}`} /> {c.name}
                            </div>
                            {c.cards.map(([k, t]) => (
                                <div key={k} className={`mb-2 rounded-lg border border-white/[0.08] bg-[#16171b] p-2.5 ${k === "WEB-9" ? "card-hop relative z-10" : ""}`}>
                                    <div className="text-[10px] text-[#6c6d75]">{k}</div>
                                    <div className="mt-0.5 text-[12px] text-[#e6e6ea]">{t}</div>
                                    <div className="mt-2 flex gap-1">
                                        <span className="h-1.5 w-7 rounded-full bg-white/10" />
                                        <span className="h-1.5 w-4 rounded-full bg-white/10" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </Panel>

            <Panel className="lg:col-span-2" title="Keyboard first." text="Ctrl K finds any task by title or key.">
                <div className="rounded-lg border border-white/10 bg-[#16171b]">
                    <div className="flex items-center gap-2 border-b border-white/[0.07] px-3 py-2.5 text-[12.5px] text-white">
                        <Search className="h-3.5 w-3.5 text-[#6c6d75]" /> web-1<span className="h-3.5 w-px animate-pulse bg-white" />
                    </div>
                    {[
                        ["WEB-12", "Checkout flow redesign"],
                        ["WEB-14", "Pricing page copy review"],
                        ["WEB-16", "Newsletter signup"],
                        ["WEB-17", "SSO for the admin console"],
                    ].map(([k, t], i) => (
                        <div key={k} className="palette-row flex items-center gap-2 px-3 py-2 text-[12.5px] text-[#9a9ba3]" style={{ animationDelay: `${i * 1}s` }}>
                            <span className="w-12 text-[11px] text-[#6c6d75]">{k}</span> {t}
                            <CornerDownLeft className="palette-enter ml-auto h-3 w-3 text-[#6c6d75]" style={{ animationDelay: `${i * 1}s` }} />
                        </div>
                    ))}
                </div>
            </Panel>

            <Panel className="lg:col-span-2" title="Reports." text="Burndown, velocity and cycle time, with table views.">
                <svg viewBox="0 0 300 120" className="w-full">
                    {[20, 50, 80, 110].map((y) => (
                        <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="rgba(255,255,255,0.06)" />
                    ))}
                    <path className="line-draw" pathLength={1} d="M0,25 L30,22 L60,30 L90,38 L120,40 L150,52 L180,60 L210,74 L240,80 L270,92 L300,98" fill="none" stroke="#e6e6ea" strokeWidth="2" />
                    <path d="M0,25 L300,104" fill="none" stroke="rgba(255,255,255,0.2)" strokeDasharray="4 4" />
                </svg>
            </Panel>

            <Panel className="lg:col-span-3" title="Works with Claude and Cursor." text="A built-in MCP server with your exact permissions.">
                <pre className="overflow-x-auto rounded-lg border border-white/10 bg-[#16171b] p-4 font-mono text-[11px] sm:text-[12px] leading-relaxed text-[#9a9ba3]">
                    <span className="text-[#6c6d75]">{"// Claude Desktop → Settings → MCP"}</span>
                    {"\n"}
                    {"{ "}<span className="text-[#e6e6ea]">&quot;projectcamp&quot;</span>{": {"}
                    {"\n    "}<span className="text-[#e6e6ea]">&quot;url&quot;</span>{": "}<span className="text-[#f5c26b]">&quot;https://projectcamp.app/mcp&quot;</span>,
                    {"\n    "}<span className="text-[#e6e6ea]">&quot;headers&quot;</span>{": { "}<span className="text-[#f5c26b]">&quot;Authorization&quot;</span>{": "}<span className="text-[#f5c26b]">&quot;Bearer pc_…&quot;</span>{" }"}
                    {"\n} }"}
                </pre>
            </Panel>
        </div>
    );
}

/* ───────────────────────── principles (in place of testimonials) ───────────────────────── */

export const PRINCIPLES = [
    { quote: "It never changes your work without your yes.", note: "Every AI action is a proposal. Approvals are tied to the exact version you saw." },
    { quote: "It learns from you, not on its own.", note: "Lessons need evidence, a policy check, a regression test and an admin. Every memory version can be rolled back." },
    { quote: "It shows its working.", note: "Each AI call is logged with its provider and latency, and every estimate says what it was based on." },
];

export function Principle({ quote, note, light = false }: { quote: string; note: string; light?: boolean }) {
    return (
        <div className={`flex flex-col justify-between rounded-xl p-8 ${light ? "bg-[#f4f4f5] text-black" : "border border-white/[0.08] bg-[#0f1012] text-white"}`}>
            <p className="text-[clamp(22px,2.2vw,30px)] font-medium leading-[1.2] tracking-[-0.02em]">“{quote}”</p>
            <p className={`mt-10 flex items-start gap-2 text-[14px] leading-relaxed ${light ? "text-neutral-600" : "text-[#9a9ba3]"}`}>
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> {note}
            </p>
        </div>
    );
}
