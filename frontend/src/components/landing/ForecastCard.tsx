import { CalendarDays } from "lucide-react";

/** Static illustration of the Reports forecast panel. */
export function ForecastCard() {
    const bars = [4, 9, 18, 26, 21, 13, 6, 3];
    const max = Math.max(...bars);
    return (
        <div className="rounded-xl border border-white/10 bg-[#0d0e12] p-6 shadow-[0_30px_80px_-20px_rgba(79,70,229,0.35)]">
            <div className="flex items-center justify-between">
                <div>
                    <div className="text-sm font-semibold text-white">When will Website Redesign be done?</div>
                    <div className="mt-1 text-xs text-zinc-500">2,000 simulations · last 8 weeks of throughput</div>
                </div>
                <CalendarDays className="h-4 w-4 text-zinc-500" />
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3">
                {[
                    ["50% likely", "Feb 14"],
                    ["85% likely", "Feb 26"],
                    ["By Mar 1", "91%"],
                ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                        <div className="text-[11px] text-zinc-500">{k}</div>
                        <div className="mt-1 text-lg font-semibold tabular-nums text-white">{v}</div>
                    </div>
                ))}
            </div>
            <div className="mt-6 flex h-32 items-end gap-2" aria-hidden="true">
                {bars.map((b, i) => (
                    <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                        <div className="w-full flex-none rounded-t bg-indigo-500/80" style={{ height: `${Math.round((b / max) * 85)}%` }} />
                        <span className="text-[10px] text-zinc-600">W{i + 1}</span>
                    </div>
                ))}
            </div>
            <p className="mt-4 text-[11px] text-zinc-600">Illustration · finish-week probability</p>
        </div>
    );
}
