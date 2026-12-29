import Link from "next/link";
import {
    ArrowRight, Bot, Brain, CalendarDays, Check, ChevronRight, GitBranch, Inbox, KanbanSquare, KeyRound, LineChart,
    Lock, Plug, Radar, ShieldCheck, Sparkles, Users, Zap,
} from "lucide-react";
import { Logo } from "@/components/landing/Logo";
import { ProductMock } from "@/components/landing/ProductMock";
import { LandingNav } from "@/components/landing/LandingNav";

const GITHUB = "https://github.com/nimranaz148/project-management-system";

const FEATURES = [
    { icon: KanbanSquare, title: "Board, List & Calendar", text: "Drag work across columns, sort it in a table, or reschedule it on a calendar. Positions persist and sync live." },
    { icon: GitBranch, title: "Issue keys & dependencies", text: "Every task gets a key like WEB-12. Blocked work can't be closed until what it depends on is done." },
    { icon: Users, title: "Real collaboration", text: "Comments with @mentions and reactions, typing indicators, presence and notifications that reach the right person." },
    { icon: LineChart, title: "Reports that answer questions", text: "Burndown, velocity, cycle time and workload per person, with an accessible table view for every chart." },
    { icon: ShieldCheck, title: "Roles & permissions", text: "Admins, project admins and members with fine-grained rights. Every request is checked inside its project." },
    { icon: Plug, title: "Works with Claude & Cursor", text: "A built-in MCP server lets AI assistants read and update your projects with your exact permissions." },
];

const AI = [
    {
        icon: Bot,
        tag: "AI Teammate",
        title: "Plans you can edit before anything changes",
        text: "Ask for a breakdown and get subtasks and acceptance criteria as a proposal. Apply it, edit it, or reject it with a reason.",
        points: ["Nothing changes until you apply", "Your edits become feedback"],
    },
    {
        icon: Brain,
        tag: "Self-improving",
        title: "It learns, but only behind a gate",
        text: "Repeated feedback turns into candidate lessons. Each needs evidence from two tasks, a policy check and a regression test, then an admin's approval.",
        points: ["Versioned memory with rollback", "The AI never approves itself"],
    },
    {
        icon: Inbox,
        tag: "Ambient worker",
        title: "Finds work nobody assigned",
        text: "Standing duties watch for stale tasks, deadline risk and unowned urgent work every 10 minutes, then ask before acting.",
        points: ["Approvals bound to what you saw", "Quiet hours respected"],
    },
];

const ENGINEERING = [
    { icon: Lock, label: "httpOnly JWT with refresh-token rotation and reuse detection" },
    { icon: ShieldCheck, label: "Zod validation, rate limits, Helmet and NoSQL-injection guards" },
    { icon: KeyRound, label: "Private object storage with presigned, verified uploads" },
    { icon: Radar, label: "Monte Carlo delivery forecasts from real throughput" },
    { icon: Zap, label: "Provider fallback across Groq and Gemini, every call logged" },
    { icon: Check, label: "Integration tests and CI on every pull request" },
];

