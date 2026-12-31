"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
    Bell, Brain, CheckSquare, ChevronRight, ChevronsUpDown, FolderKanban, Home, Inbox, LineChart, LogOut, Menu, Plus, Search, Settings, Sparkles, Users, X,
} from "lucide-react";
import { getCurrentUser, logoutUser } from "@/services/auth.service";
import { listProjects } from "@/services/project.service";
import { initSocket } from "@/services/socket.service";
import { getMyNotifications, NotificationData } from "@/services/notification.service";
import { usePolling } from "@/hooks/usePolling";
import { CommandPalette } from "@/components/search/CommandPalette";
import { AIAssistantPanel } from "@/components/ai/AIAssistantPanel";
import { LogoMark } from "@/components/landing/Logo";
import { projectColor } from "@/lib/projectColor";
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface UserType {
    _id: string;
    username: string;
    fullName?: string;
    email: string;
    avatar?: string;
}

/** The list endpoint returns { project, role, stats } per membership. */
const toProjects = (data: unknown): ProjectLite[] =>
    Array.isArray(data) ? data.map((row) => (row?.project ?? row) as ProjectLite).filter((p) => p?._id) : [];

interface ProjectLite {
    _id: string;
    name: string;
    key?: string;
}


function NavItem({ icon: Icon, label, href, active, badge }: { icon: React.ElementType; label: string; href: string; active?: boolean; badge?: number }) {
    return (
        <Link
            href={href}
            aria-current={active ? "page" : undefined}
            className={`group relative flex h-8 items-center gap-2.5 rounded-lg px-2 text-[13px] font-medium transition-all ${
                active ? "bg-white/[0.07] text-[#f7f8f8]" : "text-[#8a8f98] hover:bg-white/[0.04] hover:text-[#e2e4e7]"
            }`}
        >
                        <Icon className={`h-[15px] w-[15px] ${active ? "text-[#e2e4e7]" : "text-[#8a8f98]"}`} />
            <span className="flex-1 truncate">{label}</span>
            {!!badge && badge > 0 && (
                <span className="rounded-full bg-white/[0.1] px-1.5 text-[10px] font-semibold leading-4 text-[#e2e4e7]">{badge > 99 ? "99+" : badge}</span>
            )}
        </Link>
    );
}

