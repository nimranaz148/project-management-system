import Link from "next/link";

/** ProjectCamp mark: a stacked-cards glyph on a solid tile. */
export function LogoMark({ className = "h-7 w-7", inverted = false }: { className?: string; inverted?: boolean }) {
    return (
        <span
            className={`inline-flex shrink-0 items-center justify-center rounded-md ${inverted ? "bg-[#f7f8f8]" : "bg-[#171717]"} ${className}`}
            aria-hidden="true"
        >
            <svg viewBox="0 0 24 24" className="h-[60%] w-[60%]" fill="none">
                <rect x="4" y="5" width="16" height="4" rx="1.5" fill={inverted ? "#171717" : "white"} />
                <rect x="4" y="11" width="11" height="4" rx="1.5" fill={inverted ? "#171717" : "white"} fillOpacity="0.75" />
                <rect x="4" y="17" width="7" height="3" rx="1.5" fill={inverted ? "#171717" : "white"} fillOpacity="0.5" />
            </svg>
        </span>
    );
}

export function Logo({ dark = false, href = "/" }: { dark?: boolean; href?: string }) {
    return (
        <Link href={href} className="flex items-center gap-2.5" aria-label="ProjectCamp home">
            <LogoMark inverted={dark} />
            <span className={`text-[15px] font-semibold tracking-tight ${dark ? "text-white" : "text-neutral-900"}`}>ProjectCamp</span>
        </Link>
    );
}
