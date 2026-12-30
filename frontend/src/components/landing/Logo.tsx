import Link from "next/link";

/** ProjectCamp mark: a stacked-cards glyph in an indigo tile. Works on dark and light. */
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
    return (
        <span
            className={`inline-flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] ${className}`}
            aria-hidden="true"
        >
            <svg viewBox="0 0 24 24" className="h-[60%] w-[60%]" fill="none">
                <rect x="4" y="5" width="16" height="4" rx="1.5" fill="white" />
                <rect x="4" y="11" width="11" height="4" rx="1.5" fill="white" fillOpacity="0.75" />
                <rect x="4" y="17" width="7" height="3" rx="1.5" fill="white" fillOpacity="0.5" />
            </svg>
        </span>
    );
}

export function Logo({ dark = false, href = "/" }: { dark?: boolean; href?: string }) {
    return (
        <Link href={href} className="flex items-center gap-2.5" aria-label="ProjectCamp home">
            <LogoMark />
            <span className={`text-[15px] font-semibold tracking-tight ${dark ? "text-white" : "text-slate-900"}`}>ProjectCamp</span>
        </Link>
    );
}
