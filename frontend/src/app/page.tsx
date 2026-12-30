import Link from "next/link";
import {
    ArrowRight, AtSign, Check, GitBranch, KanbanSquare, KeyRound, LineChart, Lock, Plug, Plus, Radar, Search, ShieldCheck, Zap,
} from "lucide-react";
import { Logo } from "@/components/landing/Logo";
import { LandingNav } from "@/components/landing/LandingNav";
import { BoardShot } from "@/components/landing/BoardShot";
import { AIDemo } from "@/components/landing/AIDemo";
import { ForecastCard } from "@/components/landing/ForecastCard";
import { Architecture } from "@/components/landing/Architecture";
import { CountUp, Reveal } from "@/components/landing/motion";

const GITHUB = "https://github.com/nimranaz148/project-management-system";

const FEATURES = [
    { icon: KanbanSquare, title: "Board, list and calendar", text: "Drag work across columns, sort it in a table or reschedule it on a calendar. Order is saved for everyone." },
    { icon: Search, title: "Keyboard first", text: "Ctrl K finds any task by title or by its key, like WEB-12, across every project you belong to." },
    { icon: GitBranch, title: "Keys and dependencies", text: "Every task gets a key. Blocked work can't be closed until the work it depends on is done." },
    { icon: AtSign, title: "Comments and mentions", text: "Threads with @mentions and reactions, presence, and notifications that reach the right person." },
    { icon: LineChart, title: "Reports", text: "Burndown, velocity, cycle time and workload per person, each with a table view." },
    { icon: Plug, title: "Claude and Cursor (MCP)", text: "A built-in MCP server lets AI assistants read and update your projects with your exact permissions." },
];

// Real numbers from this codebase
const NUMBERS = [
    { value: 39, suffix: "", label: "integration tests on every pull request" },
    { value: 11, suffix: "", label: "MCP tools for AI assistants" },
    { value: 10, suffix: " min", label: "between the AI's checks of each project" },
    { value: 2000, suffix: "", label: "simulations behind every forecast" },
];

const ENGINEERING = [
    { icon: Lock, label: "httpOnly JWT with refresh-token rotation and reuse detection" },
    { icon: ShieldCheck, label: "Zod validation, rate limits, Helmet and NoSQL-injection guards" },
    { icon: KeyRound, label: "Private object storage with presigned, verified uploads" },
    { icon: Radar, label: "Monte Carlo delivery forecasts from real throughput" },
    { icon: Zap, label: "LLM provider fallback, every call logged with latency" },
    { icon: Check, label: "Integration tests and CI on every pull request" },
];

const FAQ = [
    ["Can the AI change my project on its own?", "No. The AI Teammate only proposes. Ambient duties prepare suggestions and wait in the AI Inbox, and your approval is tied to exactly the version you saw. If the task changed in between, the action is refused."],
    ["How does it get better over time?", "Your edits and rejections become feedback. A periodic review turns repeated patterns into candidate lessons, which must pass evidence, policy and regression checks and then be approved by an admin. Every memory version can be rolled back."],
    ["How are delivery dates forecast?", "ProjectCamp replays your team's real weekly throughput 2,000 times to give 50%, 85% and 95% finish dates, and the chance of hitting a target date."],
    ["Which AI models does it use?", "Groq-hosted open models first, with Gemini as a fallback. If one provider is busy the next is tried automatically, and every call is logged."],
    ["Can I use it from Claude or Cursor?", "Yes. Create a personal token in Settings and add the MCP server URL. The assistant gets the same permissions you have, nothing more."],
];

