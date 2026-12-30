import { AtSign, CornerDownLeft, GitBranch, KanbanSquare, LineChart, Lock, Plug, Search, ShieldCheck, Smile } from "lucide-react";

function Tile({ className = "", icon: Icon, title, text, children }: { className?: string; icon: React.ElementType; title: string; text: string; children?: React.ReactNode }) {
    return (
        <div className={`group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-b from-white/[0.035] to-white/[0.01] transition hover:border-white/15 ${className}`}>
            <div className="relative flex-1 overflow-hidden p-6 pb-0" aria-hidden="true">{children}</div>
            <div className="relative p-6 pt-5">
                <div className="flex items-center gap-2 text-[15px] font-semibold text-white">
                    <Icon className="h-4 w-4 text-indigo-400" /> {title}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{text}</p>
            </div>
        </div>
    );
}

const MINI_COLS = [
    { name: "To Do", dot: "bg-slate-400", cards: ["Pricing copy", "SSO for admins"] },
    { name: "In Progress", dot: "bg-indigo-400", cards: ["Checkout redesign", "Queue migration"] },
    { name: "Review", dot: "bg-amber-400", cards: ["Rate limits"] },
    { name: "Done", dot: "bg-emerald-400", cards: ["Design tokens", "Sitemap"] },
];

