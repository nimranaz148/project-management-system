import Link from "next/link";
import { ArrowRight, Check, KeyRound, Lock, Plus, Radar, ShieldCheck, Zap } from "lucide-react";
import { Logo } from "@/components/landing/Logo";
import { LandingNav } from "@/components/landing/LandingNav";
import { AppShot } from "@/components/landing/AppShot";
import { Panels, Principle, PRINCIPLES, Trio } from "@/components/landing/Showcase";
import { Architecture } from "@/components/landing/Architecture";
import { CountUp, Reveal } from "@/components/landing/motion";

const GITHUB = "https://github.com/nimranaz148/project-management-system";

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

function SectionHead({ title, sub, light = false }: { title: string; sub: string; light?: boolean }) {
    return (
        <h2 className={`max-w-3xl text-balance text-[clamp(32px,4vw,52px)] font-medium leading-[1.05] tracking-[-0.035em] ${light ? "text-black" : "text-white"}`}>
            {title} <span className={light ? "text-neutral-500" : "text-[#6c6d75]"}>{sub}</span>
        </h2>
    );
}

export default function LandingPage() {
    return (
        <div className="min-h-screen bg-[#08090a] text-white antialiased selection:bg-white/20">
            <LandingNav github={GITHUB} />

            {/* ── Hero ── */}
            <section className="relative mx-auto max-w-7xl px-6 pt-36 sm:pt-44">
                <Reveal>
                    <h1 className="max-w-5xl text-balance text-[clamp(44px,6.6vw,92px)] font-medium leading-[0.98] tracking-[-0.045em]">
                        Plan and ship work, <span className="text-[#6c6d75]">with an AI teammate that asks first.</span>
                    </h1>
                    <div className="mt-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
                        <p className="max-w-md text-[17px] leading-relaxed text-[#9a9ba3]">
                            Boards, reports and honest delivery forecasts. The AI drafts plans, watches deadlines and learns from your edits, and never changes
                            anything without your yes.
                        </p>
                        <div className="flex items-center gap-3">
                            <Link href="/auth?mode=signup" className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[14.5px] font-medium text-black transition hover:bg-neutral-200">
                                Start for free
                            </Link>
                            <a href={GITHUB} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[14.5px] font-medium text-[#d0d1d6] transition hover:text-white">
                                View the source <ArrowRight className="h-4 w-4" />
                            </a>
                        </div>
                    </div>
                </Reveal>
            </section>

            <section className="relative mx-auto mt-16 max-w-[1320px] px-4 sm:mt-20 sm:px-6">
                <Reveal delay={150}>
                    <AppShot />
                </Reveal>
            </section>

            {/* ── Built with ── */}
            <section className="mx-auto max-w-7xl px-6 pb-8 pt-4">
                <div className="flex flex-wrap items-center gap-x-10 gap-y-3 text-[13.5px] text-[#6c6d75]">
                    <span className="font-mono text-[11.5px] uppercase tracking-wider">Built with</span>
                    {["Next.js", "React", "TypeScript", "Express", "MongoDB", "Groq", "Gemini", "MCP", "Vercel"].map((t) => (
                        <span key={t} className="font-medium text-[#9a9ba3]">{t}</span>
                    ))}
                </div>
            </section>

            {/* ── AI trio ── */}
            <section id="ai" className="mx-auto max-w-7xl px-6 py-28">
                <Reveal>
                    <SectionHead title="An AI that works beside you." sub="It proposes, watches and learns, and you stay in charge." />
                </Reveal>
                <Reveal delay={120} className="mt-14">
                    <Trio />
                </Reveal>
            </section>

            {/* ── Product panels ── */}
            <section id="features" className="mx-auto max-w-7xl px-6 pb-28">
                <Reveal>
                    <SectionHead title="Everything a team needs." sub="Built properly, so the AI has something solid to stand on." />
                </Reveal>
                <Reveal delay={120} className="mt-14">
                    <Panels />
                </Reveal>
            </section>

            {/* ── Principles ── */}
            <section className="mx-auto max-w-7xl px-6 pb-28">
                <Reveal>
                    <SectionHead title="How the AI behaves." sub="Three rules it is built around." />
                </Reveal>
                <div className="mt-14 grid gap-4 lg:grid-cols-3">
                    {PRINCIPLES.map((p, i) => (
                        <Reveal key={p.quote} delay={i * 100} className="flex">
                            <Principle {...p} light={i === 0} />
                        </Reveal>
                    ))}
                </div>
            </section>

            {/* ── Numbers ── */}
            <section className="border-y border-white/[0.07]">
                <div className="mx-auto grid max-w-7xl sm:grid-cols-2 lg:grid-cols-4">
                    {NUMBERS.map((n, i) => (
                        <Reveal key={n.label} delay={i * 80} className="border-white/[0.07] px-6 py-14 lg:[&:not(:last-child)]:border-r">
                            <div className="text-[56px] font-medium leading-none tracking-[-0.05em]">
                                <CountUp to={n.value} suffix={n.suffix} />
                            </div>
                            <p className="mt-4 max-w-[220px] text-[14.5px] text-[#9a9ba3]">{n.label}</p>
                        </Reveal>
                    ))}
                </div>
            </section>

            {/* ── Engineering (light band) ── */}
            <section id="engineering" className="bg-white py-28 text-black">
                <div className="mx-auto max-w-7xl px-6">
                    <Reveal>
                        <SectionHead light title="Built like production software." sub="Serverless API, managed data, an AI layer with fallbacks." />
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
                </div>
            </section>

            {/* ── FAQ ── */}
            <section className="mx-auto grid max-w-7xl gap-12 px-6 py-28 lg:grid-cols-[0.8fr_1.2fr]">
                <Reveal>
                    <SectionHead title="Questions," sub="answered." />
                </Reveal>
                <Reveal delay={100} className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                    {FAQ.map(([q, a]) => (
                        <details key={q} className="group py-6 [&_summary::-webkit-details-marker]:hidden">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[17px] font-medium text-white">
                                {q}
                                <Plus className="h-5 w-5 shrink-0 text-[#6c6d75] transition duration-200 group-open:rotate-45" />
                            </summary>
                            <p className="mt-4 max-w-2xl leading-relaxed text-[#9a9ba3]">{a}</p>
                        </details>
                    ))}
                </Reveal>
            </section>

            {/* ── CTA ── */}
            <section className="mx-auto max-w-7xl px-6 pb-28">
                <Reveal className="border-t border-white/[0.08] pt-24 text-center">
                    <h2 className="mx-auto max-w-3xl text-balance text-[clamp(40px,5.6vw,76px)] font-medium leading-[1] tracking-[-0.045em]">
                        Built for teams that ship.
                    </h2>
                    <p className="mx-auto mt-6 max-w-md text-[17px] text-[#9a9ba3]">Create a project in seconds. Invite your team when you&apos;re ready.</p>
                    <div className="mt-10 flex items-center justify-center gap-3">
                        <Link href="/auth?mode=signup" className="inline-flex h-11 items-center rounded-full bg-white px-5 text-[14.5px] font-medium text-black transition hover:bg-neutral-200">
                            Get started
                        </Link>
                        <Link href="/auth" className="inline-flex h-11 items-center rounded-full border border-white/15 px-5 text-[14.5px] font-medium text-white transition hover:bg-white/5">
                            Sign in
                        </Link>
                    </div>
                </Reveal>
            </section>

            {/* ── Footer ── */}
            <footer className="border-t border-white/[0.07]">
                <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 sm:grid-cols-[1.5fr_1fr_1fr]">
                    <div>
                        <Logo dark />
                        <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#6c6d75]">Project management with an AI teammate. Open source, built with Next.js, Express and MongoDB.</p>
                    </div>
                    <div>
                        <div className="font-mono text-[11.5px] uppercase tracking-wider text-[#6c6d75]">Product</div>
                        <ul className="mt-4 space-y-2.5 text-sm text-[#9a9ba3]">
                            <li><a href="#ai" className="hover:text-white">AI teammate</a></li>
                            <li><a href="#features" className="hover:text-white">Features</a></li>
                            <li><a href="#engineering" className="hover:text-white">Engineering</a></li>
                        </ul>
                    </div>
                    <div>
                        <div className="font-mono text-[11.5px] uppercase tracking-wider text-[#6c6d75]">Get started</div>
                        <ul className="mt-4 space-y-2.5 text-sm text-[#9a9ba3]">
                            <li><Link href="/auth?mode=signup" className="hover:text-white">Create an account</Link></li>
                            <li><Link href="/auth" className="hover:text-white">Sign in</Link></li>
                            <li><a href={GITHUB} target="_blank" rel="noreferrer" className="hover:text-white">GitHub</a></li>
                        </ul>
                    </div>
                </div>
                <div className="border-t border-white/[0.07]">
                    <p className="mx-auto max-w-7xl px-6 py-6 text-xs text-[#6c6d75]">© {new Date().getFullYear()} ProjectCamp. Open source under MIT.</p>
                </div>
            </footer>
        </div>
    );
}
