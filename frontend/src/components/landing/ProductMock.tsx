import { LogoMark } from "./Logo";

/**
 * A faithful, static rendering of the real ProjectCamp board, used as the landing hero image.
 * Built in HTML/CSS (no screenshot) so it stays sharp at any size and loads instantly.
 */

const COLUMNS = [
    {
        name: "To Do",
        dot: "bg-slate-400",
        cards: [
            { key: "WEB-14", title: "Pricing page copy review", tag: "marketing", pri: "Medium", who: "SA" },
            { key: "WEB-17", title: "Add SSO to admin console", tag: "auth", pri: "High", who: "AR" },
        ],
    },
    {
        name: "In Progress",
        dot: "bg-indigo-500",
        cards: [
            { key: "WEB-12", title: "Checkout flow redesign", tag: "frontend", pri: "Critical", who: "NK", ai: "3 of 5 subtasks" },
            { key: "WEB-9", title: "Migrate jobs to queue", tag: "backend", pri: "Medium", who: "HZ" },
        ],
    },
    {
        name: "In Review",
        dot: "bg-amber-500",
        cards: [{ key: "WEB-8", title: "Rate-limit public API", tag: "security", pri: "High", who: "AR" }],
    },
];

const PRI: Record<string, string> = {
    Critical: "bg-rose-500/15 text-rose-300",
    High: "bg-orange-500/15 text-orange-300",
    Medium: "bg-sky-500/15 text-sky-300",
};

export function ProductMock({ bare = false }: { bare?: boolean } = {}) {
    return (
        <div className={bare ? "relative w-full" : "relative mx-auto w-full max-w-5xl"}>
            {/* glow */}
            {!bare && <div className="pointer-events-none absolute -inset-x-20 -top-20 bottom-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.25),transparent_60%)]" />}
            <div className={bare ? "relative overflow-hidden rounded-2xl bg-[#0d0e12]" : "relative overflow-hidden rounded-xl border border-white/10 bg-[#0d0e12] shadow-2xl shadow-black/60 ring-1 ring-white/5"}>
                {/* window chrome */}
                <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="ml-3 hidden rounded-md bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-white/40 sm:block">
                        projectcamp.app/website-redesign/board
                    </span>
                </div>

                <div className="flex">
                    {/* sidebar */}
                    <aside className="hidden w-48 shrink-0 border-r border-white/[0.06] p-3 md:block">
                        <div className="mb-4 flex items-center gap-2 px-1">
                            <LogoMark className="h-5 w-5" />
                            <span className="text-xs font-semibold text-white/80">Acme Inc.</span>
                        </div>
                        {["Inbox", "My issues", "AI Inbox"].map((item, i) => (
                            <div key={item} className={`mb-0.5 flex items-center justify-between rounded-md px-2 py-1.5 text-[11px] ${i === 2 ? "text-white/80" : "text-white/45"}`}>
                                {item}
                                {i === 2 && <span className="rounded bg-indigo-500/20 px-1.5 text-[10px] font-semibold text-indigo-300">2</span>}
                            </div>
                        ))}
                        <div className="mb-1 mt-4 px-2 text-[10px] font-medium uppercase tracking-wider text-white/25">Projects</div>
                        {["Website Redesign", "Mobile App", "Data Platform"].map((p, i) => (
                            <div key={p} className={`mb-0.5 flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px] ${i === 0 ? "bg-white/[0.06] text-white/90" : "text-white/45"}`}>
                                <span className={`h-2 w-2 rounded-sm ${["bg-indigo-400", "bg-emerald-400", "bg-amber-400"][i]}`} />
                                {p}
                            </div>
                        ))}
                    </aside>

                    {/* board */}
                    <div className="min-w-0 flex-1 p-4">
                        <div className="mb-4 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-white/90">Website Redesign</span>
                                <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-white/40">WEB</span>
                            </div>
                            <div className="flex gap-1">
                                {["Board", "List", "Calendar", "Reports"].map((v, i) => (
                                    <span key={v} className={`rounded-md px-2 py-1 text-[10px] ${i === 0 ? "bg-white/[0.08] text-white/85" : "text-white/35"}`}>{v}</span>
                                ))}
                            </div>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            {COLUMNS.map((col) => (
                                <div key={col.name} className="rounded-lg bg-white/[0.02] p-2">
                                    <div className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-medium text-white/60">
                                        <span className={`h-1.5 w-1.5 rounded-full ${col.dot}`} />
                                        {col.name}
                                        <span className="text-white/25">{col.cards.length}</span>
                                    </div>
                                    <div className="space-y-2">
                                        {col.cards.map((c) => (
                                            <div key={c.key} className="rounded-md border border-white/[0.07] bg-[#15161b] p-2.5">
                                                <div className="mb-1 flex items-center justify-between">
                                                    <span className="text-[10px] font-medium text-white/35">{c.key}</span>
                                                    <span className={`rounded px-1.5 py-px text-[9px] font-semibold ${PRI[c.pri]}`}>{c.pri}</span>
                                                </div>
                                                <div className="text-[11.5px] font-medium leading-snug text-white/85">{c.title}</div>
                                                <div className="mt-2 flex items-center justify-between">
                                                    <span className="text-[10px] text-white/35">#{c.tag}</span>
                                                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/10 text-[7px] font-semibold text-white/70">{c.who}</span>
                                                </div>
                                                {"ai" in c && c.ai && (
                                                    <div className="mt-2 flex items-center gap-1.5 rounded bg-indigo-500/10 px-1.5 py-1 text-[9.5px] text-indigo-300">
                                                        <span className="h-1 w-1 rounded-full bg-indigo-400" /> AI plan · {c.ai}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
            {/* floating AI card */}
            {!bare && <div className="absolute -bottom-6 right-4 hidden w-64 rounded-lg border border-white/10 bg-[#15161b]/95 p-3 shadow-xl shadow-black/50 backdrop-blur md:block lg:-right-8">
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-indigo-300">AI Inbox · needs a decision</div>
                <div className="text-[12px] font-medium text-white/85">WEB-12 is at risk: needs ~4 days, 2 remain</div>
                <div className="mt-2 flex gap-1.5">
                    <span className="rounded bg-indigo-500 px-2 py-0.5 text-[10px] font-semibold text-white">Move due date</span>
                    <span className="rounded bg-white/[0.06] px-2 py-0.5 text-[10px] text-white/60">Dismiss</span>
                </div>
            </div>}
        </div>
    );
}
