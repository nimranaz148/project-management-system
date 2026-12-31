"use client";

import { useEffect, useRef } from "react";

/**
 * Shows its child tilted back in 3D and lets it settle flat as it scrolls into place.
 * Progress is written to a CSS variable (no React re-renders); reduced motion shows it flat.
 */
export function TiltIn({ children, className = "" }: { children: React.ReactNode; className?: string }) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            el.style.setProperty("--t", "1");
            return;
        }
        let raf = 0;
        const update = () => {
            raf = 0;
            const top = el.getBoundingClientRect().top;
            const vh = window.innerHeight;
            // 0 while the top sits low in the viewport, 1 once it has risen to ~15% from the top
            const t = Math.min(1, Math.max(0, (vh * 0.95 - top) / (vh * 0.8)));
            el.style.setProperty("--t", t.toFixed(4));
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

    return (
        <div ref={ref} className={`[perspective:2200px] ${className}`}>
            <div
                className="will-change-transform"
                style={{
                    transform: "rotateX(calc((1 - var(--t, 0)) * 16deg)) scale(calc(0.94 + var(--t, 0) * 0.06)) translateY(calc((1 - var(--t, 0)) * 24px))",
                    transformOrigin: "50% 0%",
                }}
            >
                {children}
            </div>
        </div>
    );
}
