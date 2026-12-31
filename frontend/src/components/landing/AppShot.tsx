"use client";

import { useEffect, useState } from "react";
import {
    Bell, Brain, Calendar, Check, ChevronRight, CircleDot, Hash, Home, Inbox, LayoutGrid, Link2, MoreHorizontal, Search, Sparkles, Star, Tag, User,
} from "lucide-react";

/**
 * The landing hero: a detailed, realistic picture of the ProjectCamp app (dark theme),
 * with the AI Teammate panel drafting a plan on top. Drawn in HTML so it is crisp at any size.
 */

const PLAN = [
    "Audit checkout drop-off in analytics",
    "Single-page address and payment form",
    "Stripe test-mode integration",
    "Accessibility pass on the new form",
    "Load test the payment endpoint",
];

function Row({ icon: Icon, label, count, active = false, dot }: { icon?: React.ElementType; label: string; count?: number; active?: boolean; dot?: string }) {
    return (
        <div className={`flex items-center gap-2 rounded-md px-2 py-[5px] text-[12.5px] ${active ? "bg-white/[0.07] text-white" : "text-[#9a9ba3]"}`}>
            {dot ? <span className={`h-2 w-2 rounded-[3px] ${dot}`} /> : Icon && <Icon className="h-3.5 w-3.5" />}
            <span className="flex-1 truncate">{label}</span>
            {count !== undefined && <span className="text-[11px] text-[#6c6d75]">{count}</span>}
        </div>
    );
}

function Prop({ icon: Icon, label, value, tone = "text-[#d0d1d6]" }: { icon: React.ElementType; label: string; value: React.ReactNode; tone?: string }) {
    return (
        <div className="flex items-center text-[12.5px]">
            <span className="flex w-24 items-center gap-2 text-[#6c6d75]">
                <Icon className="h-3.5 w-3.5" /> {label}
            </span>
            <span className={tone}>{value}</span>
        </div>
    );
}

export function AiPanel() {
    // Draft the plan line by line, then offer the actions; loop slowly so it keeps feeling alive
    const [n, setN] = useState(0);
    useEffect(() => {
        const t = setInterval(() => setN((v) => (v >= PLAN.length + 6 ? 0 : v + 1)), 650);
        return () => clearInterval(t);
    }, []);
    const shown = Math.min(n, PLAN.length);
    const done = n > PLAN.length;

    return (
        <div className="w-full max-w-[340px] rounded-xl border border-white/10 bg-[#16171b]/95 shadow-[0_30px_80px_-10px_rgba(0,0,0,0.8)] backdrop-blur">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                <span className="flex items-center gap-2 text-[12.5px] font-medium text-white">
                    <Sparkles className="h-3.5 w-3.5 text-[#f5a524]" /> AI Teammate
                </span>
                <span className="rounded border border-white/10 px-1.5 py-0.5 text-[10.5px] text-[#9a9ba3]">Proposal</span>
            </div>
            <div className="px-4 py-3">
                <p className="text-[12px] text-[#9a9ba3]">
                    Break down <span className="text-[#d0d1d6]">WEB-12</span> using 2 approved lessons
                </p>
                <ul className="mt-3 space-y-2">
                    {PLAN.slice(0, shown).map((p) => (
                        <li key={p} className="pc-rise flex items-center gap-2.5 text-[12.5px] text-[#e6e6ea]">
                            <span className="flex h-4 w-4 items-center justify-center rounded border border-white/20">
                                <Check className="h-2.5 w-2.5 text-[#9a9ba3]" />
                            </span>
                            {p}
                        </li>
                    ))}
                    {!done && <li className="h-3 w-44 animate-pulse rounded bg-white/10" />}
                </ul>
            </div>
            <div className={`flex items-center gap-2 border-t border-white/[0.07] px-4 py-3 transition-opacity duration-300 ${done ? "opacity-100" : "opacity-40"}`}>
                <span className="rounded-md bg-white px-2.5 py-1 text-[11.5px] font-medium text-black">Apply all</span>
                <span className="rounded-md border border-white/10 px-2.5 py-1 text-[11.5px] text-[#d0d1d6]">Edit</span>
                <span className="rounded-md border border-white/10 px-2.5 py-1 text-[11.5px] text-[#d0d1d6]">Reject</span>
                <span className="ml-auto text-[10.5px] text-[#6c6d75]">Nothing changes until you apply</span>
            </div>
        </div>
    );
}

