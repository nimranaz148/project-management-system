import { ArrowRight, Bell, Check, Clock, FileText, Inbox, Rocket, Send, Sparkles, Wand2 } from "lucide-react";
import { AiPanel } from "./AppShot";

/* Shared pieces that follow one layout language: bordered grids, a visual on top, "Bold. Gray." text below. */

export function Heading({ title, sub }: { title: string; sub: string }) {
    return (
        <h2 className="max-w-3xl text-[clamp(26px,2.6vw,34px)] font-[590] leading-[1.2] tracking-[-0.01em] text-[#f7f8f8]">
            {title}
            <br />
            <span className="text-[#8a8f98]">{sub}</span>
        </h2>
    );
}

export function CardText({ title, text, arrow = true }: { title: string; text: string; arrow?: boolean }) {
    return (
        <div className="flex items-end justify-between gap-6 px-8 pb-8">
            <p className="max-w-md text-[17px] leading-[1.6] text-[#8a8f98]">
                <span className="font-[590] text-[#e2e4e7]">{title}</span> {text}
            </p>
            {arrow && (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.12] text-[#8a8f98] transition group-hover:border-white/25 group-hover:text-white">
                    <ArrowRight className="h-4 w-4" />
                </span>
            )}
        </div>
    );
}

/* ── lifecycle flow: Capture → Plan → Build → Ship ── */

const FLOW = [
    { icon: Inbox, label: "Capture" },
    { icon: FileText, label: "Plan" },
    { icon: Wand2, label: "Build" },
    { icon: Rocket, label: "Ship" },
];

export function Flow() {
    return (
        <div aria-hidden="true">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] sm:items-center sm:gap-0">
                {FLOW.map((f, i) => (
                    <div key={f.label} className="contents">
                        <div className="flow-glow flex h-16 items-center gap-3 rounded-lg border border-white/[0.08] bg-[#0f1012] px-6 text-[16px] font-[510] text-[#e2e4e7]" style={{ animationDelay: `${i}s` }}>
                            <f.icon className="h-[18px] w-[18px] text-[#8a8f98]" /> {f.label}
                        </div>
                        {i < FLOW.length - 1 && (
                            <span className="hidden items-center px-4 text-[#4b4f57] sm:flex">
                                {/* a soft light runs along each arrow, one after another, like work moving on */}
                                <span className="relative h-px w-8 overflow-hidden bg-current">
                                    <span className="flow-beam absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-transparent via-white to-transparent" style={{ animationDelay: `${i}s` }} />
                                </span>
                                <span className="h-0 w-0 border-y-[3.5px] border-l-[5px] border-y-transparent border-l-current" />
                            </span>
                        )}
                    </div>
                ))}
            </div>
            {/* the AI loops back from every stage to the plan */}
            <div className="relative mx-[4%] mt-0 hidden h-24 sm:block">
                {[0, 1, 2, 3].map((i) => (
                    <span key={i} className="absolute top-0 h-12 w-px bg-white/15" style={{ left: `${(i * 100) / 3}%` }} />
                ))}
                <span className="absolute left-0 right-0 top-12 h-px overflow-hidden bg-white/15">
                    {/* amber light runs back to the plan: the AI feeding what it learned into the next plan */}
                    <span className="flow-loop absolute inset-y-0 left-0 w-[14%] bg-gradient-to-l from-transparent via-[#f5a524] to-transparent" />
                </span>
                <span className="absolute left-0 top-12 flex -translate-y-1/2 items-center gap-2 rounded-full border border-white/10 bg-[#08090a] px-3 py-1 text-[12px] text-[#8a8f98]" style={{ left: "38%" }}>
                    <Sparkles className="h-3 w-3 text-[#f5a524]" /> The AI learns from every step
                </span>
            </div>
        </div>
    );
}

/* ── visuals for the two-column cards ── */

export function TeammateVisual() {
    return (
        <div className="flex h-full items-center justify-center p-4 sm:p-8">
            <AiPanel />
        </div>
    );
}

