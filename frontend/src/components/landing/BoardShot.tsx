import { Calendar, Circle, CircleCheck, CircleDashed, CircleDot, Search, SlidersHorizontal } from "lucide-react";

/**
 * A light, realistic picture of the ProjectCamp board, drawn in HTML so it stays sharp.
 * Status colours are the app's real ones and carry meaning; everything else is neutral.
 */

type Card = { key: string; title: string; label: string; labelDot: string; pri: 1 | 2 | 3 | 4; due?: string; late?: boolean; who: string; sub?: string };

const COLS: { name: string; icon: React.ElementType; tone: string; cards: Card[] }[] = [
    {
        name: "Todo",
        icon: Circle,
        tone: "text-neutral-400",
        cards: [
            { key: "WEB-14", title: "Pricing page copy review", label: "Marketing", labelDot: "bg-amber-500", pri: 2, due: "Jan 8", who: "SA" },
            { key: "WEB-17", title: "SSO for the admin console", label: "Auth", labelDot: "bg-sky-500", pri: 3, due: "Jan 12", who: "AR" },
        ],
    },
    {
        name: "In Progress",
        icon: CircleDot,
        tone: "text-amber-500",
        cards: [
            { key: "WEB-12", title: "Checkout flow redesign", label: "Frontend", labelDot: "bg-blue-600", pri: 4, due: "Jan 3", who: "NK", sub: "3/5" },
            { key: "WEB-9", title: "Move email jobs to a queue", label: "Backend", labelDot: "bg-emerald-600", pri: 2, due: "Dec 30", late: true, who: "HZ" },
        ],
    },
    {
        name: "In Review",
        icon: CircleDashed,
        tone: "text-blue-600",
        cards: [{ key: "WEB-8", title: "Rate-limit the public API", label: "Security", labelDot: "bg-rose-500", pri: 3, due: "Jan 2", who: "AR", sub: "2/2" }],
    },
    {
        name: "Done",
        icon: CircleCheck,
        tone: "text-emerald-600",
        cards: [
            { key: "WEB-5", title: "SEO metadata and sitemap", label: "Marketing", labelDot: "bg-amber-500", pri: 1, who: "SA" },
            { key: "WEB-3", title: "Design tokens in code", label: "Design", labelDot: "bg-neutral-500", pri: 2, who: "ZM" },
        ],
    },
];

function Pri({ level }: { level: 1 | 2 | 3 | 4 }) {
    if (level === 4) return <span className="flex h-3.5 w-3.5 items-center justify-center rounded-[3px] bg-red-600 text-[9px] font-bold text-white">!</span>;
    return (
        <span className="flex h-3.5 items-end gap-[2px]">
            {[1, 2, 3].map((b) => (
                <span key={b} className={`w-[3px] rounded-sm ${b <= level ? "bg-neutral-700" : "bg-neutral-300"}`} style={{ height: b * 4 + 2 }} />
            ))}
        </span>
    );
}

function Avatar({ who }: { who: string }) {
    return <span className="flex h-5 w-5 items-center justify-center rounded-full bg-neutral-800 text-[8px] font-semibold text-white">{who}</span>;
}

export function BoardShot() {
    return (
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_24px_60px_-24px_rgba(0,0,0,0.25)]">
            {/* window bar */}
            <div className="flex items-center gap-3 border-b border-neutral-200 bg-neutral-50 px-4 py-2.5">
                <div className="flex gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                </div>
                <div className="mx-auto hidden w-72 items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2 py-1 text-[11px] text-neutral-400 sm:flex">
                    <Search className="h-3 w-3" /> projectcamp.app/web/board
                </div>
            </div>

            <div className="flex">
                {/* sidebar */}
                <aside className="hidden w-48 shrink-0 border-r border-neutral-200 bg-neutral-50/60 p-3 md:block">
                    <div className="mb-3 flex items-center gap-2 px-1">
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-neutral-900 text-[10px] font-bold text-white">P</span>
                        <span className="text-[12px] font-semibold text-neutral-900">Acme Inc.</span>
                    </div>
                    {["Home", "My tasks", "Inbox"].map((i) => (
                        <div key={i} className="rounded-md px-2 py-1.5 text-[12px] text-neutral-600">{i}</div>
                    ))}
                    <div className="mb-1 mt-3 px-2 text-[10px] font-medium uppercase tracking-wider text-neutral-400">AI</div>
                    {["AI Inbox", "AI Learning"].map((i, n) => (
                        <div key={i} className="flex items-center justify-between rounded-md px-2 py-1.5 text-[12px] text-neutral-600">
                            {i} {n === 0 && <span className="rounded bg-neutral-200 px-1 text-[10px] font-medium text-neutral-700">2</span>}
                        </div>
                    ))}
                    <div className="mb-1 mt-3 px-2 text-[10px] font-medium uppercase tracking-wider text-neutral-400">Projects</div>
                    {[
                        ["Website Redesign", "bg-blue-600", true],
                        ["Mobile App", "bg-emerald-600", false],
                        ["Data Platform", "bg-amber-500", false],
                    ].map(([n, c, active]) => (
                        <div key={n as string} className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px] ${active ? "bg-neutral-200/70 font-medium text-neutral-900" : "text-neutral-600"}`}>
                            <span className={`h-2 w-2 rounded-[2px] ${c}`} /> {n}
                        </div>
                    ))}
                </aside>

                {/* board */}
                <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-2.5">
                        <div className="flex items-center gap-4 text-[12px]">
                            <span className="font-semibold text-neutral-900">Website Redesign</span>
                            {["Board", "List", "Calendar", "Reports"].map((t, i) => (
                                <span key={t} className={i === 0 ? "border-b-2 border-neutral-900 pb-0.5 font-medium text-neutral-900" : "hidden text-neutral-500 sm:inline"}>{t}</span>
                            ))}
                        </div>
                        <span className="flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-1 text-[11px] text-neutral-600">
                            <SlidersHorizontal className="h-3 w-3" /> Filter
                        </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 bg-neutral-50/50 p-3 lg:grid-cols-4">
                        {COLS.map((col, ci) => (
                            <div key={col.name} className={ci > 1 ? "hidden lg:block" : ""}>
                                <div className="mb-2 flex items-center gap-1.5 px-1 text-[12px] font-medium text-neutral-800">
                                    <col.icon className={`h-3.5 w-3.5 ${col.tone}`} /> {col.name}
                                    <span className="text-neutral-400">{col.cards.length}</span>
                                </div>
                                <div className="space-y-2">
                                    {col.cards.map((c) => (
                                        <div key={c.key} className="rounded-lg border border-neutral-200 bg-white p-2.5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] font-medium text-neutral-400">{c.key}</span>
                                                <Avatar who={c.who} />
                                            </div>
                                            <div className="mt-1 text-[12px] font-medium leading-snug text-neutral-900">{c.title}</div>
                                            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-neutral-500">
                                                <span className="flex h-5 items-center rounded border border-neutral-200 px-1.5"><Pri level={c.pri} /></span>
                                                {c.due && (
                                                    <span className={`flex h-5 items-center gap-1 rounded border px-1.5 ${c.late ? "border-red-200 bg-red-50 text-red-600" : "border-neutral-200"}`}>
                                                        <Calendar className="h-2.5 w-2.5" /> {c.due}
                                                    </span>
                                                )}
                                                <span className="flex h-5 items-center gap-1 rounded border border-neutral-200 px-1.5">
                                                    <span className={`h-1.5 w-1.5 rounded-full ${c.labelDot}`} /> {c.label}
                                                </span>
                                                {c.sub && <span className="px-0.5">{c.sub}</span>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
