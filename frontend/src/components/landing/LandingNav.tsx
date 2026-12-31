"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Logo } from "./Logo";

const LINKS = [
    { href: "#features", label: "Product" },
    { href: "#ai", label: "AI" },
    { href: "#engineering", label: "Engineering" },
];

export function LandingNav({ github }: { github: string }) {
    const [scrolled, setScrolled] = useState(false);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    return (
        <header
            className={`sticky top-0 z-50 transition-colors duration-200 sm:rounded-t-[18px] ${
                scrolled || open ? "border-b border-white/[0.06] bg-[#08090a]/85 backdrop-blur" : "border-b border-transparent"
            }`}
        >
            <nav className="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between px-6" aria-label="Main">
                <Logo dark />
                <div className="hidden items-center gap-8 md:flex">
                    {LINKS.map((l) => (
                        <a key={l.href} href={l.href} className="text-[13.5px] text-[#9a9ba3] transition hover:text-white">
                            {l.label}
                        </a>
                    ))}
                    <a href={github} target="_blank" rel="noreferrer" className="text-[13.5px] text-[#9a9ba3] transition hover:text-white">
                        GitHub
                    </a>
                </div>
                <div className="hidden items-center gap-2 md:flex">
                    <Link href="/auth" className="rounded-md px-3 py-1.5 text-[13.5px] text-[#d0d1d6] transition hover:text-white">
                        Sign in
                    </Link>
                    <Link href="/auth?mode=signup" className="rounded-full bg-white px-3.5 py-1.5 text-[13.5px] font-medium text-black transition hover:bg-neutral-200">
                        Get started
                    </Link>
                </div>
                <button
                    type="button"
                    onClick={() => setOpen((o) => !o)}
                    className="rounded-md p-2 text-[#d0d1d6] md:hidden"
                    aria-label={open ? "Close menu" : "Open menu"}
                    aria-expanded={open}
                >
                    {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
            </nav>
            {open && (
                <div className="border-t border-white/[0.06] px-6 pb-6 pt-2 md:hidden">
                    {[...LINKS, { href: github, label: "GitHub" }].map((l) => (
                        <a key={l.label} href={l.href} onClick={() => setOpen(false)} className="block py-3 text-sm text-[#d0d1d6]">
                            {l.label}
                        </a>
                    ))}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                        <Link href="/auth" className="rounded-md border border-white/15 py-2 text-center text-sm text-white">
                            Sign in
                        </Link>
                        <Link href="/auth?mode=signup" className="rounded-md bg-white py-2 text-center text-sm font-medium text-black">
                            Get started
                        </Link>
                    </div>
                </div>
            )}
        </header>
    );
}
