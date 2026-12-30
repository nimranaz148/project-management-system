import { CalendarDays } from "lucide-react";

/** Static illustration of the Reports forecast panel. */
export function ForecastCard() {
    const bars = [4, 9, 18, 26, 21, 13, 6, 3];
    const max = Math.max(...bars);
    return (
        <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.25)]">
            <div className="flex items-center justify-between">
                <div>
                    <div className="text-sm font-semibold text-neutral-900">When will Website Redesign be done?</div>
                    <div className="mt-1 text-xs text-neutral-500">2,000 simulations · last 8 weeks of throughput</div>
                </div>
                <CalendarDays className="h-4 w-4 text-neutral-400" />
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3">
                {[
                    ["50% likely", "Feb 14"],
                    ["85% likely", "Feb 26"],
                    ["By Mar 1", "91%"],
                ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                        <div className="text-[11px] text-neutral-500">{k}</div>
                        <div className="mt-1 text-lg font-semibold tabular-nums text-neutral-900">{v}</div>
                    </div>
                ))}
            </div>
            <div className="mt-6 flex h-32 items-end gap-2" aria-hidden="true">
                {bars.map((b, i) => (
                    <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                        <div className="w-full flex-none rounded-t bg-neutral-900" style={{ height: `${Math.round((b / max) * 85)}%` }} />
                        <span className="text-[10px] text-neutral-400">W{i + 1}</span>
                    </div>
                ))}
            </div>
            <p className="mt-4 text-[11px] text-neutral-400">Illustration · finish-week probability</p>
        </div>
    );
}
