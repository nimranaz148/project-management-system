"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, FolderKanban, CornerDownLeft, LayoutDashboard, CheckSquare, Bell, Settings, Plus } from "lucide-react";
import { globalSearch, statusMeta } from "@/services/task.service";

interface Result {
    id: string;
    type: "project" | "task" | "page";
    title: string;
    subtitle?: string;
    href: string;
    icon: React.ElementType;
    dot?: string;
}

const PAGES: Result[] = [
    { id: "p-dash", type: "page", title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { id: "p-proj", type: "page", title: "All projects", href: "/dashboard/projects", icon: FolderKanban },
    { id: "p-new", type: "page", title: "Create new project", href: "/dashboard/projects/new", icon: Plus },
    { id: "p-tasks", type: "page", title: "My tasks", href: "/dashboard/tasks", icon: CheckSquare },
    { id: "p-notif", type: "page", title: "Notifications", href: "/dashboard/notifications", icon: Bell },
    { id: "p-set", type: "page", title: "Settings", href: "/dashboard/settings", icon: Settings },
];

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
    const router = useRouter();
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<Result[]>(PAGES);
    const [active, setActive] = useState(0);
    const [loading, setLoading] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    // Debounced server search (all state updates happen in the timer callback)
    useEffect(() => {
        if (!open) return;
        const q = query.trim();
        const pages = PAGES.filter((p) => p.title.toLowerCase().includes(q.toLowerCase()));
        const handle = setTimeout(async () => {
            if (!q) {
                setResults(PAGES);
                setLoading(false);
                return;
            }
            setLoading(true);
            try {
                const res = await globalSearch(q);
                const { projects = [], tasks = [] } = res.data.data || {};
                const mapped: Result[] = [
                    ...tasks.map((t: { _id: string; title: string; number: number; status: string; project: { _id: string; name: string; key: string } }) => ({
                        id: t._id,
                        type: "task" as const,
                        title: t.title,
                        subtitle: `${t.project.key}-${t.number} · ${t.project.name}`,
                        href: `/dashboard/projects/${t.project._id}/board`,
                        icon: CheckSquare,
                        dot: statusMeta(t.status).dot,
                    })),
                    ...projects.map((p: { _id: string; name: string; key: string }) => ({
                        id: p._id,
                        type: "project" as const,
                        title: p.name,
                        subtitle: `Project · ${p.key}`,
                        href: `/dashboard/projects/${p._id}`,
                        icon: FolderKanban,
                    })),
                    ...pages,
                ];
                setResults(mapped);
                setActive(0);
            } catch {
                setResults(pages);
            } finally {
                setLoading(false);
            }
        }, q ? 200 : 0);
        return () => clearTimeout(handle);
    }, [query, open]);

    if (!open) return null;

    const go = (r?: Result) => {
        if (!r) return;
        onClose();
        router.push(r.href);
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-start justify-center bg-slate-900/40 p-4 pt-[12vh] backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl" role="dialog" aria-modal="true" aria-label="Search">
                <div className="flex items-center gap-3 border-b border-slate-100 px-4">
                    <Search className="h-5 w-5 text-slate-400" />
                    <input
                        ref={inputRef}
                        autoFocus
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)); }
                            if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
                            if (e.key === "Enter") go(results[active]);
                            if (e.key === "Escape") onClose();
                        }}
                        placeholder="Search tasks, projects or type an issue key like WR-12…"
                        className="h-14 flex-1 bg-transparent text-base font-medium outline-none"
                        aria-label="Search"
                        role="combobox"
                        aria-expanded="true"
                        aria-controls="palette-results"
                    />
                    <kbd className="rounded-md border border-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-400">ESC</kbd>
                </div>
                <ul id="palette-results" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
                    {loading && <li className="px-3 py-2 text-xs font-semibold text-slate-400">Searching…</li>}
                    {!loading && results.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-400">No results for “{query}”</li>}
                    {results.map((r, i) => (
                        <li key={`${r.type}-${r.id}`} role="option" aria-selected={i === active}>
                            <button
                                onMouseEnter={() => setActive(i)}
                                onClick={() => go(r)}
                                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${i === active ? "bg-slate-100" : ""}`}
                            >
                                <r.icon className="h-4 w-4 shrink-0 text-slate-400" />
                                {r.dot && <span className={`h-2 w-2 shrink-0 rounded-full ${r.dot}`} />}
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold text-slate-900">{r.title}</p>
                                    {r.subtitle && <p className="truncate text-xs text-slate-400">{r.subtitle}</p>}
                                </div>
                                {i === active && <CornerDownLeft className="h-4 w-4 text-slate-400" />}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}
