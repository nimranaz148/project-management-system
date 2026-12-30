"use client";

import { useEffect, useRef } from "react";
import { Bento } from "./Bento";
import { useScrollVar } from "./motion";

/** Pinned section whose row of feature cards slides sideways as you scroll down (Framer style). */
export function FeatureGallery() {
    const ref = useScrollVar<HTMLElement>();
    const track = useRef<HTMLDivElement>(null);

    // How far the row has to travel: its width minus the viewport, in px
    useEffect(() => {
        const set = () => {
            const el = track.current;
            const host = ref.current;
            if (!el || !host) return;
            host.style.setProperty("--dist", String(Math.max(0, el.scrollWidth - window.innerWidth + 48)));
        };
        set();
        window.addEventListener("resize", set);
        return () => window.removeEventListener("resize", set);
    }, [ref]);

    return (
        <section ref={ref} id="features" className="relative h-[300vh]">
            <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
                <div className="mx-auto mb-[min(3rem,5vh)] w-full max-w-7xl px-6">
                    <div className="text-sm font-medium text-zinc-500">The product</div>
                    <h2 className="mt-3 max-w-3xl text-balance text-[clamp(32px,min(5.5vw,9vh),80px)] font-semibold leading-[0.98] tracking-[-0.045em] text-white">
                        Everything a team needs.{" "}
                        <span className="text-zinc-500">Nothing it doesn&apos;t.</span>
                    </h2>
                </div>
                <div
                    ref={track}
                    className="w-max pl-[max(24px,calc((100vw-80rem)/2+24px))] will-change-transform"
                    style={{ transform: "translateX(calc(var(--p, 0) * var(--dist, 0) * -1px))" }}
                >
                    <Bento row />
                </div>
            </div>
        </section>
    );
}
