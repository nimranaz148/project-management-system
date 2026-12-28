"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { getCurrentUser, logoutUser } from "@/services/auth.service";
import { initSocket, disconnectSocket } from "@/services/socket.service";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    LayoutDashboard,
    FolderKanban,
    CheckSquare,
    Users,
    Bell,
    Settings,
    LogOut,
    User,
    Zap,
    ChevronDown,
    Search,
    Menu,
} from "lucide-react";
import { CommandPalette } from "@/components/search/CommandPalette";
import { getMyNotifications, NotificationData } from "@/services/notification.service";
import { usePolling } from "@/hooks/usePolling";
import { AIAssistantPanel } from "@/components/ai/AIAssistantPanel";
import { X } from "lucide-react";

interface UserType {
    _id: string;
    username: string;
    email: string;
    avatar?: string;
}

function NavItem({ icon: Icon, label, href, active, badge }: { icon: React.ElementType; label: string; href: string; active?: boolean; badge?: number }) {
    return (
        <Link href={href} className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-all ${
            active ? "bg-[#113248] text-white font-semibold shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium"
        }`}>
            <div className="flex items-center gap-3">
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.5 : 2} />
                {label}
            </div>
            {badge && badge > 0 ? (
                <div className={`min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center text-[10px] font-extrabold shadow-sm ${active ? 'bg-white text-[#113248]' : 'bg-red-500 text-white'}`}>
                    {badge > 99 ? '99+' : badge}
                </div>
            ) : null}
        </Link>
    );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const [user, setUser] = useState<UserType | null>(null);
    const [loading, setLoading] = useState(true);
    const [unreadNotifications, setUnreadNotifications] = useState(0);
    const [liveToast, setLiveToast] = useState<{title: string, message: string} | null>(null);
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [drawerPath, setDrawerPath] = useState<string | null>(null);
    const sidebarOpen = drawerPath === pathname;
    const setSidebarOpen = (open: boolean) => setDrawerPath(open ? pathname : null);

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

    useEffect(() => {
        const fetchUserAndNotifications = async () => {
            try {
                const res = await getCurrentUser();
                const userData = res.data?.user || res.data?.data?.user;
                setUser(userData);

                // Fetch initial notifications count
                try {
                    const notifRes = await getMyNotifications();
                    const count = notifRes.data?.data?.unreadCount ?? notifRes.data?.unreadCount ?? 0;
                    setUnreadNotifications(count);
                } catch (e) {
                    console.error("Failed to fetch notifications count", e);
                }
            } catch (error) {
                router.push("/auth");
            } finally {
                setLoading(false);
            }
        };
        fetchUserAndNotifications();
    }, [router]);

    useEffect(() => {
        if (!user?._id) return;
        const socket = initSocket();
        
        const handleNewNotification = (notif: { title: string; message: string }) => {
            setUnreadNotifications(prev => prev + 1);
            setLiveToast({ title: notif.title, message: notif.message });
            
            // Auto hide toast after 5 seconds
            setTimeout(() => {
                setLiveToast(null);
            }, 5000);
        };

        socket.on("new_notification", handleNewNotification);

        return () => {
            socket.off("new_notification", handleNewNotification);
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

    if (loading) {
        return (
            <div className="min-h-screen bg-[#fafafa] flex items-center justify-center">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
                    <p className="text-slate-500 text-sm font-bold tracking-widest uppercase">Loading workspace</p>
                </div>
            </div>
        );
    }

    const initials = user?.username?.slice(0, 2).toUpperCase() || "U";

    return (
        <div className="min-h-screen bg-[#fafafa] text-slate-900 flex selection:bg-slate-200 font-sans">
            {/* ── Sidebar ──────────────────────────────────────── */}
            {sidebarOpen && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setSidebarOpen(false)} aria-hidden="true" />}
            <aside className={`w-64 bg-white border-r border-slate-200 fixed h-full flex flex-col z-40 transition-transform lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
                {/* Header / Logo */}
                <div className="bg-[#113248] py-6 px-5 flex flex-col justify-center shadow-md z-10 relative">
                    <Link href="/" className="flex flex-col gap-1.5 hover:opacity-90 transition-opacity">
                        <div className="flex items-center gap-2 text-white">
                            <Zap className="w-5 h-5 fill-current" />
                            <span className="text-xl font-bold tracking-tight font-syne">Project Camp</span>
                        </div>
                        <span className="text-[10px] text-slate-300 font-bold tracking-[0.2em] uppercase">Admin Console</span>
                    </Link>
                </div>

                <div className="px-4 pt-5">
                    <button onClick={() => setPaletteOpen(true)} className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-400 transition-colors hover:border-slate-300 hover:text-slate-600">
                        <Search className="h-4 w-4" />
                        <span className="flex-1 text-left">Search…</span>
                        <kbd className="rounded border border-slate-200 bg-white px-1.5 text-[10px] font-bold">Ctrl K</kbd>
                    </button>
                </div>

                {/* Nav Items */}
                <nav className="flex-1 px-4 py-6 space-y-7 overflow-y-auto custom-scrollbar">
                    {/* OVERVIEW */}
                    <div className="space-y-2">
                        <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-3">Overview</h4>
                        <div className="space-y-1">
                            <NavItem icon={LayoutDashboard} label="Dashboard" href="/dashboard" active={pathname === "/dashboard"} />
                            <NavItem icon={FolderKanban} label="Projects" href="/dashboard/projects" active={pathname.startsWith("/dashboard/projects")} />
                            <NavItem icon={CheckSquare} label="My Tasks" href="/dashboard/tasks" active={pathname.startsWith("/dashboard/tasks")} />
                        </div>
                    </div>

                    {/* PEOPLE */}
                    <div className="space-y-2">
                        <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-3">People</h4>
                        <div className="space-y-1">
                            <NavItem icon={Users} label="Team" href="/dashboard/team" active={pathname.startsWith("/dashboard/team")} />
                            <NavItem icon={Bell} label="Notifications" href="/dashboard/notifications" active={pathname.startsWith("/dashboard/notifications")} badge={unreadNotifications} />
                        </div>
                    </div>

                    {/* SYSTEM */}
                    <div className="space-y-2">
                        <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-3">System</h4>
                        <div className="space-y-1">
                            <NavItem icon={Settings} label="Settings" href="/dashboard/settings" active={pathname.startsWith("/dashboard/settings")} />
                        </div>
                    </div>
                </nav>

                {/* Footer User / Sign Out */}
                <div className="p-4 border-t border-slate-100 mt-auto">
                    <button onClick={handleLogout} className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors text-sm font-semibold group">
                        <div className="flex items-center gap-3">
                            <LogOut className="w-[18px] h-[18px] text-slate-400 group-hover:text-slate-700" strokeWidth={2.5} />
                            Sign out
                        </div>
                        <div className="flex items-center gap-2">
                             <div className="w-6 h-6 bg-[#113248] text-white rounded-full flex items-center justify-center text-[10px] font-bold">
                                {initials}
                             </div>
                        </div>
                    </button>
                </div>
            </aside>

            {/* ── Main Content ──────────────────────────────────── */}
            <main className="flex-1 min-w-0 p-4 pt-20 sm:p-6 sm:pt-20 lg:ml-64 lg:p-10 relative">
                <div className="fixed inset-x-0 top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
                    <button onClick={() => setSidebarOpen(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-slate-100"><Menu className="h-5 w-5" /></button>
                    <span className="font-syne text-lg font-bold text-[#113248]">Project Camp</span>
                    <button onClick={() => setPaletteOpen(true)} aria-label="Search" className="rounded-lg p-2 hover:bg-slate-100"><Search className="h-5 w-5" /></button>
                </div>
                {/* Subtle background glow for premium feel */}
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-gradient-to-br from-indigo-100/40 to-purple-100/40 rounded-full blur-[100px] -z-10 pointer-events-none" />
                {children}
            </main>

            {liveToast && (
                <div className="fixed bottom-6 right-6 w-80 bg-white border border-slate-200/80 p-4 rounded-2xl shadow-2xl z-50 flex items-start gap-3 animate-in slide-in-from-bottom-5 fade-in duration-300">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                        <Bell className="w-5 h-5 text-indigo-600" />
                    </div>
                    <div className="flex-1 min-w-0 pt-0.5">
                        <h4 className="font-bold text-slate-900 text-sm truncate">{liveToast.title}</h4>
                        <p className="text-slate-600 text-xs mt-1 line-clamp-2">{liveToast.message}</p>
                    </div>
                    <button onClick={() => setLiveToast(null)} className="text-slate-400 hover:text-slate-600 shrink-0">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {paletteOpen && <CommandPalette open onClose={() => setPaletteOpen(false)} />}
            <AIAssistantPanel />
        </div>
    );
}
