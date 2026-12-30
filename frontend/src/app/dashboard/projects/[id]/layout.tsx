"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Activity, BarChart3, Brain, CalendarDays, Inbox, KanbanSquare, LayoutGrid, List, StickyNote, UserPlus, Users } from "lucide-react";
import { getProjectDetails } from "@/services/project.service";
import { projectColor } from "@/lib/projectColor";

// Grouped like Linear: views · insight · AI · people & knowledge
const TAB_GROUPS = [
    [
        { href: "", label: "Overview", icon: LayoutGrid },
        { href: "/board", label: "Board", icon: KanbanSquare },
        { href: "/list", label: "List", icon: List },
        { href: "/calendar", label: "Calendar", icon: CalendarDays },
    ],
    [{ href: "/reports", label: "Reports", icon: BarChart3 }],
    [
        { href: "/ai-inbox", label: "AI Inbox", icon: Inbox },
        { href: "/ai-learning", label: "AI Learning", icon: Brain },
    ],
    [
        { href: "/team", label: "Team", icon: Users },
        { href: "/notes", label: "Notes", icon: StickyNote },
        { href: "/activity", label: "Activity", icon: Activity },
    ],
];

interface ProjectHeader {
    _id: string;
    name: string;
    key?: string;
    description?: string;
}

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
    const { id } = useParams();
    const pathname = usePathname();
    const projectId = String(id);
    const base = `/dashboard/projects/${projectId}`;
    const [project, setProject] = useState<ProjectHeader | null>(null);

    useEffect(() => {
        if (projectId === "new") return;
        getProjectDetails(projectId)
            .then((res) => setProject(res.data?.data?.project ?? null))
            .catch(() => {});
    }, [projectId]);

    // The "new project" route lives beside [id]; never show the project chrome there
    if (projectId === "new") return <>{children}</>;

    return (
        <div className="-mx-4 -mt-6 flex min-h-0 flex-col sm:-mx-6 lg:-mx-10 lg:-mt-8">
            <div className="relative border-b border-slate-200/80 bg-white bg-[radial-gradient(ellipse_at_top_left,rgba(99,102,241,0.10),transparent_55%),radial-gradient(ellipse_at_top_right,rgba(217,70,239,0.06),transparent_50%)] px-4 pt-6 sm:px-6 lg:px-10">
                <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                            <span className={`h-3.5 w-3.5 shrink-0 rounded-[5px] ring-4 ring-slate-900/[0.04] ${projectColor(projectId)}`} />
                            {project ? (
                                <h1 className="truncate text-xl font-semibold tracking-[-0.02em] text-slate-900">{project.name}</h1>
                            ) : (
                                <span className="h-6 w-48 animate-pulse rounded bg-slate-100" />
                            )}
                            {project?.key && (
                                <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-px text-[11px] font-medium text-slate-500">{project.key}</span>
                            )}
                        </div>
                        {project?.description && <p className="mt-1 line-clamp-1 max-w-2xl text-[13px] text-slate-500">{project.description}</p>}
                    </div>
                    <Link
                        href={`${base}/team`}
                        className="hidden h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 sm:inline-flex"
                    >
                        <UserPlus className="h-3.5 w-3.5" /> Invite
                    </Link>
                </div>

                <nav aria-label="Project views" className="-mb-px mt-4 flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {TAB_GROUPS.map((group, gi) => (
                        <div key={gi} className="flex items-center gap-1">
                            {gi > 0 && <span className="mx-2 h-4 w-px bg-slate-200" aria-hidden="true" />}
                            {group.map(({ href, label, icon: Icon }) => {
                                const target = `${base}${href}`;
                                const active = href === "" ? pathname === base : pathname.startsWith(target);
                                return (
                                    <Link
                                        key={label}
                                        href={target}
                                        aria-current={active ? "page" : undefined}
                                        className={`flex shrink-0 items-center gap-1.5 border-b-2 px-2 pb-2.5 pt-1 text-[13px] font-medium transition-colors ${
                                            active ? "border-indigo-600 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-900"
                                        }`}
                                    >
                                        <Icon className={`h-3.5 w-3.5 ${active ? "text-indigo-600" : ""}`} />
                                        {label}
                                    </Link>
                                );
                            })}
                        </div>
                    ))}
                </nav>
            </div>
            <div className="px-4 py-6 sm:px-6 lg:px-10">{children}</div>
        </div>
    );
}
