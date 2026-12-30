import type { TaskData } from "@/services/task.service";

/** Linear-style priority glyph: signal bars, or an urgent mark for critical. */
export function PriorityIcon({ priority, className = "" }: { priority?: TaskData["priority"]; className?: string }) {
    if (priority === "critical") {
        return (
            <span className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] bg-red-500 text-[9px] font-bold leading-none text-white ${className}`} title="Critical">
                !
            </span>
        );
    }
    const level = priority === "high" ? 3 : priority === "medium" ? 2 : 1;
    return (
        <span className={`inline-flex h-3.5 items-end gap-[2px] ${className}`} title={priority ? `${priority[0].toUpperCase()}${priority.slice(1)} priority` : "No priority"}>
            {[1, 2, 3].map((b) => (
                <span key={b} className={`w-[3px] rounded-sm ${b <= level ? "bg-slate-600" : "bg-slate-300"}`} style={{ height: `${b * 4 + 2}px` }} />
            ))}
        </span>
    );
}

const AVATAR_COLORS = ["bg-indigo-500", "bg-emerald-500", "bg-amber-500", "bg-rose-500", "bg-sky-500", "bg-violet-500", "bg-teal-500"];

/** Initials avatar with a stable colour per name. */
export function Initials({ name, size = "h-5 w-5 text-[9px]" }: { name?: string; size?: string }) {
    if (!name) {
        return <span className={`inline-flex items-center justify-center rounded-full border border-dashed border-slate-300 bg-white ${size}`} title="Unassigned" />;
    }
    const initials = name
        .split(/\s+/)
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
    const color = AVATAR_COLORS[[...name].reduce((h, c) => (h + c.charCodeAt(0)) % 997, 0) % AVATAR_COLORS.length];
    return (
        <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${color} ${size}`} title={name}>
            {initials}
        </span>
    );
}