export function AskVisual() {
    return (
        <div className="mx-auto flex h-full max-w-sm flex-col justify-center gap-3 p-5 sm:p-8">
            <div className="ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-[#1f2024] px-4 py-2.5 text-[13px] text-[#e2e4e7]">What is at risk this week?</div>
            <div className="max-w-[90%] rounded-2xl rounded-bl-md border border-white/[0.08] bg-[#121316] px-4 py-3 text-[13px] leading-relaxed text-[#b4b7bd]">
                Two tasks: <span className="text-white">WEB-12</span> needs about 4 more days but is due Friday, and <span className="text-white">WEB-9</span> hasn&apos;t moved since Monday.
                Want me to draft a new date for WEB-12?
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#121316] px-3 py-2.5 text-[13px] text-[#6c6d75]">
                Ask about your project… <Send className="ml-auto h-3.5 w-3.5" />
            </div>
        </div>
    );
}

export function DutiesVisual() {
    const duties = [
        { name: "Deadline risk", desc: "Warn 2 days before a task will miss its date", on: true },
        { name: "Stale work", desc: "Flag work in progress that stopped moving", on: true },
        { name: "Unowned urgent work", desc: "High priority tasks with nobody on them", on: false },
        { name: "Daily brief", desc: "One short summary each morning", on: true },
    ];
    return (
        <div className="mx-auto flex h-full max-w-md flex-col justify-center gap-2 p-5 sm:p-8">
            {duties.map((d) => (
                <div key={d.name} className="flex items-center gap-3 rounded-lg border border-white/[0.08] bg-[#121316] px-4 py-3">
                    <Bell className="h-4 w-4 text-[#8a8f98]" />
                    <span className="min-w-0 flex-1">
                        <span className="block text-[13px] text-[#e2e4e7]">{d.name}</span>
                        <span className="block truncate text-[11.5px] text-[#6c6d75]">{d.desc}</span>
                    </span>
                    {d.on ? (
                        <span className="flex h-4 w-7 items-center justify-end rounded-full bg-[#e2e4e7] p-0.5">
                            <span className="h-3 w-3 rounded-full bg-[#08090a]" />
                        </span>
                    ) : (
                        /* this one switches itself on and off, as if someone just set it up */
                        <span className="toggle-track flex h-4 w-7 items-center rounded-full p-0.5">
                            <span className="toggle-knob h-3 w-3 rounded-full" />
                        </span>
                    )}
                </div>
            ))}
            <div className="mt-1 flex items-center gap-1.5 px-1 text-[11.5px] text-[#6c6d75]">
                <Clock className="h-3 w-3" /> Checked every 10 minutes · quiet hours respected
            </div>
        </div>
    );
}

export function ApprovalVisual() {
    return (
        <div className="mx-auto flex h-full max-w-md flex-col justify-center p-5 sm:p-8">
            <div className="rounded-xl border border-white/[0.08] bg-[#121316] p-5">
                <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-[#ff8f92]">
                    <span className="live-dot h-1.5 w-1.5 rounded-full bg-[#e5484d]" /> Needs a decision
                </div>
                <p className="mt-3 text-[15px] text-white">Move WEB-12 to next Wednesday?</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[#8a8f98]">
                    The AI estimate is 4.5 days; 2 remain. Approving changes only this date, and only if the task hasn&apos;t changed since you saw it.
                </p>
                <div className="mt-4 flex gap-2">
                    <span className="flex items-center gap-1.5 rounded-md bg-[#e2e4e7] px-3 py-1.5 text-[12px] font-medium text-black">
                        <Check className="h-3 w-3" /> Approve
                    </span>
                    <span className="rounded-md border border-white/10 px-3 py-1.5 text-[12px] text-[#b4b7bd]">Dismiss</span>
                </div>
            </div>
        </div>
    );
}

/* ── generic bordered two-column block ── */

export function TwoCol({ items }: { items: { visual: React.ReactNode; title: string; text: string }[] }) {
    return (
        <div className="grid overflow-hidden rounded-xl border border-white/[0.08] lg:grid-cols-2">
            {items.map((it, i) => (
                <div key={it.title} className={`group flex min-w-0 flex-col transition-colors duration-300 hover:bg-white/[0.015] ${i > 0 ? "border-t border-white/[0.08] lg:border-l lg:border-t-0" : ""}`}>
                    <div className="h-[380px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_80%,transparent)]">{it.visual}</div>
                    <CardText title={it.title} text={it.text} />
                </div>
            ))}
        </div>
    );
}
