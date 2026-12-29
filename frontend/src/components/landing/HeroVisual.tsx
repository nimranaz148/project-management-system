import { Bell, Bot, Check, TrendingUp } from "lucide-react";
import { ProductMock } from "./ProductMock";

/** The hero image: the board mock with a glowing frame, a light perspective tilt and floating AI cards around it. */
export function HeroVisual() {
    return (
        <div className="relative mx-auto max-w-6xl [perspective:2000px]">
            {/* glow behind the frame */}
            <div className="pointer-events-none absolute -inset-x-10 -top-10 bottom-10 rounded-[40px] bg-[radial-gradient(ellipse_at_center,rgba(99,102,241,0.35),transparent_65%)] blur-2xl" aria-hidden="true" />

            <div className="relative rounded-2xl bg-gradient-to-b from-white/20 via-white/[0.06] to-transparent p-px shadow-[0_40px_120px_-20px_rgba(79,70,229,0.45)] [transform:rotateX(8deg)] [transform-origin:top_center]">
                <div className="overflow-hidden rounded-2xl">
                    <ProductMock />
                </div>
                {/* moving light along the top edge */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px overflow-hidden rounded-t-2xl" aria-hidden="true">
                    <div className="pc-beam h-px w-1/4 bg-gradient-to-r from-transparent via-indigo-300 to-transparent" />
                </div>
            </div>

            {/* floating cards (decorative) */}
            <div aria-hidden="true">
                <div className="pc-float absolute -left-6 top-24 hidden w-64 rounded-xl border border-white/10 bg-[#0f1016]/90 p-3.5 shadow-2xl shadow-black/50 backdrop-blur-md lg:block xl:-left-16">
                    <div className="flex items-center gap-2 text-[11px] font-medium text-indigo-300">
                        <Bot className="h-3.5 w-3.5" /> AI Teammate · proposal
                    </div>
                    <p className="mt-2 text-[13px] font-medium text-white">Break down “Checkout flow redesign”</p>
                    <ul className="mt-2.5 space-y-1.5">
                        {["Audit current funnel drop-off", "Single-page address + payment", "Stripe test-mode wiring"].map((s) => (
                            <li key={s} className="flex items-center gap-2 text-[12px] text-zinc-300">
                                <span className="flex h-3.5 w-3.5 items-center justify-center rounded-[4px] border border-white/15">
                                    <Check className="h-2.5 w-2.5 text-indigo-300" />
                                </span>
                                {s}
                            </li>
                        ))}
                    </ul>
                    <div className="mt-3 flex gap-1.5">
                        <span className="rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-zinc-900">Apply</span>
                        <span className="rounded-md border border-white/10 px-2 py-1 text-[11px] text-zinc-300">Edit</span>
                        <span className="rounded-md border border-white/10 px-2 py-1 text-[11px] text-zinc-300">Reject</span>
                    </div>
                </div>

                <div className="pc-float-slow absolute -right-4 top-10 hidden w-60 rounded-xl border border-white/10 bg-[#0f1016]/90 p-3.5 shadow-2xl shadow-black/50 backdrop-blur-md lg:block xl:-right-14">
                    <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-[11px] font-medium text-emerald-300">
                            <TrendingUp className="h-3.5 w-3.5" /> Delivery forecast
                        </span>
                        <span className="text-[10px] text-zinc-500">2,000 runs</span>
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-2xl font-semibold tabular-nums text-white">91%</span>
                        <span className="text-[12px] text-zinc-400">chance by Mar 1</span>
                    </div>
                    <div className="mt-2.5 flex h-8 items-end gap-1">
                        {[3, 6, 11, 16, 13, 8, 4, 2].map((h, i) => (
                            <span key={i} className={`flex-1 rounded-sm ${i < 6 ? "bg-emerald-400/70" : "bg-white/15"}`} style={{ height: `${h * 6}%` }} />
                        ))}
                    </div>
                </div>

                <div className="pc-float absolute -right-2 bottom-16 hidden w-64 rounded-xl border border-white/10 bg-[#0f1016]/90 p-3 shadow-2xl shadow-black/50 backdrop-blur-md md:block xl:-right-10">
                    <div className="flex items-start gap-2.5">
                        <span className="pc-pulse-ring mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-500/20">
                            <Bell className="h-3 w-3 text-indigo-300" />
                        </span>
                        <div>
                            <p className="text-[12px] font-medium text-white">WEB-12 is at risk</p>
                            <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">Due in 2 days, estimate says 4. Move the date or reassign?</p>
                            <div className="mt-2 flex gap-1.5">
                                <span className="rounded bg-indigo-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">Review</span>
                                <span className="rounded border border-white/10 px-1.5 py-0.5 text-[10px] text-zinc-400">Later</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
