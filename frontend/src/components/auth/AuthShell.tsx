import { Bot, Brain, Inbox } from "lucide-react";
import { Logo } from "@/components/landing/Logo";

/**
 * Split-screen frame for every auth page: the form on a calm white side, product value on a
 * dark side (hidden on small screens so the form always comes first).
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
    return (
        <div className="grid min-h-screen bg-white lg:grid-cols-[1fr_1.05fr]">
            <div className="flex flex-col px-6 py-8 sm:px-12">
                <Logo />
                <div className="flex flex-1 items-center justify-center py-10">
                    <div className="w-full max-w-[380px]">{children}</div>
                </div>
                <p className="text-xs text-slate-400">© {new Date().getFullYear()} ProjectCamp · Open source under MIT</p>
            </div>
            <aside className="relative hidden overflow-hidden bg-[#0f0f10] lg:flex lg:flex-col lg:justify-between lg:p-12">
                <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:56px_56px]" />
                <div className="relative font-mono text-[12px] uppercase tracking-wider text-blue-400">
                    Project management with an AI teammate
                </div>
                <div className="relative">
                    <h2 className="max-w-md text-balance text-4xl font-semibold leading-tight tracking-tight text-white">
                        The AI that asks before it acts.
                    </h2>
                    <p className="mt-4 max-w-md text-base leading-relaxed text-zinc-400">
                        Boards, reports and delivery forecasts, with an AI teammate that proposes plans and learns from how your team works.
                    </p>
                    <div className="mt-10 space-y-3">
                        {[
                            { icon: Bot, title: "AI Teammate", text: "Breaks work into subtasks you can edit before applying" },
                            { icon: Brain, title: "Learns behind a gate", text: "Lessons need evidence, tests and an admin's approval" },
                            { icon: Inbox, title: "AI Inbox", text: "Spots stale and at-risk work, then asks for your yes" },
                        ].map((f) => (
                            <div key={f.title} className="flex items-start gap-3 rounded-lg border border-white/[0.07] bg-white/[0.03] p-4 backdrop-blur">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-500/15">
                                    <f.icon className="h-4 w-4 text-blue-300" />
                                </span>
                                <div>
                                    <div className="text-sm font-semibold text-white">{f.title}</div>
                                    <div className="mt-0.5 text-sm text-zinc-400">{f.text}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                <p className="relative text-xs text-zinc-600">Built with Next.js, Express, MongoDB, Groq and the Model Context Protocol.</p>
            </aside>
        </div>
    );
}

/** Shared field styles for auth forms. */
export const authInput =
    "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10";
export const authLabel = "mb-1.5 block text-sm font-medium text-slate-700";
export const authPrimary =
    "inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60";
