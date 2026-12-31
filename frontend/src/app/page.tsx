import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LogoMark } from "@/components/landing/Logo";
import { LandingNav } from "@/components/landing/LandingNav";
import { AppShot } from "@/components/landing/AppShot";
import { Panels, Trio } from "@/components/landing/Showcase";
import { ApprovalVisual, AskVisual, DutiesVisual, Flow, Heading, TeammateVisual, TwoCol } from "@/components/landing/Sections";
import { Architecture } from "@/components/landing/Architecture";
import { Reveal } from "@/components/landing/motion";
import { StackMarquee } from "@/components/landing/StackMarquee";
import { IsoBoard } from "@/components/landing/IsoBoard";
import { TiltIn } from "@/components/landing/TiltIn";

const GITHUB = "https://github.com/nimranaz148/project-management-system";

const CARDS = [
    {
        tone: "bg-[#f4f5f6] text-[#08090a]",
        sub: "text-[#5b5f66]",
        quote: "It never changes your work without your yes.",
        who: "Rule 1",
        what: "Every AI action is a proposal, tied to the exact version you saw.",
    },
    {
        tone: "bg-[#e9edf8] text-[#08090a]",
        sub: "text-[#5b5f66]",
        quote: "It learns from you, and only behind a tested gate.",
        who: "Rule 2",
        what: "Evidence, a policy check, a regression test and an admin's approval.",
    },
    {
        tone: "bg-[#f5c451] text-[#08090a]",
        sub: "text-[#5c4a14]",
        quote: "It shows its working.",
        who: "Rule 3",
        what: "Every AI call is logged; every estimate says what it was based on.",
    },
];

const FOOTER = [
    { title: "Product", links: [["Board & list", "#features"], ["AI Teammate", "#ai"], ["AI Inbox", "#ambient"], ["Reports", "#features"], ["Engineering", "#engineering"]] },
    { title: "AI", links: [["Plans you can edit", "#ai"], ["Learning gate", "#ai"], ["Ambient duties", "#ambient"], ["Forecasts", "#features"]] },
    { title: "Developers", links: [["GitHub", GITHUB], ["MCP server", "#features"], ["Architecture", "#engineering"]] },
    { title: "Account", links: [["Sign in", "/auth"], ["Create an account", "/auth?mode=signup"], ["Forgot password", "/auth/forgot-password"]] },
    { title: "Connect", links: [["GitHub", GITHUB], ["Issues", `${GITHUB}/issues`]] },
];

