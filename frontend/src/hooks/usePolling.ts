"use client";

import { useEffect, useRef } from "react";
import { isSocketConnected } from "@/services/socket.service";

/**
 * Calls `callback` every `intervalMs` while the live socket is NOT connected and the tab is
 * visible, plus once when the tab becomes visible again. With a working socket it does
 * nothing, so pages can use both without double work.
 */
export function usePolling(callback: () => unknown, intervalMs: number, enabled = true) {
    const saved = useRef(callback);

    useEffect(() => {
        saved.current = callback;
    }, [callback]);

    useEffect(() => {
        if (!enabled) return;
        const tick = () => {
            if (document.visibilityState === "visible" && !isSocketConnected()) {
                Promise.resolve(saved.current()).catch(() => {});
            }
        };
        const id = window.setInterval(tick, intervalMs);
        document.addEventListener("visibilitychange", tick);
        return () => {
            window.clearInterval(id);
            document.removeEventListener("visibilitychange", tick);
        };
    }, [intervalMs, enabled]);
}
