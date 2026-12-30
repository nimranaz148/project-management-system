import Link from "next/link";
import { ArrowRight, Check, KeyRound, Lock, Plus, Radar, ShieldCheck, Zap } from "lucide-react";
import { Logo } from "@/components/landing/Logo";
import { LandingNav } from "@/components/landing/LandingNav";
import { HeroScroll } from "@/components/landing/HeroScroll";
import { StoryScroll } from "@/components/landing/StoryScroll";
import { FeatureGallery } from "@/components/landing/FeatureGallery";
import { Architecture } from "@/components/landing/Architecture";
import { CountUp, Reveal, WordReveal } from "@/components/landing/motion";

const GITHUB = "https://github.com/nimranaz148/project-management-system";

// Real numbers from this codebase, not marketing
const NUMBERS = [
    { value: 39, suffix: "", label: "integration tests run on every pull request" },
    { value: 11, suffix: "", label: "MCP tools for Claude, Cursor and other assistants" },
    { value: 10, suffix: " min", label: "between the ambient AI's checks of every project" },
    { value: 2000, suffix: "", label: "simulations behind each delivery forecast" },
];

const ENGINEERING = [
    { icon: Lock, label: "httpOnly JWT with refresh-token rotation and reuse detection" },
    { icon: ShieldCheck, label: "Zod validation, rate limits, Helmet and NoSQL-injection guards" },
    { icon: KeyRound, label: "Private object storage with presigned, verified uploads" },
    { icon: Radar, label: "Monte Carlo delivery forecasts from real throughput" },
    { icon: Zap, label: "Provider fallback across Groq and Gemini, every call logged" },
    { icon: Check, label: "Integration tests and CI on every pull request" },
];

const FAQ = [
    ["Can the AI change my project on its own?", "No. The AI Teammate only proposes. Ambient duties prepare suggestions and wait in the AI Inbox. Your approval is tied to exactly the version you saw, so if the task changed in between, the action is refused."],
    ["How does it get better over time?", "Your edits and rejections become feedback. A periodic review turns repeated patterns into candidate lessons, which must pass evidence, policy and regression checks and then be approved by an admin. Every memory version can be rolled back."],
    ["How are delivery dates forecast?", "ProjectCamp replays your team's real weekly throughput 2,000 times (Monte Carlo) to give 50%, 85% and 95% finish dates and the chance of hitting a target date."],
    ["Which AI models does it use?", "Groq-hosted open models first, with Gemini as a fallback. If one provider is busy the next is tried automatically, and every call is logged with its latency."],
    ["Can I use it from Claude or Cursor?", "Yes. Create a personal token in Settings and add the MCP server URL. The assistant gets the same permissions you have, nothing more."],
];