export default function LandingPage() {
    return (
        <div className="min-h-screen bg-white antialiased selection:bg-white/20">
            {/* announcement bar */}
            <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-6 text-[15px]">
                <p>
                    <span className="font-[590] text-[#08090a]">Meet the AI Teammate</span>
                    <span className="ml-2 hidden text-[#6b6f76] sm:inline">Plans you can edit before anything changes.</span>
                </p>
                <a href="#ai" className="flex items-center gap-1.5 font-[510] text-[#08090a] hover:opacity-70">
                    See how it works <ArrowRight className="h-4 w-4" />
                </a>
            </div>

            {/* the dark page, as one rounded sheet */}
            <div className="rounded-t-[18px] bg-[#08090a] text-[#f7f8f8] sm:mx-2">
                <LandingNav github={GITHUB} />

                {/* ── Hero ── */}
                <section className="mx-auto max-w-[1200px] px-6 pt-20 sm:pt-32">
                    <Reveal>
                        <h1 className="max-w-[760px] text-[clamp(40px,4.9vw,64px)] font-[590] leading-[1.02] tracking-[-0.022em]">
                            Where teams plan, track and ship their work
                        </h1>
                        <div className="mt-10 flex flex-wrap items-center justify-between gap-6">
                            <div className="flex items-center gap-3">
                                <Link href="/auth?mode=signup" className="inline-flex h-11 items-center rounded-full bg-[#e6e6e6] px-5 text-[15px] font-[510] text-[#08090a] transition hover:bg-white">
                                    Get started
                                </Link>
                                <a href={GITHUB} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center rounded-full border border-white/[0.08] bg-[#1a1b1e] px-5 text-[15px] font-[510] text-[#f7f8f8] transition hover:bg-[#232427]">
                                    View the source
                                </a>
                            </div>
                            <a href="#ai" className="flex items-center gap-2 rounded-full border border-white/[0.08] py-1 pl-1 pr-3 text-[14px] text-[#8a8f98] transition hover:text-white">
                                <span className="rounded-full bg-[#1f2024] px-2.5 py-1 text-[12px] font-[590] text-white">New</span>
                                AI Teammate <ArrowRight className="h-3.5 w-3.5" />
                            </a>
                        </div>
                    </Reveal>
                </section>

                <section className="mx-auto mt-16 max-w-[1260px] px-4 sm:px-6">
                    <Reveal delay={120}>
                        <TiltIn>
                            <AppShot />
                        </TiltIn>
                    </Reveal>
                </section>

                {/* ── Built with ── */}
                <section className="mx-auto max-w-[1200px] px-6 pb-24 pt-10">
                    <p className="font-mono text-[12px] uppercase tracking-[0.06em] text-[#8a8f98]">Built with a modern, production stack</p>
                    <div className="mt-8">
                        <StackMarquee />
                    </div>
                </section>

                <div className="border-t border-white/[0.06]" />

                {/* ── Lifecycle ── */}
                <section id="features" className="mx-auto max-w-[1260px] px-6 pt-32">
                    <Reveal className="px-0 sm:px-2">
                        <Heading title="Plan on a shared foundation." sub="From an idea to shipped work, in one place." />
                    </Reveal>
                    {/* not inside Reveal: its blur filter would flatten the 3D */}
                    <div className="mt-10">
                        <IsoBoard />
                    </div>
                    <Reveal delay={150} className="mt-6">
                        <Flow />
                    </Reveal>
                    <Reveal delay={150}>
                        <Trio />
                    </Reveal>
                </section>

                {/* ── AI Teammate ── */}
                <section id="ai" className="mx-auto max-w-[1260px] px-6 pt-40">
                    <Reveal className="sm:px-2">
                        <Heading title="Plan with an AI teammate." sub="It drafts the work. You decide what happens." />
                    </Reveal>
                    <Reveal delay={120} className="mt-14">
                        <TwoCol
                            items={[
                                { visual: <TeammateVisual />, title: "AI Teammate.", text: "Breaks a task into subtasks with acceptance criteria. Apply, edit or reject; nothing changes until you do." },
                                { visual: <AskVisual />, title: "Ask AI.", text: "Ask what is at risk, what changed or what to do next, and get answers from your own project." },
                            ]}
                        />
                    </Reveal>
                </section>

                {/* ── Ambient ── */}
                <section id="ambient" className="mx-auto max-w-[1260px] px-6 pt-40">
                    <Reveal className="sm:px-2">
                        <Heading title="Work that watches itself." sub="Standing duties that ask before they act." />
                    </Reveal>
                    <Reveal delay={120} className="mt-14">
                        <TwoCol
                            items={[
                                { visual: <DutiesVisual />, title: "Ambient duties.", text: "Turn on the checks you want. The AI looks at every project every ten minutes." },
                                { visual: <ApprovalVisual />, title: "AI Inbox.", text: "Suggestions wait for your approval, and an approval only applies to exactly what you saw." },
                            ]}
                        />
                    </Reveal>
                </section>

                {/* ── Product ── */}
                <section className="mx-auto max-w-[1260px] px-6 pt-40">
                    <Reveal className="sm:px-2">
                        <Heading title="Everything a team needs." sub="The fundamentals, done properly." />
                    </Reveal>
                    <Reveal delay={120} className="mt-14">
                        <Panels />
                    </Reveal>
                </section>

                {/* ── Engineering ── */}
                <section id="engineering" className="mx-auto max-w-[1260px] px-6 pt-40">
                    <Reveal className="sm:px-2">
                        <Heading title="Built like production software." sub="A serverless API, managed data and an AI layer with fallbacks." />
                    </Reveal>
                    <Reveal delay={120} className="mt-14">
                        <Architecture />
                    </Reveal>
                </section>

                {/* ── Rules (in place of testimonials) ── */}
                <section className="mx-auto max-w-[1260px] px-6 pt-40">
                    <div className="grid gap-2 rounded-[14px] border border-white/[0.06] p-2 lg:grid-cols-[1fr_1.4fr_1fr]">
                        {CARDS.map((c) => (
                            <Reveal key={c.quote} className={`flex min-h-[260px] flex-col justify-between gap-10 sm:min-h-[380px] rounded-[10px] p-7 ${c.tone}`}>
                                <p className="text-[clamp(24px,2.4vw,32px)] font-[510] leading-[1.15] tracking-[-0.02em]">“{c.quote}”</p>
                                <div className="flex items-center gap-4">
                                    <LogoMark className="h-9 w-9" />
                                    <span className="h-9 w-px bg-black/10" />
                                    <span>
                                        <span className="block text-[15px] font-[590]">{c.who}</span>
                                        <span className={`block text-[14px] leading-snug ${c.sub}`}>{c.what}</span>
                                    </span>
                                </div>
                            </Reveal>
                        ))}
                    </div>
                    <div className="mt-8 flex flex-wrap items-center justify-between gap-4 px-2 text-[16px] text-[#8a8f98]">
                        <p>
                            Open source, with <span className="font-[590] text-[#e2e4e7]">39</span> integration tests on every change
                        </p>
                        <a href={GITHUB} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-white">
                            Read the code <ArrowRight className="h-4 w-4" />
                        </a>
                    </div>
                </section>

                {/* ── CTA ── */}
                <section className="mx-auto max-w-[1200px] px-6 pb-32 pt-48">
                    <Reveal>
                        <h2 className="text-[clamp(36px,4.4vw,56px)] font-[590] leading-[1.05] tracking-[-0.022em]">
                            Plan the present. <span className="text-[#8a8f98]">Ship the future.</span>
                        </h2>
                        <div className="mt-10 flex items-center gap-3">
                            <Link href="/auth?mode=signup" className="inline-flex h-11 items-center rounded-full bg-[#e6e6e6] px-5 text-[15px] font-[510] text-[#08090a] transition hover:bg-white">
                                Get started
                            </Link>
                            <Link href="/auth" className="inline-flex h-11 items-center rounded-full border border-white/[0.08] bg-[#1a1b1e] px-5 text-[15px] font-[510] text-white transition hover:bg-[#232427]">
                                Sign in
                            </Link>
                        </div>
                    </Reveal>
                </section>

                {/* ── Footer ── */}
                <footer className="border-t border-white/[0.06]">
                    <div className="mx-auto grid max-w-[1200px] grid-cols-2 gap-x-6 gap-y-10 px-6 py-16 sm:grid-cols-3 lg:grid-cols-[1fr_repeat(5,minmax(0,1fr))]">
                        <div className="col-span-2 sm:col-span-1">
                            <LogoMark className="h-6 w-6" inverted />
                        </div>
                        {FOOTER.map((col) => (
                            <div key={col.title}>
                                <div className="text-[14px] font-[590] text-[#f7f8f8]">{col.title}</div>
                                <ul className="mt-5 space-y-3.5 text-[14px] text-[#8a8f98]">
                                    {col.links.map(([label, href]) => (
                                        <li key={label}>
                                            {href.startsWith("http") ? (
                                                <a href={href} target="_blank" rel="noreferrer" className="hover:text-white">{label}</a>
                                            ) : (
                                                <Link href={href} className="hover:text-white">{label}</Link>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                    <div className="mx-auto flex max-w-[1200px] flex-wrap gap-6 px-6 pb-14 text-[13px] text-[#6c6d75]">
                        <span>© {new Date().getFullYear()} ProjectCamp</span>
                        <span>Open source under MIT</span>
                    </div>
                </footer>
            </div>
        </div>
    );
}
