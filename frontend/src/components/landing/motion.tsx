"use client";

import { useEffect, useRef, useState } from "react";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Writes the element's scroll progress (0 → 1) into the CSS variable `--p` without re-rendering.
 * Tall element: 0 when its top reaches the viewport top, 1 when its bottom reaches the viewport bottom.
 * Short element: 0 when it enters from below, 1 when its top reaches the viewport top.
 * Optional `onProgress` gets the same number (use it sparingly, e.g. to switch a step).
 */
export function useScrollVar<T extends HTMLElement>(onProgress?: (p: number) => void) {
    const ref = useRef<T>(null);
    const cb = useRef(onProgress);
    useEffect(() => {
        cb.current = onProgress;
    });
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (reducedMotion()) {
            el.style.setProperty("--p", "1");
            cb.current?.(1);
            return;
        }
        let raf = 0;
        const update = () => {
            raf = 0;
            const r = el.getBoundingClientRect();
            const vh = window.innerHeight;
            const travel = r.height - vh;
            const p = travel > 0 ? -r.top / travel : 1 - r.top / vh;
            const v = Math.min(1, Math.max(0, p));
            el.style.setProperty("--p", v.toFixed(4));
            cb.current?.(v);
        };
        const onScroll = () => {
            if (!raf) raf = requestAnimationFrame(update);
        };
        update();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
            cancelAnimationFrame(raf);
        };
    }, []);
    return ref;
}

/** Fades and lifts its children in once they scroll into view. */
export function Reveal({ children, className = "", delay = 0, as: Tag = "div" }: { children: React.ReactNode; className?: string; delay?: number; as?: "div" | "section" | "li" }) {
    const ref = useRef<HTMLDivElement>(null);
    const [shown, setShown] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const io = new IntersectionObserver(
            ([e]) => {
                if (e.isIntersecting) {
                    setShown(true);
                    io.disconnect();
                }
            },
            { rootMargin: "0px 0px -12% 0px" }
        );
        io.observe(el);
        return () => io.disconnect();
    }, []);
    return (
        <Tag
            ref={ref as React.Ref<HTMLDivElement & HTMLLIElement>}
            data-in={shown ? "true" : undefined}
            className={`transition-[opacity,transform,filter] duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${shown ? "translate-y-0 opacity-100 blur-0" : "translate-y-10 opacity-0 blur-[6px]"} motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:blur-0 motion-reduce:transition-none ${className}`}
            style={{ transitionDelay: `${delay}ms` }}
        >
            {children}
        </Tag>
    );
}

/** Big statement whose words light up one by one as you scroll past it (Apple style). */
export function WordReveal({ text, className = "" }: { text: string; className?: string }) {
    const ref = useScrollVar<HTMLDivElement>();
    const words = text.split(" ");
    return (
        <div ref={ref} className="relative h-[180vh]">
            <div className="sticky top-0 flex h-screen items-center">
                <p className={className}>
                    {words.map((w, i) => (
                        <span
                            key={i}
                            className="transition-opacity duration-150"
                            style={{ opacity: `clamp(0.14, calc(var(--p, 0) * ${words.length * 1.25} - ${i}), 1)` }}
                        >
                            {w}{" "}
                        </span>
                    ))}
                </p>
            </div>
        </div>
    );
}

/** Counts up to `to` when it scrolls into view. */
export function CountUp({ to, suffix = "", format = (n: number) => n.toLocaleString("en-US") }: { to: number; suffix?: string; format?: (n: number) => string }) {
    const ref = useRef<HTMLSpanElement>(null);
    const [n, setN] = useState(0);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        let raf = 0;
        const io = new IntersectionObserver(([e]) => {
            if (!e.isIntersecting) return;
            io.disconnect();
            if (reducedMotion()) {
                setN(to);
                return;
            }
            const start = performance.now();
            const tick = (t: number) => {
                const k = Math.min(1, (t - start) / 1400);
                setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
                if (k < 1) raf = requestAnimationFrame(tick);
            };
            raf = requestAnimationFrame(tick);
        });
        io.observe(el);
        return () => {
            io.disconnect();
            cancelAnimationFrame(raf);
        };
    }, [to]);
    return (
        <span ref={ref} className="tabular-nums">
            {format(n)}
            {suffix}
        </span>
    );
}
