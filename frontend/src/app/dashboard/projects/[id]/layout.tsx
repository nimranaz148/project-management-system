"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { LayoutGrid, KanbanSquare, List, CalendarDays, BarChart3, Users, StickyNote, Activity, Brain, Inbox } from "lucide-react";

const TABS = [
    { href: "", label: "Overview", icon: LayoutGrid },
    { href: "/board", label: "Board", icon: KanbanSquare },
    { href: "/list", label: "List", icon: List },
    { href: "/calendar", label: "Calendar", icon: CalendarDays },
    { href: "/reports", label: "Reports", icon: BarChart3 },
    { href: "/ai-inbox", label: "AI Inbox", icon: Inbox },
    { href: "/ai-learning", label: "AI Learning", icon: Brain },
    { href: "/team", label: "Team", icon: Users },
    { href: "/notes", label: "Notes", icon: StickyNote },
    { href: "/activity", label: "Activity", icon: Activity },
];

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
    const { id } = useParams();
    const pathname = usePathname();
    const base = `/dashboard/projects/${id}`;

    // The "new project" route lives beside [id]; never show tabs there
    if (id === "new") return <>{children}</>;

    return (
        <div className="flex flex-col min-h-0">
            <nav
                aria-label="Project views"
                className="mb-6 -mx-1 flex gap-1 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm"
            >
                {TABS.map(({ href, label, icon: Icon }) => {
                    const target = `${base}${href}`;
                    const active = href === "" ? pathname === base : pathname.startsWith(target);
                    return (
                        <Link
                            key={label}
                            href={target}
                            aria-current={active ? "page" : undefined}
                            className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold transition-colors ${
                                active ? "bg-[#113248] text-white shadow-sm" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            }`}
                        >
                            <Icon className="h-4 w-4" />
                            {label}
                        </Link>
                    );
                })}
            </nav>
            {children}
        </div>
    );
}
