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
            className={`fixed inset-x-0 top-0 z-50 transition-colors duration-200 ${
                scrolled || open ? "border-b border-neutral-200 bg-white/90 backdrop-blur" : "border-b border-transparent"
            }`}
        >
            <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6" aria-label="Main">
                <Logo />
                <div className="hidden items-center gap-8 md:flex">
                    {LINKS.map((l) => (
                        <a key={l.href} href={l.href} className="text-sm text-neutral-600 transition hover:text-neutral-900">
                            {l.label}
                        </a>
                    ))}
                    <a href={github} target="_blank" rel="noreferrer" className="text-sm text-neutral-600 transition hover:text-neutral-900">
                        GitHub
                    </a>
                </div>
                <div className="hidden items-center gap-2 md:flex">
                    <Link href="/auth" className="rounded-md px-3 py-1.5 text-sm text-neutral-700 transition hover:text-neutral-900">
                        Sign in
                    </Link>
                    <Link href="/auth?mode=signup" className="rounded-md bg-neutral-900 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-neutral-700">
                        Get started
                    </Link>
                </div>
                <button
                    type="button"
                    onClick={() => setOpen((o) => !o)}
                    className="rounded-md p-2 text-neutral-700 md:hidden"
                    aria-label={open ? "Close menu" : "Open menu"}
                    aria-expanded={open}
                >
                    {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
            </nav>
            {open && (
                <div className="border-t border-neutral-200 px-6 pb-6 pt-2 md:hidden">
                    {[...LINKS, { href: github, label: "GitHub" }].map((l) => (
                        <a key={l.label} href={l.href} onClick={() => setOpen(false)} className="block py-3 text-sm text-neutral-700">
                            {l.label}
                        </a>
                    ))}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                        <Link href="/auth" className="rounded-md border border-neutral-300 py-2 text-center text-sm text-neutral-800">
                            Sign in
                        </Link>
                        <Link href="/auth?mode=signup" className="rounded-md bg-neutral-900 py-2 text-center text-sm font-medium text-white">
                            Get started
                        </Link>
                    </div>
                </div>
            )}
        </header>
    );
}
