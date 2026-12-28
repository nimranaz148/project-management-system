"use client";

import { useEffect, useRef, useState } from "react";

// Single-series charts: one validated categorical slot (reference palette slot 1).
// Values/labels use text inks, never the series color.
const SERIES = "#257de0";
const GRID = "#e2e8f0";
const TEXT_SECONDARY = "#64748b";
const TEXT_PRIMARY = "#0f172a";

const niceMax = (v: number) => {
    if (v <= 4) return 4;
    const pow = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / pow;
    return (n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
};

/** Rendered width of an element, kept in state so render never reads a ref. */
function useWidth(ref: React.RefObject<HTMLDivElement | null>, fallback: number) {
    const [width, setWidth] = useState(fallback);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        ro.observe(el);
        return () => ro.disconnect();
    }, [ref]);
    return width;
}

const shortDate = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });

interface Tip {
    x: number;
    y: number;
    label: string;
    value: string;
}

function Tooltip({ tip }: { tip: Tip | null }) {
    if (!tip) return null;
    return (
        <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-lg"
            style={{ left: tip.x, top: tip.y - 10 }}
            role="status"
        >
            <div className="text-sm font-bold" style={{ color: TEXT_PRIMARY }}>{tip.value}</div>
            <div className="text-[11px] font-medium" style={{ color: TEXT_SECONDARY }}>{tip.label}</div>
        </div>
    );
}

