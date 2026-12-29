import Link from "next/link";
import { ArrowRight, CalendarDays, Check, ChevronDown, ChevronRight, GitBranch, KeyRound, Lock, Radar, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { Logo } from "@/components/landing/Logo";
import { LandingNav } from "@/components/landing/LandingNav";
import { HeroVisual } from "@/components/landing/HeroVisual";
import { Bento } from "@/components/landing/Bento";
import { AIDemo } from "@/components/landing/AIDemo";
import { Architecture } from "@/components/landing/Architecture";

const GITHUB = "https://github.com/nimranaz148/project-management-system";

const STACK = ["Next.js 16", "React 19", "TypeScript", "Tailwind CSS v4", "Node.js", "Express 5", "MongoDB Atlas", "Zod", "Groq", "Gemini", "Model Context Protocol", "Backblaze B2", "Vercel", "GitHub Actions"];

// Real numbers from this codebase, not marketing
const STATS = [
    { value: "39", label: "integration tests on every PR" },
    { value: "11", label: "MCP tools for Claude and Cursor" },
    { value: "10 min", label: "between ambient AI checks" },
    { value: "2,000", label: "simulations per delivery forecast" },
];

const LOOP = [
    ["Feedback", "You apply, edit or reject a plan"],
    ["Dream", "Every 10 min it looks for patterns"],
    ["Gate", "Evidence, policy and regression checks"],
    ["Approve", "An admin decides, never the AI"],
    ["Memory", "Versioned, with one-click rollback"],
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
        <div className="min-h-screen overflow-x-hidden bg-[#07080a] text-zinc-100 antialiased selection:bg-indigo-500/30">
            <LandingNav github={GITHUB} />

            {/* ── Hero ── */}
            <section className="relative pt-36 sm:pt-44">
                <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                    <div className="pc-aurora absolute left-1/2 top-[-10%] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[conic-gradient(from_180deg_at_50%_50%,rgba(99,102,241,0.35),rgba(168,85,247,0.25),rgba(56,189,248,0.2),rgba(99,102,241,0.35))] opacity-60 blur-[110px]" />
                    <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
                </div>

                <div className="relative mx-auto max-w-6xl px-6 text-center">
                    <Link
                        href="#ai"
                        className="pc-rise mx-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3 text-xs text-zinc-300 backdrop-blur transition hover:border-white/25"
                    >
                        <span className="rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-2 py-0.5 font-medium text-white">New</span>
                        An AI teammate that learns how your team works
                        <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
                    </Link>
                    <h1 className="pc-rise mx-auto mt-8 max-w-5xl text-balance text-5xl font-semibold leading-[1.02] tracking-[-0.04em] text-white sm:text-7xl lg:text-[84px]" style={{ animationDelay: "0.08s" }}>
                        Plan, track and ship work.{" "}
                        <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-sky-300 bg-clip-text text-transparent">With AI that asks first.</span>
                    </h1>
                    <p className="pc-rise mx-auto mt-7 max-w-2xl text-pretty text-lg leading-relaxed text-zinc-400 sm:text-xl" style={{ animationDelay: "0.16s" }}>
                        Boards, reports and delivery forecasts, with an AI teammate that proposes plans, learns from your edits and never acts without your approval.
                    </p>
                    <div className="pc-rise mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row" style={{ animationDelay: "0.24s" }}>
                        <Link
                            href="/auth?mode=signup"
                            className="group inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-zinc-950 shadow-[0_0_0_1px_rgba(255,255,255,0.1),0_8px_30px_rgba(99,102,241,0.35)] transition hover:bg-zinc-100"
                        >
                            Start for free <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                        </Link>
                        <a
                            href={GITHUB}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-6 text-sm font-medium text-zinc-200 backdrop-blur transition hover:bg-white/[0.08]"
                        >
                            <GitBranch className="h-4 w-4" /> View the source
                        </a>
                    </div>
                    <p className="mt-5 text-xs text-zinc-500">Free to use · No credit card · Open source</p>
                </div>

                <div className="relative mt-20 px-6 pb-28">
                    <HeroVisual />
                </div>
            </section>

            {/* ── Stack marquee ── */}
            <section className="relative border-y border-white/[0.06] bg-white/[0.01] py-7" aria-label="Built with">
                <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
                    <div className="pc-marquee flex w-max gap-12 pr-12">
                        {[...STACK, ...STACK].map((t, i) => (
                            <span key={i} className="whitespace-nowrap text-sm font-medium text-zinc-500" aria-hidden={i >= STACK.length}>
                                {t}
                            </span>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── Stats ── */}
            <section className="mx-auto max-w-6xl px-6 py-20">
                <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.07] lg:grid-cols-4">
                    {STATS.map((s) => (
                        <div key={s.label} className="bg-[#09090c] px-6 py-8">
                            <div className="bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-4xl font-semibold tracking-tight text-transparent sm:text-5xl">{s.value}</div>
                            <div className="mt-2 text-sm text-zinc-500">{s.label}</div>
                        </div>
                    ))}
                </div>
            </section>

            {/* ── Features (bento) ── */}
            <section id="features" className="mx-auto max-w-6xl px-6 pb-28 pt-8">
                <SectionHeading eyebrow="Product" title="Everything a team needs to ship" text="The fundamentals done properly, so the AI has something solid to stand on." />
                <div className="mt-14">
                    <Bento />
                </div>
            </section>

            {/* ── AI ── */}
            <section id="ai" className="relative border-t border-white/[0.06] py-28">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[480px] bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.16),transparent_70%)]" aria-hidden="true" />
                <div className="relative mx-auto max-w-6xl px-6">
                    <SectionHeading
                        eyebrow="AI-native"
                        title="An AI teammate you can actually trust"
                        text="Most AI features act first and apologise later. ProjectCamp's AI proposes, learns behind a tested gate, and asks before it acts."
                    />
                    <div className="mt-16">
                        <AIDemo />
                    </div>

                    {/* the improvement loop */}
                    <div className="mt-16 rounded-2xl border border-white/[0.07] bg-[#0a0b0e] p-6 sm:p-8">
                        <div className="flex items-center justify-between">
                            <div className="text-xs font-medium uppercase tracking-widest text-zinc-500">How the AI improves</div>
                            <div className="text-xs text-zinc-600">Runs on a 10-minute tick</div>
                        </div>
                        <ol className="relative mt-8 grid gap-6 sm:grid-cols-5">
                            <div className="pointer-events-none absolute left-[10%] right-[10%] top-4 hidden h-px overflow-hidden bg-white/10 sm:block" aria-hidden="true">
                                <div className="pc-beam h-px w-1/4 bg-gradient-to-r from-transparent via-indigo-400 to-transparent" />
                            </div>
                            {LOOP.map(([t, d], i) => (
                                <li key={t} className="relative text-center">
                                    <span className="relative mx-auto flex h-8 w-8 items-center justify-center rounded-full border border-indigo-400/40 bg-[#111325] text-xs font-semibold text-indigo-200 shadow-[0_0_20px_rgba(99,102,241,0.35)]">
                                        {i + 1}
                                    </span>
                                    <div className="mt-3 text-sm font-semibold text-white">{t}</div>
                                    <p className="mx-auto mt-1 max-w-[180px] text-xs leading-relaxed text-zinc-500">{d}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                </div>
            </section>

            {/* ── Forecasting ── */}
            <section className="border-t border-white/[0.06] py-28">
                <div className="mx-auto grid max-w-6xl items-center gap-14 px-6 lg:grid-cols-2">
                    <div>
                        <SectionHeading align="left" eyebrow="Forecasting" title="Know when you'll ship, not just what's left" text="ProjectCamp replays your team's real weekly throughput thousands of times to give you a range of likely finish dates, and the chance of hitting the date you promised." />
                        <ul className="mt-8 space-y-3 text-sm text-zinc-300">
                            {["50%, 85% and 95% finish dates", "Chance of hitting any target date", "Estimates that learn each person's pace"].map((p) => (
                                <li key={p} className="flex items-center gap-2.5">
                                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500/15"><Check className="h-3 w-3 text-indigo-300" /></span> {p}
                                </li>
                            ))}
                        </ul>
                    </div>
                    <ForecastCard />
                </div>
            </section>

            {/* ── Engineering ── */}
            <section id="engineering" className="border-t border-white/[0.06] py-28">
                <div className="mx-auto max-w-6xl px-6">
                    <SectionHeading eyebrow="Engineering" title="Built like production software" text="Serverless API, managed data and storage, and an AI layer with fallbacks. Secure by default and tested on every change." />
                    <div className="mt-14">
                        <Architecture />
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {ENGINEERING.map((e) => (
                            <div key={e.label} className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                                <e.icon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300" />
                                <span className="text-sm text-zinc-300">{e.label}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── FAQ ── */}
            <section className="border-t border-white/[0.06] py-28">
                <div className="mx-auto max-w-3xl px-6">
                    <SectionHeading eyebrow="FAQ" title="Questions, answered" text="How the AI behaves, and how the rest of the product works." />
                    <div className="mt-12 divide-y divide-white/[0.07] rounded-2xl border border-white/[0.07] bg-white/[0.015]">
                        {FAQ.map(([q, a]) => (
                            <details key={q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium text-white">
                                    {q}
                                    <ChevronDown className="h-4 w-4 shrink-0 text-zinc-500 transition group-open:rotate-180" />
                                </summary>
                                <p className="mt-3 text-sm leading-relaxed text-zinc-400">{a}</p>
                            </details>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── CTA ── */}
            <section className="relative overflow-hidden border-t border-white/[0.06] py-32">
                <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                    <div className="pc-aurora absolute left-1/2 top-1/2 h-[420px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_90deg,rgba(99,102,241,0.35),rgba(168,85,247,0.25),rgba(56,189,248,0.2),rgba(99,102,241,0.35))] opacity-50 blur-[120px]" />
                </div>
                <div className="relative mx-auto max-w-3xl px-6 text-center">
                    <h2 className="text-balance text-4xl font-semibold tracking-[-0.03em] text-white sm:text-6xl">Give your team a calmer way to ship.</h2>
                    <p className="mt-6 text-lg text-zinc-400">Create a project in seconds. Invite your team when you&apos;re ready.</p>
                    <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
                        <Link href="/auth?mode=signup" className="group inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-zinc-950 shadow-[0_8px_30px_rgba(99,102,241,0.35)] transition hover:bg-zinc-100">
                            Get started <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                        </Link>
                        <Link href="/auth" className="inline-flex h-12 items-center rounded-xl px-6 text-sm font-medium text-zinc-300 transition hover:text-white">
                            Sign in
                        </Link>
                    </div>
                </div>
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

function SectionHeading({ eyebrow, title, text, align = "center" }: { eyebrow: string; title: string; text: string; align?: "center" | "left" }) {
    return (
        <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-xl"}>
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-indigo-300" style={{ justifyContent: align === "center" ? "center" : "flex-start" }}>
                <Sparkles className="h-3.5 w-3.5" /> {eyebrow}
            </div>
            <h2 className="mt-4 text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h2>
            <p className="mt-4 text-pretty text-base leading-relaxed text-zinc-400">{text}</p>
        </div>
    );
}

/** Static illustration of the Reports forecast panel. */
function ForecastCard() {
    const bars = [4, 9, 18, 26, 21, 13, 6, 3];
    const max = Math.max(...bars);
    return (
        <div className="rounded-xl border border-white/10 bg-[#0d0e12] p-6 shadow-[0_30px_80px_-20px_rgba(79,70,229,0.35)]">
            <div className="flex items-center justify-between">
                <div>
                    <div className="text-sm font-semibold text-white">When will Website Redesign be done?</div>
                    <div className="mt-1 text-xs text-zinc-500">2,000 simulations · last 8 weeks of throughput</div>
                </div>
                <CalendarDays className="h-4 w-4 text-zinc-500" />
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3">
                {[
                    ["50% likely", "Feb 14"],
                    ["85% likely", "Feb 26"],
                    ["By Mar 1", "91%"],
                ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                        <div className="text-[11px] text-zinc-500">{k}</div>
                        <div className="mt-1 text-lg font-semibold tabular-nums text-white">{v}</div>
                    </div>
                ))}
            </div>
            <div className="mt-6 flex h-32 items-end gap-2" aria-hidden="true">
                {bars.map((b, i) => (
                    <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                        <div className="w-full flex-none rounded-t bg-indigo-500/80" style={{ height: `${Math.round((b / max) * 85)}%` }} />
                        <span className="text-[10px] text-zinc-600">W{i + 1}</span>
                    </div>
                ))}
            </div>
            <p className="mt-4 text-[11px] text-zinc-600">Illustration · finish-week probability</p>
        </div>
    );
}