export function Bento({ row = false }: { row?: boolean }) {
    // Grid for a normal section, or one long row of equal cards for the horizontal gallery
    const c = (grid: string) => (row ? "h-[min(58vh,520px)] w-[min(84vw,500px)] shrink-0" : grid);
    return (
        <div className={row ? "flex gap-5" : "grid auto-rows-[minmax(300px,auto)] gap-4 md:grid-cols-6"}>
            {/* Board */}
            <Tile className={c("md:col-span-4")} icon={KanbanSquare} title="Board, List and Calendar" text="Drag work across columns, sort it in a table or reschedule it on a calendar. Order is saved and syncs for everyone.">
                <div className="grid grid-cols-4 gap-2.5 [mask-image:linear-gradient(to_bottom,black_60%,transparent)]">
                    {MINI_COLS.map((c, ci) => (
                        <div key={c.name} className="rounded-lg bg-white/[0.03] p-2">
                            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                                <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} /> {c.name}
                            </div>
                            {c.cards.map((card, i) => (
                                <div
                                    key={card}
                                    className={`mb-2 rounded-md border border-white/[0.07] bg-[#111218] p-2 transition duration-500 ${ci === 1 && i === 0 ? "group-hover:-translate-y-1 group-hover:translate-x-3 group-hover:rotate-2 group-hover:border-indigo-400/50 group-hover:shadow-lg group-hover:shadow-indigo-500/20" : ""}`}
                                >
                                    <div className="text-[9px] text-zinc-500">WEB-{12 + ci * 3 + i}</div>
                                    <div className="mt-0.5 text-[11px] font-medium text-zinc-200">{card}</div>
                                    <div className="mt-1.5 flex gap-1">
                                        <span className="h-1.5 w-6 rounded-full bg-white/10" />
                                        <span className="h-1.5 w-4 rounded-full bg-white/10" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </Tile>

            {/* Command palette */}
            <Tile className={c("md:col-span-2")} icon={Search} title="Keyboard first" text="Ctrl K finds any task by title or key like WEB-12, across every project.">
                <div className="rounded-xl border border-white/10 bg-[#111218] shadow-xl">
                    <div className="flex items-center gap-2 border-b border-white/[0.07] px-3 py-2.5 text-[12px] text-zinc-300">
                        <Search className="h-3.5 w-3.5 text-zinc-500" /> web-1<span className="h-3.5 w-px animate-pulse bg-indigo-300" />
                        <kbd className="ml-auto rounded border border-white/10 px-1 text-[10px] text-zinc-500">Esc</kbd>
                    </div>
                    {["WEB-12 Checkout flow redesign", "WEB-14 Load test the checkout API", "WEB-16 Newsletter signup"].map((r, i) => (
                        <div key={r} className={`flex items-center gap-2 px-3 py-2 text-[12px] ${i === 0 ? "bg-white/[0.05] text-white" : "text-zinc-400"}`}>
                            <span className="text-[10px] text-zinc-500">{r.slice(0, 6)}</span> {r.slice(7)}
                            {i === 0 && <CornerDownLeft className="ml-auto h-3 w-3 text-zinc-500" />}
                        </div>
                    ))}
                </div>
            </Tile>

            {/* Reports */}
            <Tile className={c("md:col-span-2")} icon={LineChart} title="Reports that answer questions" text="Burndown, velocity, cycle time and workload, each with a table view.">
                <div className="rounded-xl border border-white/[0.07] bg-[#111218] p-3">
                    <div className="flex items-baseline justify-between">
                        <span className="text-[11px] text-zinc-500">Open tasks</span>
                        <span className="text-[11px] text-emerald-300">−38% in 30d</span>
                    </div>
                    <svg viewBox="0 0 200 70" className="mt-2 h-20 w-full">
                        <defs>
                            <linearGradient id="bento-area" x1="0" x2="0" y1="0" y2="1">
                                <stop offset="0%" stopColor="rgb(129,140,248)" stopOpacity="0.35" />
                                <stop offset="100%" stopColor="rgb(129,140,248)" stopOpacity="0" />
                            </linearGradient>
                        </defs>
                        <path d="M0,18 L25,16 L50,22 L75,28 L100,30 L125,38 L150,44 L175,52 L200,56 L200,70 L0,70 Z" fill="url(#bento-area)" />
                        <path d="M0,18 L25,16 L50,22 L75,28 L100,30 L125,38 L150,44 L175,52 L200,56" fill="none" stroke="rgb(129,140,248)" strokeWidth="2" strokeLinejoin="round" />
                    </svg>
                </div>
            </Tile>

            {/* Collaboration */}
            <Tile className={c("md:col-span-2")} icon={AtSign} title="Real collaboration" text="Comments with @mentions and reactions, presence and notifications for the right person.">
                <div className="space-y-2">
                    <div className="rounded-xl border border-white/[0.07] bg-[#111218] p-3">
                        <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[9px] font-semibold text-white">SA</span>
                            <span className="text-[11px] font-medium text-zinc-200">Sara</span>
                            <span className="text-[10px] text-zinc-600">2m</span>
                        </div>
                        <p className="mt-1.5 text-[12px] text-zinc-300">
                            <span className="rounded bg-indigo-500/20 px-1 text-indigo-200">@hamza</span> can you check the API side before Thursday?
                        </p>
                        <div className="mt-2 flex gap-1.5">
                            <span className="rounded-full border border-white/10 px-1.5 text-[10px] text-zinc-300">👍 3</span>
                            <span className="rounded-full border border-white/10 px-1.5 text-[10px] text-zinc-300">🚀 1</span>
                            <span className="rounded-full border border-white/10 px-1.5 text-zinc-500"><Smile className="h-3 w-3" /></span>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 px-1 text-[11px] text-zinc-500">
                        <span className="flex gap-0.5">
                            <span className="h-1 w-1 animate-bounce rounded-full bg-zinc-500" />
                            <span className="h-1 w-1 animate-bounce rounded-full bg-zinc-500 [animation-delay:0.15s]" />
                            <span className="h-1 w-1 animate-bounce rounded-full bg-zinc-500 [animation-delay:0.3s]" />
                        </span>
                        Hamza is typing
                    </div>
                </div>
            </Tile>

            {/* Roles */}
            <Tile className={c("md:col-span-2")} icon={ShieldCheck} title="Roles and permissions" text="Admins, project admins and members, checked on every request inside its project.">
                <div className="space-y-1.5">
                    {[
                        ["Admin", "Everything", true, true, true],
                        ["Project admin", "Manage team", true, true, false],
                        ["Member", "Create and edit", true, false, false],
                    ].map(([role, hint, a, b, c]) => (
                        <div key={role as string} className="flex items-center gap-3 rounded-lg border border-white/[0.07] bg-[#111218] px-3 py-2">
                            <span className="flex-1">
                                <span className="block text-[12px] font-medium text-zinc-200">{role}</span>
                                <span className="block text-[10px] text-zinc-500">{hint}</span>
                            </span>
                            {[a, b, c].map((on, i) => (
                                <span key={i} className={`flex h-4 w-7 items-center rounded-full p-0.5 ${on ? "justify-end bg-indigo-500" : "bg-white/10"}`}>
                                    <span className="h-3 w-3 rounded-full bg-white" />
                                </span>
                            ))}
                        </div>
                    ))}
                </div>
            </Tile>

            {/* Dependencies */}
            <Tile className={c("md:col-span-3")} icon={GitBranch} title="Issue keys and dependencies" text="Every task gets a key like WEB-12. Work that is blocked can't be closed until what it depends on is done.">
                <div className="flex items-center justify-center gap-3 pt-4">
                    {[
                        ["WEB-4", "Stripe keys", "Done", "text-emerald-300 bg-emerald-500/10"],
                        ["WEB-12", "Checkout", "Blocked", "text-amber-300 bg-amber-500/10"],
                        ["WEB-14", "Load test", "Waiting", "text-zinc-400 bg-white/5"],
                    ].map(([k, t, s, tone], i) => (
                        <div key={k} className="flex items-center gap-3">
                            <div className="w-28 rounded-lg border border-white/[0.08] bg-[#111218] p-2.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] text-zinc-500">{k}</span>
                                    {s === "Blocked" && <Lock className="h-3 w-3 text-amber-300" />}
                                </div>
                                <div className="mt-0.5 text-[12px] font-medium text-zinc-200">{t}</div>
                                <span className={`mt-1.5 inline-block rounded px-1.5 py-0.5 text-[9px] font-medium ${tone}`}>{s}</span>
                            </div>
                            {i < 2 && <span className="h-px w-6 bg-gradient-to-r from-indigo-400/70 to-indigo-400/10" />}
                        </div>
                    ))}
                </div>
            </Tile>

            {/* MCP */}
            <Tile className={c("md:col-span-3")} icon={Plug} title="Works with Claude, Cursor and any MCP client" text="A built-in MCP server lets AI assistants read and update your projects with your exact permissions, through a personal token.">
                <pre className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#111218] p-4 font-mono text-[11.5px] leading-relaxed text-zinc-400">
                    <span className="text-zinc-600">{"// claude_desktop_config.json"}</span>
                    {"\n"}
                    {"{ "}<span className="text-indigo-300">&quot;mcpServers&quot;</span>{": {"}
                    {"\n  "}<span className="text-indigo-300">&quot;projectcamp&quot;</span>{": {"}
                    {"\n    "}<span className="text-emerald-300">&quot;url&quot;</span>{": "}<span className="text-amber-200">&quot;https://…/mcp&quot;</span>
                    {"\n    "}<span className="text-emerald-300">&quot;headers&quot;</span>{": { "}<span className="text-amber-200">&quot;Authorization&quot;</span>{": "}<span className="text-amber-200">&quot;Bearer pc_…&quot;</span>{" }"}
                    {"\n  }\n} }"}
                </pre>
            </Tile>
        </div>
    );
}