function Eyebrow({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
    return <div className={`font-mono text-[12px] uppercase tracking-wider ${dark ? "text-blue-400" : "text-blue-700"}`}>{children}</div>;
}

export default function LandingPage() {
    return (
        <div className="min-h-screen bg-white text-neutral-900 antialiased selection:bg-blue-100">
            <LandingNav github={GITHUB} />

            {/* ── Hero ── */}
            <section className="mx-auto max-w-7xl px-6 pt-32 sm:pt-40">
                <Reveal>
                    <Eyebrow>Project management with an AI teammate</Eyebrow>
                    <h1 className="mt-5 max-w-4xl text-balance text-[clamp(44px,6.4vw,84px)] font-semibold leading-[1.02] tracking-[-0.035em]">
                        Plan the work. Ship it on time.
                    </h1>
                    <p className="mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-neutral-600 sm:text-xl">
                        Boards, reports and delivery forecasts, with an AI teammate that drafts plans, watches deadlines and always asks before it changes anything.
                    </p>
                    <div className="mt-9 flex flex-wrap items-center gap-3">
                        <Link href="/auth?mode=signup" className="inline-flex h-11 items-center gap-2 rounded-md bg-neutral-900 px-5 text-[15px] font-medium text-white transition hover:bg-neutral-700">
                            Start for free <ArrowRight className="h-4 w-4" />
                        </Link>
                        <a href={GITHUB} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-md border border-neutral-300 px-5 text-[15px] font-medium text-neutral-800 transition hover:border-neutral-400 hover:bg-neutral-50">
                            <GitBranch className="h-4 w-4" /> View the source
                        </a>
                    </div>
                    <p className="mt-4 text-sm text-neutral-500">Free to use. No credit card. Open source.</p>
                </Reveal>

                <Reveal delay={150} className="mt-16">
                    <div className="rounded-2xl bg-[#ebe8e2] p-3 sm:p-8 lg:p-12">
                        <BoardShot />
                    </div>
                </Reveal>
            </section>

            {/* ── Built with ── */}
            <section className="mx-auto max-w-7xl px-6 py-14">
                <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-y border-neutral-200 py-6 text-sm text-neutral-500">
                    <span className="font-mono text-[12px] uppercase tracking-wider text-neutral-400">Built with</span>
                    {["Next.js", "React", "TypeScript", "Node.js", "Express", "MongoDB", "Groq", "Gemini", "MCP", "Vercel"].map((t) => (
                        <span key={t} className="font-medium text-neutral-700">{t}</span>
                    ))}
                </div>
            </section>

            {/* ── Features ── */}
            <section id="features" className="mx-auto max-w-7xl px-6 pb-28 pt-8">
                <Reveal className="grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-end">
                    <div>
                        <Eyebrow>Product</Eyebrow>
                        <h2 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">Everything a team needs to ship.</h2>
                    </div>
                    <p className="max-w-lg text-lg leading-relaxed text-neutral-600 lg:justify-self-end">
                        The fundamentals done properly, so the AI has something solid to stand on.
                    </p>
                </Reveal>
                <div className="mt-14 grid border-l border-t border-neutral-200 sm:grid-cols-2 lg:grid-cols-3">
                    {FEATURES.map((f, i) => (
                        <Reveal key={f.title} delay={i * 60} className="border-b border-r border-neutral-200 p-8">
                            <span className="flex h-9 w-9 items-center justify-center rounded-md border border-neutral-200">
                                <f.icon className="h-4 w-4 text-neutral-800" />
                            </span>
                            <h3 className="mt-6 text-[17px] font-semibold">{f.title}</h3>
                            <p className="mt-2 leading-relaxed text-neutral-600">{f.text}</p>
                        </Reveal>
                    ))}
                </div>
            </section>

            {/* ── AI (dark band) ── */}
            <section id="ai" className="bg-[#0f0f10] py-28 text-white">
                <div className="mx-auto max-w-7xl px-6">
                    <Reveal className="max-w-3xl">
                        <Eyebrow dark>AI teammate</Eyebrow>
                        <h2 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">An AI that asks before it acts.</h2>
                        <p className="mt-5 text-lg leading-relaxed text-neutral-400">
                            It proposes plans you can edit, learns from your feedback behind a tested gate, and watches your projects every ten minutes.
                        </p>
                    </Reveal>
                    <Reveal delay={120} className="mt-16">
                        <AIDemo />
                    </Reveal>
                </div>
            </section>

            {/* ── Forecasting ── */}
            <section className="mx-auto grid max-w-7xl items-center gap-14 px-6 py-28 lg:grid-cols-2">
                <Reveal>
                    <Eyebrow>Forecasting</Eyebrow>
                    <h2 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">Know when you&apos;ll ship.</h2>
                    <p className="mt-5 max-w-lg text-lg leading-relaxed text-neutral-600">
                        ProjectCamp replays your team&apos;s real weekly throughput thousands of times and gives you a range of finish dates, not a guess.
                    </p>
                    <ul className="mt-8 space-y-3 text-neutral-700">
                        {["50%, 85% and 95% finish dates", "The chance of hitting any target date", "Estimates that learn each person's pace"].map((p) => (
                            <li key={p} className="flex items-center gap-3">
                                <Check className="h-4 w-4 text-neutral-900" /> {p}
                            </li>
                        ))}
                    </ul>
                </Reveal>
                <Reveal delay={120}>
                    <ForecastCard />
                </Reveal>
            </section>

            {/* ── Numbers ── */}
            <section className="border-y border-neutral-200">
                <div className="mx-auto grid max-w-7xl sm:grid-cols-2 lg:grid-cols-4">
                    {NUMBERS.map((n, i) => (
                        <Reveal key={n.label} delay={i * 80} className="border-neutral-200 px-6 py-12 lg:[&:not(:last-child)]:border-r">
                            <div className="text-5xl font-semibold tracking-[-0.04em]">
                                <CountUp to={n.value} suffix={n.suffix} />
                            </div>
                            <p className="mt-3 max-w-[220px] text-neutral-600">{n.label}</p>
                        </Reveal>
                    ))}
                </div>
            </section>

            {/* ── Engineering ── */}
            <section id="engineering" className="mx-auto max-w-7xl px-6 py-28">
                <Reveal className="max-w-3xl">
                    <Eyebrow>Engineering</Eyebrow>
                    <h2 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">Built like production software.</h2>
                    <p className="mt-5 text-lg leading-relaxed text-neutral-600">A serverless API, managed data and storage, and an AI layer with fallbacks. Tested on every change.</p>
                </Reveal>
                <Reveal delay={100} className="mt-14">
                    <Architecture />
                </Reveal>
                <div className="mt-4 grid gap-px overflow-hidden rounded-xl border border-neutral-200 bg-neutral-200 sm:grid-cols-2 lg:grid-cols-3">
                    {ENGINEERING.map((e) => (
                        <div key={e.label} className="flex items-start gap-3 bg-white p-5">
                            <e.icon className="mt-0.5 h-4 w-4 shrink-0 text-neutral-700" />
                            <span className="text-[15px] text-neutral-700">{e.label}</span>
                        </div>
                    ))}
                </div>
            </section>

            {/* ── FAQ ── */}
            <section className="border-t border-neutral-200">
                <div className="mx-auto grid max-w-7xl gap-12 px-6 py-28 lg:grid-cols-[0.8fr_1.2fr]">
                    <Reveal>
                        <Eyebrow>FAQ</Eyebrow>
                        <h2 className="mt-4 text-4xl font-semibold tracking-[-0.03em]">Questions, answered.</h2>
                    </Reveal>
                    <Reveal delay={100} className="divide-y divide-neutral-200 border-y border-neutral-200">
                        {FAQ.map(([q, a]) => (
                            <details key={q} className="group py-6 [&_summary::-webkit-details-marker]:hidden">
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-medium">
                                    {q}
                                    <Plus className="h-5 w-5 shrink-0 text-neutral-500 transition duration-200 group-open:rotate-45" />
                                </summary>
                                <p className="mt-4 max-w-2xl leading-relaxed text-neutral-600">{a}</p>
                            </details>
                        ))}
                    </Reveal>
                </div>
            </section>

            {/* ── CTA ── */}
            <section className="mx-auto max-w-7xl px-6 pb-28">
                <Reveal className="rounded-2xl bg-[#0f0f10] px-8 py-16 text-white sm:px-14 sm:py-20">
                    <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
                        <div>
                            <h2 className="text-balance text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">Start your first project today.</h2>
                            <p className="mt-4 max-w-xl text-lg text-neutral-400">Create a project in seconds. Invite your team when you&apos;re ready.</p>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <Link href="/auth?mode=signup" className="inline-flex h-11 items-center gap-2 rounded-md bg-white px-5 text-[15px] font-medium text-neutral-900 transition hover:bg-neutral-200">
                                Get started <ArrowRight className="h-4 w-4" />
                            </Link>
                            <Link href="/auth" className="inline-flex h-11 items-center rounded-md border border-white/20 px-5 text-[15px] font-medium text-white transition hover:bg-white/10">
                                Sign in
                            </Link>
                        </div>
                    </div>
                </Reveal>
            </section>

            {/* ── Footer ── */}
            <footer className="border-t border-neutral-200">
                <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 sm:grid-cols-[1.5fr_1fr_1fr]">
                    <div>
                        <Logo />
                        <p className="mt-4 max-w-xs text-sm leading-relaxed text-neutral-500">Project management with an AI teammate. Open source, built with Next.js, Express and MongoDB.</p>
                    </div>
                    <div>
                        <div className="font-mono text-[12px] uppercase tracking-wider text-neutral-400">Product</div>
                        <ul className="mt-4 space-y-2.5 text-sm text-neutral-600">
                            <li><a href="#features" className="hover:text-neutral-900">Features</a></li>
                            <li><a href="#ai" className="hover:text-neutral-900">AI teammate</a></li>
                            <li><a href="#engineering" className="hover:text-neutral-900">Engineering</a></li>
                        </ul>
                    </div>
                    <div>
                        <div className="font-mono text-[12px] uppercase tracking-wider text-neutral-400">Get started</div>
                        <ul className="mt-4 space-y-2.5 text-sm text-neutral-600">
                            <li><Link href="/auth?mode=signup" className="hover:text-neutral-900">Create an account</Link></li>
                            <li><Link href="/auth" className="hover:text-neutral-900">Sign in</Link></li>
                            <li><a href={GITHUB} target="_blank" rel="noreferrer" className="hover:text-neutral-900">GitHub</a></li>
                        </ul>
                    </div>
                </div>
                <div className="border-t border-neutral-200">
                    <p className="mx-auto max-w-7xl px-6 py-6 text-xs text-neutral-500">© {new Date().getFullYear()} ProjectCamp. Open source under MIT.</p>
                </div>
            </footer>
        </div>
    );
}
