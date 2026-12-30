"use client";

import Link from "next/link";
import { ArrowRight, Bell, Bot, Check, GitBranch, TrendingUp } from "lucide-react";
import { ProductMock } from "./ProductMock";
import { useScrollVar } from "./motion";
import { HeroOrb } from "./HeroOrb";

// q = progress through the first 60% of the scene, clamped to 0..1
const Q = "min(1, calc(var(--p, 0) * 1.65))";

export function HeroScroll({ github }: { github: string }) {
    const ref = useScrollVar<HTMLElement>();

    return (
        <section ref={ref} className="relative h-[210vh]">
            <div className="sticky top-0 h-screen overflow-hidden">
                {/* light */}
                <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                    <div className="pc-aurora absolute left-1/2 top-[-18%] h-[620px] w-[1100px] -translate-x-1/2 rounded-full bg-[conic-gradient(from_180deg_at_50%_50%,rgba(99,102,241,0.45),rgba(168,85,247,0.3),rgba(56,189,248,0.25),rgba(99,102,241,0.45))] opacity-50 blur-[120px]" />
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,#000_85%)]" />
                </div>

                {/* 3D orb behind the headline: grows a little and fades as you scroll */}
                <div
                    className="pointer-events-none absolute left-1/2 top-[max(15vh,96px)] z-0 will-change-transform"
                    style={{
                        opacity: `calc(1 - ${Q} * 1.4)`,
                        transform: `translate(-50%, calc(-16% - ${Q} * 80px)) scale(calc(1 + ${Q} * 0.25))`,
                    }}
                >
                    <HeroOrb className="pc-orb-in h-[min(860px,115vw,95vh)] w-[min(860px,115vw,95vh)]" />
                </div>

                {/* headline: drifts up and fades as the product comes forward */}
                <div
                    className="relative z-10 mx-auto flex max-w-7xl flex-col items-center px-6 pt-[max(15vh,96px)] text-center will-change-transform"
                    style={{
                        opacity: `calc(1 - ${Q} * 1.6)`,
                        transform: `translateY(calc(${Q} * -120px)) scale(calc(1 - ${Q} * 0.08))`,
                    }}
                >
                    <h1 className="text-balance text-[clamp(48px,min(9.5vw,17vh),150px)] font-semibold leading-[0.92] tracking-[-0.055em] text-white">
                        <span className="pc-line block"><span style={{ animationDelay: "0.05s" }}>Plan less.</span></span>
                        <span className="pc-line block">
                            <span className="bg-gradient-to-r from-indigo-300 via-fuchsia-300 to-sky-300 bg-clip-text pb-2 text-transparent" style={{ animationDelay: "0.18s" }}>
                                Ship more.
                            </span>
                        </span>
                    </h1>
                    <p className="pc-rise mt-[min(2rem,3.5vh)] max-w-xl text-pretty text-lg leading-relaxed text-zinc-400 sm:text-xl" style={{ animationDelay: "0.4s" }}>
                        The project tool with an AI teammate that plans with you, learns from you, and never acts without asking.
                    </p>
                    <div className="pc-rise mt-[min(2.25rem,4vh)] flex flex-col items-center gap-3 sm:flex-row" style={{ animationDelay: "0.55s" }}>
                        <Link
                            href="/auth?mode=signup"
                            className="group inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[15px] font-semibold text-black transition hover:bg-zinc-200"
                        >
                            Start for free <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                        </Link>
                        <a href={github} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-medium text-zinc-300 transition hover:text-white">
                            <GitBranch className="h-4 w-4" /> View the source
                        </a>
                    </div>
                </div>

                {/* the product: tilted and low at first, flat and centred as you scroll */}
                <div
                    className="absolute inset-x-0 top-0 z-20 flex justify-center px-4 will-change-transform [perspective:1800px]"
                    style={{ transform: `translateY(calc(88vh - ${Q} * (88vh - max(14vh, 96px))))` }}
                >
                    <div
                        className="relative w-[min(1120px,94vw)] will-change-transform"
                        style={{
                            transform: `rotateX(calc((1 - ${Q}) * 32deg)) scale(calc(0.86 + ${Q} * 0.14))`,
                            transformOrigin: "50% 0%",
                        }}
                    >
                        <div className="pointer-events-none absolute -inset-16 rounded-[60px] bg-[radial-gradient(ellipse_at_center,rgba(99,102,241,0.4),transparent_65%)] blur-3xl" aria-hidden="true" />
                        <div className="relative rounded-[22px] bg-gradient-to-b from-white/25 via-white/[0.08] to-white/[0.02] p-px shadow-[0_60px_160px_-30px_rgba(99,102,241,0.55)]">
                            <div className="overflow-hidden rounded-[21px]">
                                <ProductMock bare />
                            </div>
                        </div>

                        {/* floating cards arrive at the end of the move */}
                        <div aria-hidden="true" style={{ opacity: `calc((${Q} - 0.75) * 4)` }}>
                            <div className="pc-float absolute -left-10 top-[22%] hidden w-64 rounded-2xl border border-white/10 bg-black/70 p-4 shadow-2xl backdrop-blur-xl lg:block xl:-left-24">
                                <div className="flex items-center gap-2 text-[11px] font-medium text-indigo-300">
                                    <Bot className="h-3.5 w-3.5" /> AI Teammate · proposal
                                </div>
                                <p className="mt-2 text-[13px] font-medium text-white">Break down “Checkout flow redesign”</p>
                                <ul className="mt-2.5 space-y-1.5">
                                    {["Audit funnel drop-off", "Single-page payment form", "Stripe test-mode wiring"].map((s) => (
                                        <li key={s} className="flex items-center gap-2 text-[12px] text-zinc-300">
                                            <Check className="h-3 w-3 text-indigo-300" /> {s}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            <div className="pc-float-slow absolute -right-8 top-[8%] hidden w-56 rounded-2xl border border-white/10 bg-black/70 p-4 shadow-2xl backdrop-blur-xl lg:block xl:-right-20">
                                <span className="flex items-center gap-2 text-[11px] font-medium text-emerald-300">
                                    <TrendingUp className="h-3.5 w-3.5" /> Delivery forecast
                                </span>
                                <div className="mt-2 flex items-baseline gap-2">
                                    <span className="text-3xl font-semibold tabular-nums text-white">91%</span>
                                    <span className="text-[12px] text-zinc-400">by Mar 1</span>
                                </div>
                            </div>
                            <div className="pc-float absolute -right-6 bottom-[12%] hidden w-64 rounded-2xl border border-white/10 bg-black/70 p-3.5 shadow-2xl backdrop-blur-xl md:block xl:-right-16">
                                <div className="flex items-start gap-2.5">
                                    <span className="pc-pulse-ring mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-500/25">
                                        <Bell className="h-3 w-3 text-indigo-200" />
                                    </span>
                                    <div>
                                        <p className="text-[12px] font-medium text-white">WEB-12 is at risk</p>
                                        <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">Due in 2 days, estimate says 4.</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* soft fade into the next section, so the glow never ends on a hard edge */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-40 bg-gradient-to-t from-black to-transparent" aria-hidden="true" />

                {/* scroll hint */}
                <div className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-[11px] uppercase tracking-[0.25em] text-zinc-600" style={{ opacity: `calc(1 - ${Q} * 4)` }} aria-hidden="true">
                    Scroll
                </div>
            </div>
        </section>
    );
}