/** Line chart with a snapping crosshair. data: [{ label (ISO date), value }] */
export function LineChart({ data, valueLabel, height = 220 }: { data: { label: string; value: number }[]; valueLabel: string; height?: number }) {
    const ref = useRef<HTMLDivElement>(null);
    const [hover, setHover] = useState<number | null>(null);
    const W = 640;
    const H = height;
    const pad = { l: 36, r: 12, t: 12, b: 26 };
    const max = niceMax(Math.max(1, ...data.map((d) => d.value)));
    const x = (i: number) => pad.l + (i / Math.max(1, data.length - 1)) * (W - pad.l - pad.r);
    const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
    const path = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(" ");
    const ticks = [0, max / 2, max];
    const labelEvery = Math.ceil(data.length / 6);

    const onMove = (clientX: number) => {
        const box = ref.current?.getBoundingClientRect();
        if (!box || !data.length) return;
        const px = ((clientX - box.left) / box.width) * W;
        const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (data.length - 1));
        setHover(Math.max(0, Math.min(data.length - 1, i)));
    };

    const k = useWidth(ref, W) / W;
    const tip: Tip | null =
        hover === null
            ? null
            : { x: x(hover) * k, y: y(data[hover].value) * k, label: shortDate(data[hover].label), value: `${data[hover].value} ${valueLabel}` };

    return (
        <div
            ref={ref}
            className="relative outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
            onPointerMove={(e) => onMove(e.clientX)}
            onPointerLeave={() => setHover(null)}
            tabIndex={0}
            onKeyDown={(e) => {
                if (e.key === "ArrowRight") setHover((h) => Math.min(data.length - 1, (h ?? -1) + 1));
                if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? data.length) - 1));
            }}
            onBlur={() => setHover(null)}
            aria-label={`Line chart of ${valueLabel}. Use arrow keys to read values.`}
        >
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-hidden="true">
                {ticks.map((t) => (
                    <g key={t}>
                        <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
                        <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill={TEXT_SECONDARY}>{Math.round(t)}</text>
                    </g>
                ))}
                {data.map((d, i) =>
                    i % labelEvery === 0 ? (
                        <text key={d.label} x={x(i)} y={H - 6} textAnchor="middle" fontSize={11} fill={TEXT_SECONDARY}>{shortDate(d.label)}</text>
                    ) : null
                )}
                <path d={`${path} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={SERIES} opacity={0.08} />
                <path d={path} fill="none" stroke={SERIES} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {hover !== null && (
                    <g>
                        <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke={TEXT_SECONDARY} strokeWidth={1} strokeDasharray="3 3" />
                        <circle cx={x(hover)} cy={y(data[hover].value)} r={5} fill={SERIES} stroke="#fff" strokeWidth={2} />
                    </g>
                )}
            </svg>
            <Tooltip tip={tip} />
        </div>
    );
}

/** Vertical bar chart, per-bar hover/focus tooltip. */
export function BarChart({ data, valueLabel, height = 220 }: { data: { label: string; value: number }[]; valueLabel: string; height?: number }) {
    const ref = useRef<HTMLDivElement>(null);
    const [hover, setHover] = useState<number | null>(null);
    const W = 640;
    const H = height;
    const pad = { l: 36, r: 12, t: 12, b: 26 };
    const max = niceMax(Math.max(1, ...data.map((d) => d.value)));
    const slot = (W - pad.l - pad.r) / Math.max(1, data.length);
    const barW = Math.min(36, slot * 0.6);
    const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
    const base = y(0);
    const k = useWidth(ref, W) / W;

    return (
        <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Bar chart of ${valueLabel}`}>
                {[0, max / 2, max].map((t) => (
                    <g key={t}>
                        <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
                        <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill={TEXT_SECONDARY}>{Math.round(t)}</text>
                    </g>
                ))}
                {data.map((d, i) => {
                    const cx = pad.l + slot * i + slot / 2;
                    const top = y(d.value);
                    const h = Math.max(0, base - top);
                    const r = Math.min(4, h, barW / 2);
                    // Rounded data-end only (top), square at the baseline
                    const bar = h > 0
                        ? `M${cx - barW / 2},${base} V${top + r} Q${cx - barW / 2},${top} ${cx - barW / 2 + r},${top} H${cx + barW / 2 - r} Q${cx + barW / 2},${top} ${cx + barW / 2},${top + r} V${base} Z`
                        : "";
                    return (
                        <g
                            key={d.label}
                            tabIndex={0}
                            onPointerEnter={() => setHover(i)}
                            onFocus={() => setHover(i)}
                            onBlur={() => setHover(null)}
                            className="outline-none"
                            aria-label={`${shortDate(d.label)}: ${d.value} ${valueLabel}`}
                        >
                            {/* Hit area larger than the bar */}
                            <rect x={cx - slot / 2} y={pad.t} width={slot} height={H - pad.t - pad.b} fill="transparent" />
                            {bar && <path d={bar} fill={SERIES} opacity={hover === null || hover === i ? 1 : 0.55} />}
                            <text x={cx} y={H - 6} textAnchor="middle" fontSize={11} fill={TEXT_SECONDARY}>{shortDate(d.label)}</text>
                        </g>
                    );
                })}
            </svg>
            {hover !== null && (
                <Tooltip
                    tip={{
                        x: (pad.l + slot * hover + slot / 2) * k,
                        y: y(data[hover].value) * k,
                        label: `Week of ${shortDate(data[hover].label)}`,
                        value: `${data[hover].value} ${valueLabel}`,
                    }}
                />
            )}
        </div>
    );
}

/** Horizontal bars with direct value labels (category names on the left). */
export function HBarList({ items }: { items: { label: string; value: number }[] }) {
    const max = Math.max(1, ...items.map((i) => i.value));
    return (
        <ul className="space-y-3">
            {items.map((item) => (
                <li key={item.label} className="grid grid-cols-[96px_1fr_36px] items-center gap-3" title={`${item.label}: ${item.value}`}>
                    <span className="truncate text-sm font-semibold" style={{ color: TEXT_SECONDARY }}>{item.label}</span>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full" style={{ width: `${(item.value / max) * 100}%`, background: SERIES }} />
                    </div>
                    <span className="text-right text-sm font-bold tabular-nums" style={{ color: TEXT_PRIMARY }}>{item.value}</span>
                </li>
            ))}
        </ul>
    );
}