export default function LandingPage() {
    return (
        <div className="min-h-screen bg-black text-zinc-100 antialiased selection:bg-indigo-500/30">
            <LandingNav github={GITHUB} />

            <HeroScroll github={GITHUB} />

            {/* ── Statement ── */}
            <section className="mx-auto max-w-6xl px-6">
                <WordReveal
                    text="Most tools track work. ProjectCamp helps you do it: an AI teammate that drafts the plan, learns how your team works, and always asks before it acts."
                    className="text-balance text-[clamp(32px,4.8vw,72px)] font-semibold leading-[1.08] tracking-[-0.04em] text-white"
                />
            </section>

            <StoryScroll />

            <FeatureGallery />

            {/* ── Numbers ── */}
            <section className="relative border-t border-white/[0.07] py-32">
                <div className="mx-auto max-w-7xl px-6">
                    <Reveal>
                        <h2 className="max-w-3xl text-balance text-[clamp(36px,4.6vw,68px)] font-semibold leading-[1] tracking-[-0.04em] text-white">
                            Real numbers. <span className="text-zinc-500">From the code, not a pitch deck.</span>
                        </h2>
                    </Reveal>
                    <div className="mt-20 grid gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
                        {NUMBERS.map((n, i) => (
                            <Reveal key={n.label} delay={i * 120} className="border-l border-white/10 pl-6">
                                <div className="bg-gradient-to-b from-white to-zinc-500 bg-clip-text text-[clamp(56px,6vw,96px)] font-semibold leading-none tracking-[-0.05em] text-transparent">
                                    <CountUp to={n.value} suffix={n.suffix} />
                                </div>
                                <p className="mt-4 max-w-[220px] text-[15px] leading-snug text-zinc-400">{n.label}</p>
                            </Reveal>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── Engineering ── */}
            <section id="engineering" className="border-t border-white/[0.07] py-32">
                <div className="mx-auto max-w-7xl px-6">
                    <Reveal>
                        <div className="text-sm font-medium text-zinc-500">Engineering</div>
                        <h2 className="mt-3 max-w-4xl text-balance text-[clamp(36px,4.6vw,68px)] font-semibold leading-[1] tracking-[-0.04em] text-white">
                            Built like production software. <span className="text-zinc-500">Because it is.</span>
                        </h2>
                    </Reveal>
                    <Reveal className="mt-16" delay={100}>
                        <Architecture />
                    </Reveal>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {ENGINEERING.map((e, i) => (
                            <Reveal key={e.label} delay={i * 60} className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
                                <e.icon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300" />
                                <span className="text-sm text-zinc-300">{e.label}</span>
                            </Reveal>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── FAQ ── */}
            <section className="border-t border-white/[0.07] py-32">
                <div className="mx-auto grid max-w-7xl gap-12 px-6 lg:grid-cols-[0.8fr_1.2fr]">
                    <Reveal>
                        <h2 className="text-[clamp(36px,4.2vw,60px)] font-semibold leading-[1] tracking-[-0.04em] text-white">Questions,<br />answered.</h2>
                        <p className="mt-5 max-w-sm text-zinc-400">How the AI behaves, and how the rest of the product works.</p>
                    </Reveal>
                    <Reveal delay={100} className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                        {FAQ.map(([q, a]) => (
                            <details key={q} className="group py-6 [&_summary::-webkit-details-marker]:hidden">
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-medium text-white">
                                    {q}
                                    <Plus className="h-5 w-5 shrink-0 text-zinc-500 transition duration-300 group-open:rotate-45" />
                                </summary>
                                <p className="mt-4 max-w-2xl leading-relaxed text-zinc-400">{a}</p>
                            </details>
                        ))}
                    </Reveal>
                </div>
            </section>

            {/* ── CTA ── */}
            <section className="relative overflow-hidden border-t border-white/[0.07] py-40">
                <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                    <div className="pc-aurora absolute left-1/2 top-1/2 h-[520px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_90deg,rgba(99,102,241,0.45),rgba(217,70,239,0.3),rgba(56,189,248,0.25),rgba(99,102,241,0.45))] opacity-50 blur-[130px]" />
                </div>
                <Reveal className="relative mx-auto max-w-6xl px-6 text-center">
                    <h2 className="text-balance text-[clamp(56px,10vw,160px)] font-semibold leading-[0.9] tracking-[-0.055em] text-white">
                        Ship <span className="bg-gradient-to-r from-indigo-300 via-fuchsia-300 to-sky-300 bg-clip-text text-transparent">calmer.</span>
                    </h2>
                    <p className="mx-auto mt-8 max-w-lg text-lg text-zinc-400">Create a project in seconds. Invite your team when you&apos;re ready.</p>
                    <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
                        <Link href="/auth?mode=signup" className="group inline-flex h-13 items-center gap-2 rounded-full bg-white px-8 py-3.5 text-[15px] font-semibold text-black transition hover:bg-zinc-200">
                            Get started free <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                        </Link>
                        <Link href="/auth" className="inline-flex items-center rounded-full px-6 py-3.5 text-[15px] font-medium text-zinc-300 transition hover:text-white">
                            Sign in
                        </Link>
                    </div>
                </Reveal>
            </section>

            {/* ── Footer ── */}
            <footer className="border-t border-white/[0.06]">
                <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 sm:grid-cols-[1.5fr_1fr_1fr]">
                    <div>
                        <Logo dark />
                        <p className="mt-4 max-w-xs text-sm leading-relaxed text-zinc-500">AI-native project management. Open source, built with Next.js, Express and MongoDB.</p>
                    </div>
                    <div>
                        <div className="text-xs font-medium uppercase tracking-widest text-zinc-600">Product</div>
                        <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
                            <li><a href="#features" className="hover:text-white">Features</a></li>
                            <li><a href="#ai" className="hover:text-white">AI teammate</a></li>
                            <li><a href="#engineering" className="hover:text-white">Engineering</a></li>
                        </ul>
                    </div>
                    <div>
                        <div className="text-xs font-medium uppercase tracking-widest text-zinc-600">Get started</div>
                        <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
                            <li><Link href="/auth?mode=signup" className="hover:text-white">Create an account</Link></li>
                            <li><Link href="/auth" className="hover:text-white">Sign in</Link></li>
                            <li><a href={GITHUB} target="_blank" rel="noreferrer" className="hover:text-white">GitHub</a></li>
                        </ul>
                    </div>
                </div>
                <div className="border-t border-white/[0.06]">
                    <p className="mx-auto max-w-6xl px-6 py-6 text-xs text-zinc-600">© {new Date().getFullYear()} ProjectCamp. Open source under MIT.</p>
                </div>
            </footer>
        </div>
    );
}