export default function LandingPage() {
    return (
        <div className="min-h-screen bg-[#08090a] text-zinc-100 antialiased selection:bg-indigo-500/30">
            <LandingNav github={GITHUB} />

            {/* ── Hero ── */}
            <section className="relative overflow-hidden pt-36 sm:pt-44">
                <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,transparent,#08090a_85%),linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:auto,64px_64px,64px_64px]" />
                <div className="relative mx-auto max-w-6xl px-6 text-center">
                    <Link
                        href="#ai"
                        className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] py-1 pl-1 pr-3 text-xs text-zinc-300 transition hover:border-white/20"
                    >
                        <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 font-medium text-indigo-300">New</span>
                        An AI teammate that learns how your team works
                        <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
                    </Link>
                    <h1 className="mx-auto mt-8 max-w-4xl text-balance text-5xl font-semibold leading-[1.05] tracking-tight text-white sm:text-7xl">
                        Plan, track and ship work.
                        <span className="block bg-gradient-to-r from-zinc-400 via-zinc-200 to-zinc-500 bg-clip-text text-transparent">
                            With AI that asks first.
                        </span>
                    </h1>
                    <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-zinc-400">
                        ProjectCamp brings boards, reports and delivery forecasts together with an AI teammate that proposes plans,
                        learns from your edits and never acts without your approval.
                    </p>
                    <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
                        <Link
                            href="/auth?mode=signup"
                            className="inline-flex h-11 items-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
                        >
                            Start for free <ArrowRight className="h-4 w-4" />
                        </Link>
                        <a
                            href={GITHUB}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-5 text-sm font-medium text-zinc-200 transition hover:bg-white/[0.07]"
                        >
                            <GitBranch className="h-4 w-4" /> View the source
                        </a>
                    </div>
                    <p className="mt-4 text-xs text-zinc-500">Free to use · No credit card · Open source</p>
                </div>

                <div className="relative mt-20 px-6 pb-24">
                    <ProductMock />
                </div>
            </section>

            {/* ── Built with ── */}
            <section className="border-y border-white/[0.06] py-10">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-4 px-6 text-sm text-zinc-500">
                    <span className="text-xs uppercase tracking-widest text-zinc-600">Built with</span>
                    {["Next.js 16", "React 19", "Node.js & Express 5", "MongoDB", "Groq & Gemini", "Model Context Protocol", "Vercel"].map((t) => (
                        <span key={t} className="font-medium text-zinc-400">{t}</span>
                    ))}
                </div>
            </section>

            {/* ── Features ── */}
            <section id="features" className="mx-auto max-w-6xl px-6 py-28">
                <SectionHeading eyebrow="Product" title="Everything a team needs to ship" text="The fundamentals done properly, so the AI has something solid to stand on." />
                <div className="mt-16 grid gap-px overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-3">
                    {FEATURES.map((f) => (
                        <div key={f.title} className="bg-[#0b0c0f] p-7 transition hover:bg-[#0e0f13]">
                            <f.icon className="h-5 w-5 text-indigo-400" />
                            <h3 className="mt-5 text-[15px] font-semibold text-white">{f.title}</h3>
                            <p className="mt-2 text-sm leading-relaxed text-zinc-400">{f.text}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* ── AI ── */}
            <section id="ai" className="relative border-t border-white/[0.06] py-28">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.12),transparent_70%)]" />
                <div className="relative mx-auto max-w-6xl px-6">
                    <SectionHeading
                        eyebrow="AI-native"
                        title="An AI teammate you can actually trust"
                        text="Most AI features act first and apologise later. ProjectCamp's AI proposes, learns behind a tested gate, and asks before it acts."
                    />
                    <div className="mt-16 grid gap-5 lg:grid-cols-3">
                        {AI.map((a) => (
                            <div key={a.tag} className="flex flex-col rounded-xl border border-white/[0.07] bg-gradient-to-b from-white/[0.04] to-transparent p-7">
                                <div className="flex items-center gap-2 text-xs font-medium text-indigo-300">
                                    <a.icon className="h-4 w-4" /> {a.tag}
                                </div>
                                <h3 className="mt-5 text-lg font-semibold leading-snug text-white">{a.title}</h3>
                                <p className="mt-3 flex-1 text-sm leading-relaxed text-zinc-400">{a.text}</p>
                                <ul className="mt-6 space-y-2 border-t border-white/[0.06] pt-5">
                                    {a.points.map((p) => (
                                        <li key={p} className="flex items-center gap-2 text-sm text-zinc-300">
                                            <Check className="h-4 w-4 text-indigo-400" /> {p}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>

                    {/* the loop */}
                    <div className="mt-6 rounded-xl border border-white/[0.07] bg-[#0b0c0f] p-6 sm:p-8">
                        <div className="text-xs font-medium uppercase tracking-widest text-zinc-500">How the AI improves</div>
                        <ol className="mt-5 grid gap-4 sm:grid-cols-5">
                            {[
                                ["Feedback", "You apply, edit or reject a plan"],
                                ["Dream", "Every 10 min it looks for patterns"],
                                ["Gate", "Evidence, policy and regression checks"],
                                ["Approve", "An admin decides, never the AI"],
                                ["Memory", "Versioned, with one-click rollback"],
                            ].map(([t, d], i) => (
                                <li key={t} className="relative">
                                    <div className="flex items-center gap-2">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-indigo-400/30 bg-indigo-500/10 text-[11px] font-semibold text-indigo-300">
                                            {i + 1}
                                        </span>
                                        <span className="text-sm font-semibold text-white">{t}</span>
                                    </div>
                                    <p className="mt-2 text-xs leading-relaxed text-zinc-500">{d}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                </div>
            </section>

            {/* ── Views ── */}
            <section className="border-t border-white/[0.06] py-28">
                <div className="mx-auto grid max-w-6xl items-center gap-14 px-6 lg:grid-cols-2">
                    <div>
                        <SectionHeading align="left" eyebrow="Forecasting" title="Know when you'll ship, not just what's left" text="ProjectCamp replays your team's real weekly throughput thousands of times to give you a range of likely finish dates, and the chance of hitting the date you promised." />
                        <ul className="mt-8 space-y-3 text-sm text-zinc-300">
                            {["50%, 85% and 95% finish dates", "Chance of hitting any target date", "Estimates that learn each person's pace"].map((p) => (
                                <li key={p} className="flex items-center gap-2.5">
                                    <Check className="h-4 w-4 text-indigo-400" /> {p}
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
                    <SectionHeading eyebrow="Engineering" title="Built like production software" text="Secure by default, tested on every change, and honest about what the AI did." />
                    <div className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {ENGINEERING.map((e) => (
                            <div key={e.label} className="flex items-start gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
                                <e.icon className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                                <span className="text-sm text-zinc-300">{e.label}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── CTA ── */}
            <section className="border-t border-white/[0.06] py-28">
                <div className="mx-auto max-w-3xl px-6 text-center">
                    <h2 className="text-balance text-4xl font-semibold tracking-tight text-white sm:text-5xl">Give your team a calmer way to ship.</h2>
                    <p className="mt-5 text-lg text-zinc-400">Create a project in seconds. Invite your team when you&apos;re ready.</p>
                    <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
                        <Link href="/auth?mode=signup" className="inline-flex h-11 items-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200">
                            Get started <ArrowRight className="h-4 w-4" />
                        </Link>
                        <Link href="/auth" className="inline-flex h-11 items-center rounded-lg px-5 text-sm font-medium text-zinc-300 transition hover:text-white">
                            Sign in
                        </Link>
                    </div>
                </div>
            </section>

            {/* ── Footer ── */}
            <footer className="border-t border-white/[0.06]">
                <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 py-10 sm:flex-row sm:items-center">
                    <Logo dark />
                    <div className="flex flex-wrap gap-6 text-sm text-zinc-500">
                        <a href="#features" className="hover:text-zinc-300">Features</a>
                        <a href="#ai" className="hover:text-zinc-300">AI</a>
                        <a href="#engineering" className="hover:text-zinc-300">Engineering</a>
                        <a href={GITHUB} target="_blank" rel="noreferrer" className="hover:text-zinc-300">GitHub</a>
                    </div>
                    <p className="text-xs text-zinc-600">© {new Date().getFullYear()} ProjectCamp. Open source under MIT.</p>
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
        <div className="rounded-xl border border-white/10 bg-[#0d0e12] p-6 shadow-2xl shadow-black/40">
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
