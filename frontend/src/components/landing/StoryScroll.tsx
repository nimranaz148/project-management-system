"use client";

import { useState } from "react";
import { ProductMock } from "./ProductMock";
import { InboxPanel, LearningPanel, TeammatePanel } from "./AIDemo";
import { ForecastCard } from "./ForecastCard";
import { useScrollVar } from "./motion";

const STEPS = [
    { eyebrow: "Workspace", title: "Every view. One source of truth.", text: "Board, list and calendar stay in sync. Drag a card and everyone sees it move.", glow: "rgba(99,102,241,0.45)" },
    { eyebrow: "AI Teammate", title: "AI drafts the plan. You decide.", text: "Ask for a breakdown and get subtasks with acceptance criteria. Apply, edit or reject. Nothing changes until you say so.", glow: "rgba(168,85,247,0.45)" },
    { eyebrow: "Self-improving", title: "It learns, behind a gate.", text: "Your edits become lessons only after evidence, a policy check, a regression test and an admin's yes. Every version can be rolled back.", glow: "rgba(16,185,129,0.4)" },
    { eyebrow: "Ambient worker", title: "It watches, so you don't have to.", text: "Every 10 minutes it looks for stale work, deadline risk and urgent tasks nobody owns, then asks before acting.", glow: "rgba(244,63,94,0.38)" },
    { eyebrow: "Forecasting", title: "Know when you'll ship.", text: "2,000 simulations of your real throughput give honest finish dates and the odds of hitting yours.", glow: "rgba(56,189,248,0.42)" },
];

function Visual({ i }: { i: number }) {
    if (i === 0) return <div className="overflow-hidden rounded-2xl border border-white/10"><ProductMock bare /></div>;
    const panel = i === 1 ? <TeammatePanel /> : i === 2 ? <LearningPanel /> : i === 3 ? <InboxPanel /> : null;
    if (!panel) return <ForecastCard />;
    return <div className="rounded-2xl border border-white/10 bg-[#0b0c10] p-6 shadow-2xl">{panel}</div>;
}

/** Apple-style pinned story: the words on the left change step by step while the picture on the right cross-fades. */
export function StoryScroll() {
    const [step, setStep] = useState(0);
    const ref = useScrollVar<HTMLElement>((p) => {
        const s = Math.min(STEPS.length - 1, Math.floor(p * STEPS.length));
        setStep((cur) => (cur === s ? cur : s));
    });

    return (
        <section ref={ref} id="ai" className="relative" style={{ height: `${STEPS.length * 85 + 40}vh` }}>
            <div className="sticky top-0 flex h-screen items-center overflow-hidden">
                <div
                    className="pointer-events-none absolute left-[60%] top-1/2 h-[700px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[140px] transition-[background] duration-1000"
                    style={{ background: `radial-gradient(circle, ${STEPS[step].glow}, transparent 65%)` }}
                    aria-hidden="true"
                />
                <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-6 lg:grid-cols-[0.9fr_1.1fr]">
                    {/* words */}
                    <div className="relative min-h-[300px]">
                        <div className="mb-8 flex gap-2" aria-hidden="true">
                            {STEPS.map((_, i) => (
                                <span key={i} className={`h-1 rounded-full transition-all duration-500 ${i === step ? "w-10 bg-white" : i < step ? "w-4 bg-white/50" : "w-4 bg-white/15"}`} />
                            ))}
                        </div>
                        {STEPS.map((s, i) => (
                            <div
                                key={s.title}
                                className={`absolute inset-x-0 top-10 transition-all ease-[cubic-bezier(0.16,1,0.3,1)] ${
                                    i === step ? "translate-y-0 opacity-100 delay-200 duration-700" : i < step ? "-translate-y-6 opacity-0 duration-200" : "translate-y-6 opacity-0 duration-200"
                                }`}
                                aria-hidden={i !== step}
                            >
                                <div className="text-sm font-medium text-zinc-500">{s.eyebrow}</div>
                                <h3 className="mt-3 text-balance text-[clamp(36px,4.6vw,68px)] font-semibold leading-[1] tracking-[-0.04em] text-white">{s.title}</h3>
                                <p className="mt-6 max-w-md text-lg leading-relaxed text-zinc-400">{s.text}</p>
                            </div>
                        ))}
                    </div>

                    {/* picture */}
                    <div className="relative hidden min-h-[460px] items-center lg:flex">
                        {STEPS.map((s, i) => (
                            <div
                                key={s.title}
                                className={`absolute inset-x-0 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                                    i === step ? "scale-100 opacity-100" : "pointer-events-none scale-[0.94] opacity-0 blur-sm"
                                }`}
                                aria-hidden={i !== step}
                            >
                                {/* only mount the active panel so its own entrance animation replays */}
                                {i === step && <Visual i={i} />}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}