export function AppShot() {
    return (
        <div className="relative">
            <div className="overflow-hidden rounded-xl border border-white/[0.09] bg-[#0f1012] shadow-[0_0_0_1px_rgba(0,0,0,0.6),0_40px_120px_-20px_rgba(0,0,0,0.9)] [mask-image:linear-gradient(to_bottom,black_78%,transparent)]">
                <div className="flex h-[560px]">
                    {/* icon rail */}
                    <div className="hidden w-12 shrink-0 flex-col items-center gap-4 border-r border-white/[0.06] py-4 text-[#6c6d75] sm:flex">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white text-[10px] font-bold text-black">A</span>
                        <Home className="h-4 w-4 text-white" />
                        <Inbox className="h-4 w-4" />
                        <Search className="h-4 w-4" />
                        <LayoutGrid className="h-4 w-4" />
                    </div>

                    {/* sidebar */}
                    <aside className="hidden w-56 shrink-0 border-r border-white/[0.06] px-2 py-3 md:block">
                        <div className="mb-3 flex items-center gap-2 px-2 text-[12.5px] font-medium text-white">
                            Acme Inc. <ChevronRight className="h-3 w-3 rotate-90 text-[#6c6d75]" />
                        </div>
                        <Row icon={Inbox} label="Inbox" count={3} />
                        <Row icon={CircleDot} label="My tasks" count={6} />
                        <div className="mb-1 mt-4 px-2 text-[11px] text-[#6c6d75]">AI</div>
                        <Row icon={Bell} label="AI Inbox" count={2} />
                        <Row icon={Brain} label="AI Learning" />
                        <div className="mb-1 mt-4 px-2 text-[11px] text-[#6c6d75]">Projects</div>
                        <Row label="Website Redesign" dot="bg-[#4e7cf6]" active />
                        <Row label="Mobile App" dot="bg-[#3fb27f]" />
                        <Row label="Data Platform" dot="bg-[#f5a524]" />
                        <Row label="Brand Refresh" dot="bg-[#e5484d]" />
                    </aside>

                    {/* issue page */}
                    <main className="min-w-0 flex-1">
                        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-2.5 text-[12.5px]">
                            <div className="flex items-center gap-1.5 text-[#9a9ba3]">
                                <span className="h-2 w-2 rounded-[3px] bg-[#4e7cf6]" /> Website Redesign
                                <ChevronRight className="h-3 w-3" />
                                <span className="text-white">WEB-12</span>
                                <Star className="ml-1 h-3.5 w-3.5 text-[#6c6d75]" />
                            </div>
                            <div className="flex items-center gap-3 text-[#6c6d75]">
                                <Link2 className="h-3.5 w-3.5" />
                                <MoreHorizontal className="h-3.5 w-3.5" />
                            </div>
                        </div>

                        <div className="grid h-full grid-cols-1 lg:grid-cols-[1fr_260px]">
                            <div className="px-8 py-7">
                                <h3 className="text-[22px] font-semibold tracking-tight text-white">Checkout flow redesign</h3>
                                <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-[#9a9ba3]">
                                    Customers drop off between the cart and payment. Move address and payment onto one page, keep Stripe in test mode until QA signs off, and
                                    make the form fully keyboard accessible.
                                </p>

                                <div className="mt-7 flex items-center justify-between">
                                    <span className="text-[12.5px] font-medium text-[#d0d1d6]">
                                        Sub-tasks <span className="text-[#6c6d75]">0/5</span>
                                    </span>
                                    <span className="flex items-center gap-1.5 rounded-md border border-[#f5a524]/30 bg-[#f5a524]/10 px-2 py-1 text-[11.5px] text-[#f5c26b]">
                                        <Sparkles className="h-3 w-3" /> Break this down
                                    </span>
                                </div>
                                <div className="mt-3 h-px bg-white/[0.06]" />

                                <div className="mt-6 text-[12.5px] font-medium text-[#d0d1d6]">Activity</div>
                                <ul className="mt-3 space-y-3 text-[12.5px] text-[#9a9ba3]">
                                    {[
                                        ["NK", "moved this to", "In Progress", "2h"],
                                        ["AR", "linked", "WEB-4 Stripe keys", "5h"],
                                        ["SA", "commented:", "“Design review is on Thursday.”", "1d"],
                                    ].map(([who, verb, what, when]) => (
                                        <li key={what} className="flex items-center gap-2.5">
                                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#2a2b31] text-[9px] font-semibold text-[#d0d1d6]">{who}</span>
                                            <span>
                                                {verb} <span className="text-[#d0d1d6]">{what}</span>
                                            </span>
                                            <span className="ml-auto text-[11px] text-[#6c6d75]">{when}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            {/* properties */}
                            <div className="hidden space-y-3.5 border-l border-white/[0.06] px-5 py-7 lg:block">
                                <Prop icon={CircleDot} label="Status" value={<span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#f5a524]" />In Progress</span>} />
                                <Prop icon={Hash} label="Priority" value={<span className="flex items-center gap-1.5"><span className="rounded-[3px] bg-[#e5484d] px-1 text-[10px] font-bold text-white">!</span>Urgent</span>} />
                                <Prop icon={User} label="Assignee" value="Nadia Khan" />
                                <Prop icon={Calendar} label="Due" value="Jan 3" tone="text-[#f5a524]" />
                                <Prop icon={Tag} label="Labels" value={<span className="rounded border border-white/10 px-1.5 py-0.5 text-[11px]">Frontend</span>} />
                                <div className="pt-3">
                                    <div className="text-[11px] text-[#6c6d75]">AI estimate</div>
                                    <div className="mt-1 text-[13px] text-[#d0d1d6]">
                                        4.5 days <span className="text-[#6c6d75]">· learned from 9 tasks</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </main>
                </div>
            </div>

            {/* the signature: the AI drafting a plan, on top of the app */}
            <div className="absolute bottom-24 right-4 hidden sm:block lg:right-[290px]">
                <AiPanel />
            </div>
        </div>
    );
}