function initialsOf(u?: UserType | null) {
    const n = u?.fullName || u?.username || "U";
    return n
        .split(/\s+/)
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const [user, setUser] = useState<UserType | null>(null);
    const [loading, setLoading] = useState(true);
    const [projects, setProjects] = useState<ProjectLite[]>([]);
    const [unreadNotifications, setUnreadNotifications] = useState(0);
    const [liveToast, setLiveToast] = useState<{ title: string; message: string } | null>(null);
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [drawerPath, setDrawerPath] = useState<string | null>(null);
    const sidebarOpen = drawerPath === pathname;
    const setSidebarOpen = (open: boolean) => setDrawerPath(open ? pathname : null);

    // Dark app theme on <html> while the dashboard is open, so portals (menus, dialogs) match
    useEffect(() => {
        const root = document.documentElement;
        root.classList.add("dark", "app-dark");
        return () => root.classList.remove("dark", "app-dark");
    }, []);

    // Ctrl/Cmd+K opens global search
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setPaletteOpen((o) => !o);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    // Session + first data load (user, unread count and projects in parallel)
    useEffect(() => {
        Promise.all([getCurrentUser(), getMyNotifications().catch(() => null), listProjects().catch(() => null)])
            .then(([userRes, notifRes, projRes]) => {
                setUser(userRes.data?.user || userRes.data?.data?.user);
                setUnreadNotifications(notifRes?.data?.data?.unreadCount ?? 0);
                setProjects(toProjects(projRes?.data?.data));
            })
            .catch(() => router.push("/auth"))
            .finally(() => setLoading(false));
    }, [router]);

    // A project created or opened that the sidebar doesn't know yet: refresh the list
    const currentProjectId = /^\/dashboard\/projects\/([a-f0-9]{24})/.exec(pathname)?.[1];
    useEffect(() => {
        if (!currentProjectId || loading || projects.some((p) => p._id === currentProjectId)) return;
        listProjects()
            .then((res) => setProjects(toProjects(res.data?.data)))
            .catch(() => {});
    }, [currentProjectId, loading, projects]);

    // Live notifications over the socket when available
    useEffect(() => {
        if (!user?._id) return;
        const socket = initSocket();
        const onNotification = (notif: { title: string; message: string }) => {
            setUnreadNotifications((prev) => prev + 1);
            setLiveToast({ title: notif.title, message: notif.message });
            setTimeout(() => setLiveToast(null), 5000);
        };
        socket.on("new_notification", onNotification);
        return () => {
            socket.off("new_notification", onNotification);
        };
    }, [user?._id]);

    // Without a live socket: check notifications every 20s and toast the newest unseen one
    const lastNotifAt = useRef<string | null>(null);
    const pollNotifications = useCallback(
        () =>
            getMyNotifications().then((res) => {
                const data = res.data?.data ?? {};
                const list: NotificationData[] = data.notifications ?? [];
                setUnreadNotifications(data.unreadCount ?? 0);
                const newest = list[0];
                if (!newest) return;
                const seen = lastNotifAt.current;
                lastNotifAt.current = newest.createdAt;
                if (seen && newest.createdAt > seen && !newest.isRead) {
                    setLiveToast({ title: newest.title, message: newest.message });
                    setTimeout(() => setLiveToast(null), 5000);
                }
            }),
        []
    );
    usePolling(pollNotifications, 20000, Boolean(user?._id));

    const handleLogout = async () => {
        await logoutUser();
        router.push("/auth");
    };

    // Breadcrumbs from the URL; project names come from the sidebar list
    const crumbs = useMemo(() => {
        const parts = pathname.split("/").filter(Boolean).slice(1); // drop "dashboard"
        const labels: Record<string, string> = {
            projects: "Projects", tasks: "My tasks", team: "Team", notifications: "Inbox", settings: "Settings", new: "New project",
            board: "Board", list: "List", calendar: "Calendar", reports: "Reports", "ai-inbox": "AI Inbox", "ai-learning": "AI Learning",
            notes: "Notes", activity: "Activity",
        };
        const out: { label: string; href: string }[] = [{ label: "Home", href: "/dashboard" }];
        let href = "/dashboard";
        for (const p of parts) {
            href += `/${p}`;
            const project = projects.find((x) => x._id === p);
            out.push({ label: project ? project.name : labels[p] || p, href });
        }
        return out;
    }, [pathname, projects]);

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-white">
                <div className="flex flex-col items-center gap-3">
                    <LogoMark className="h-9 w-9 animate-pulse" />
                    <p className="text-xs font-medium text-slate-400">Loading your workspace…</p>
                </div>
            </div>
        );
    }

    const displayName = user?.fullName || user?.username || "You";
    // The project the AI links open: the one on screen, else the first one
    const aiProject = currentProjectId || projects[0]?._id;

    return (
        <div className="flex min-h-screen bg-[#08090a] font-sans text-[#f7f8f8] selection:bg-white/20">
            {/* ── Sidebar ── */}
            {sidebarOpen && <div className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden" onClick={() => setSidebarOpen(false)} aria-hidden="true" />}
            <aside
                className={`fixed z-40 flex h-full w-[264px] flex-row overflow-clip bg-[#08090a] text-[#8a8f98] transition-transform max-lg:border-r max-lg:border-white/[0.08] lg:translate-x-0 ${
                    sidebarOpen ? "translate-x-0" : "-translate-x-full"
                }`}
                aria-label="Sidebar"
            >
                {/* icon rail */}
                <div className="flex w-12 shrink-0 flex-col items-center gap-1 py-3">
                    <Link href="/dashboard" aria-label="ProjectCamp home" className="mb-3 rounded-md">
                        <LogoMark className="h-6 w-6" inverted />
                    </Link>
                    {[
                        { href: "/dashboard", icon: Home, label: "Home", on: pathname === "/dashboard" },
                        { href: "/dashboard/notifications", icon: Bell, label: "Inbox", on: pathname.startsWith("/dashboard/notifications") },
                        { href: aiProject ? `/dashboard/projects/${aiProject}/ai-inbox` : "/dashboard/projects/new", icon: Sparkles, label: "AI Inbox", on: pathname.endsWith("/ai-inbox") },
                        { href: "/dashboard/projects", icon: FolderKanban, label: "Projects", on: pathname === "/dashboard/projects" },
                    ].map((r) => (
                        <Link
                            key={r.label}
                            href={r.href}
                            aria-label={r.label}
                            title={r.label}
                            className={`flex h-8 w-8 items-center justify-center rounded-md transition ${r.on ? "bg-white/[0.08] text-[#f7f8f8]" : "text-[#6c707a] hover:bg-white/[0.04] hover:text-[#d0d3d8]"}`}
                        >
                            <r.icon className="h-4 w-4" />
                        </Link>
                    ))}
                    <button onClick={() => setPaletteOpen(true)} aria-label="Search" title="Search (Ctrl K)" className="flex h-8 w-8 items-center justify-center rounded-md text-[#6c707a] hover:bg-white/[0.04] hover:text-[#d0d3d8]">
                        <Search className="h-4 w-4" />
                    </button>
                    <Link href="/dashboard/settings" aria-label="Settings" title="Settings" className="mt-auto flex h-8 w-8 items-center justify-center rounded-md text-[#6c707a] hover:bg-white/[0.04] hover:text-[#d0d3d8]">
                        <Settings className="h-4 w-4" />
                    </Link>
                </div>

                <div className="flex min-w-0 flex-1 flex-col pr-1">
                <div className="relative flex h-14 items-center justify-between gap-2 px-2">
                    <Link href="/dashboard" className="min-w-0 flex-1 rounded-md px-2 py-1 hover:bg-white/[0.04]">
                        <span className="block truncate text-[14px] font-[590] text-[#f7f8f8]">ProjectCamp</span>
                    </Link>
                    <Link href="/dashboard/projects/new" aria-label="New project" title="New project" className="flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-[#b4b7bd] hover:bg-white/[0.08] hover:text-white">
                        <Plus className="h-3.5 w-3.5" />
                    </Link>
                    <button onClick={() => setSidebarOpen(false)} className="rounded-md p-1 text-[#8a8f98] hover:bg-white/[0.06] lg:hidden" aria-label="Close menu">
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="relative px-2 pb-2">
                    <button
                        onClick={() => setPaletteOpen(true)}
                        className="flex h-8 w-full items-center gap-2 rounded-md border border-white/[0.06] bg-white/[0.02] px-2 text-[13px] text-[#6c707a] transition-colors hover:border-white/[0.12] hover:text-[#b4b7bd]"
                    >
                        <Search className="h-3.5 w-3.5" />
                        <span className="flex-1 text-left">Search…</span>
                        <kbd className="rounded border border-white/[0.08] px-1 font-mono text-[10px] text-[#6c707a]">Ctrl K</kbd>
                    </button>
                </div>

                <nav className="relative flex-1 space-y-5 overflow-y-auto px-2 py-2 [scrollbar-color:rgba(255,255,255,0.1)_transparent] [scrollbar-width:thin]">
                    <div className="space-y-0.5">
                        <NavItem icon={Home} label="Home" href="/dashboard" active={pathname === "/dashboard"} />
                        <NavItem icon={CheckSquare} label="My tasks" href="/dashboard/tasks" active={pathname.startsWith("/dashboard/tasks")} />
                        <NavItem icon={Bell} label="Inbox" href="/dashboard/notifications" active={pathname.startsWith("/dashboard/notifications")} badge={unreadNotifications} />
                        <NavItem icon={Users} label="Team" href="/dashboard/team" active={pathname.startsWith("/dashboard/team")} />
                    </div>

                    {/* AI: always visible; opens for the current project, else the first one */}
                    <div>
                        <div className="mb-1 flex items-center gap-1.5 px-2 font-mono text-[11px] uppercase tracking-wider text-neutral-500">
                            <Sparkles className="h-3 w-3 text-amber-500" /> AI
                        </div>
                        <div className="space-y-0.5">
                            <NavItem icon={Inbox} label="AI Inbox" href={aiProject ? `/dashboard/projects/${aiProject}/ai-inbox` : "/dashboard/projects/new"} active={pathname.endsWith("/ai-inbox")} />
                            <NavItem icon={Brain} label="AI Learning" href={aiProject ? `/dashboard/projects/${aiProject}/ai-learning` : "/dashboard/projects/new"} active={pathname.endsWith("/ai-learning")} />
                            <NavItem icon={LineChart} label="Forecast" href={aiProject ? `/dashboard/projects/${aiProject}/reports` : "/dashboard/projects/new"} active={pathname.endsWith("/reports")} />
                        </div>
                        {!aiProject && <p className="mt-1 px-2 text-[11px] leading-snug text-neutral-500">Create a project to switch the AI on.</p>}
                    </div>

                    <div>
                        <div className="mb-1 flex items-center justify-between px-2">
                            <Link href="/dashboard/projects" className="font-mono text-[11px] uppercase tracking-wider text-neutral-500 hover:text-neutral-800">
                                Projects
                            </Link>
                            <Link href="/dashboard/projects/new" className="rounded p-0.5 text-neutral-500 hover:bg-neutral-200 hover:text-neutral-800" aria-label="New project">
                                <Plus className="h-3.5 w-3.5" />
                            </Link>
                        </div>
                        <div className="space-y-0.5">
                            {projects.length === 0 && (
                                <Link href="/dashboard/projects/new" className="flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800">
                                    <FolderKanban className="h-4 w-4" /> Create a project
                                </Link>
                            )}
                            {projects.slice(0, 12).map((p) => {
                                const active = pathname.startsWith(`/dashboard/projects/${p._id}`);
                                return (
                                    <Link
                                        key={p._id}
                                        href={`/dashboard/projects/${p._id}/board`}
                                        aria-current={active ? "page" : undefined}
                                        className={`flex h-8 items-center gap-2.5 rounded-lg px-2 text-[13px] font-medium transition-colors ${
                                            active ? "bg-white/[0.07] text-[#f7f8f8]" : "text-[#8a8f98] hover:bg-white/[0.04] hover:text-[#e2e4e7]"
                                        }`}
                                    >
                                        <span className={`h-2.5 w-2.5 shrink-0 rounded-[3px] ${projectColor(p._id)}`} />
                                        <span className="flex-1 truncate">{p.name}</span>
                                        {p.key && <span className="text-[10px] font-medium text-neutral-400">{p.key}</span>}
                                    </Link>
                                );
                            })}
                            {projects.length > 12 && (
                                <Link href="/dashboard/projects" className="block px-2 py-1 text-xs text-neutral-500 hover:text-neutral-800">
                                    View all {projects.length}
                                </Link>
                            )}
                        </div>
                    </div>
                </nav>

                <div className="relative p-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger className="mt-1 flex w-full items-center gap-2.5 rounded-md p-2 text-left outline-none hover:bg-neutral-100">
                            {user?.avatar ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={user.avatar} alt="" className="h-7 w-7 rounded-full object-cover" />
                            ) : (
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-800 text-[11px] font-semibold text-white">
                                    {initialsOf(user)}
                                </span>
                            )}
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-medium text-neutral-900">{displayName}</span>
                                <span className="block truncate text-[11px] text-neutral-500">{user?.email}</span>
                            </span>
                            <ChevronsUpDown className="h-3.5 w-3.5 text-neutral-400" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" side="top" className="w-52">
                            <DropdownMenuLabel className="text-xs font-normal text-slate-500">{user?.email}</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => router.push("/dashboard/settings")}>
                                <Settings className="mr-2 h-4 w-4" /> Settings
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:text-red-600">
                                <LogOut className="mr-2 h-4 w-4" /> Sign out
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
                </div>
            </aside>

            {/* ── Main ── */}
            <div className="flex min-w-0 flex-1 flex-col lg:ml-[264px] lg:py-2 lg:pr-2">
                <div className="flex min-h-screen flex-1 flex-col bg-[#0f1011] lg:min-h-[calc(100vh-1rem)] lg:rounded-xl lg:border lg:border-white/[0.08]">
                <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b border-white/[0.06] bg-[#0f1011]/95 px-4 backdrop-blur sm:px-6 lg:top-2 lg:rounded-t-xl">
                    <button onClick={() => setSidebarOpen(true)} aria-label="Open menu" className="-ml-1 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden">
                        <Menu className="h-4 w-4" />
                    </button>
                    <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1 text-[13px]">
                        {crumbs.map((c, i) => {
                            const last = i === crumbs.length - 1;
                            return (
                                <span key={c.href} className={`${last ? "flex" : "hidden sm:flex"} min-w-0 items-center gap-1`}>
                                    {/* on phones only the current page is shown */}
                                    {i > 0 && <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-slate-300 ${last ? "hidden sm:block" : ""}`} />}
                                    {last ? (
                                        <span className="truncate font-medium text-slate-900" aria-current="page">{c.label}</span>
                                    ) : (
                                        <Link href={c.href} className="truncate text-slate-500 hover:text-slate-900">{c.label}</Link>
                                    )}
                                </span>
                            );
                        })}
                    </nav>
                    <button onClick={() => setPaletteOpen(true)} aria-label="Search" className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden">
                        <Search className="h-4 w-4" />
                    </button>
                    <Link href="/dashboard/notifications" aria-label={`Inbox, ${unreadNotifications} unread`} className="relative rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                        <Bell className="h-4 w-4" />
                        {unreadNotifications > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-blue-600 ring-2 ring-white" />}
                    </Link>
                    <Link
                        href="/dashboard/projects/new"
                        className="hidden h-8 items-center gap-1.5 rounded-md bg-slate-900 px-3 text-[13px] font-medium text-white shadow-sm transition hover:bg-slate-800 sm:inline-flex"
                    >
                        <Plus className="h-3.5 w-3.5" /> New project
                    </Link>
                </header>

                <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
                </div>
            </div>

            {liveToast && (
                <div
                    role="status"
                    className="fixed bottom-6 right-6 z-50 flex w-80 items-start gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-xl animate-in fade-in slide-in-from-bottom-5 duration-300"
                >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-50">
                        <Bell className="h-4 w-4 text-blue-600" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{liveToast.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{liveToast.message}</p>
                    </div>
                    <button onClick={() => setLiveToast(null)} className="text-slate-400 hover:text-slate-600" aria-label="Dismiss">
                        <X className="h-4 w-4" />
                    </button>
                </div>
            )}

            {paletteOpen && <CommandPalette open onClose={() => setPaletteOpen(false)} />}
            <AIAssistantPanel />
        </div>
    );
}
