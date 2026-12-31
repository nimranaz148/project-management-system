import {
    siBackblaze, siExpress, siGithubactions, siGooglegemini, siJsonwebtokens, siModelcontextprotocol, siMongodb, siNextdotjs, siNodedotjs, siReact, siSocketdotio,
    siTailwindcss, siTypescript, siVercel, siZod,
} from "simple-icons";

type Icon = { title: string; path: string };

const STACK: { icon?: Icon; label: string }[] = [
    { icon: siNextdotjs, label: "Next.js" },
    { icon: siReact, label: "React" },
    { icon: siTypescript, label: "TypeScript" },
    { icon: siTailwindcss, label: "Tailwind CSS" },
    { icon: siNodedotjs, label: "Node.js" },
    { icon: siExpress, label: "Express" },
    { icon: siMongodb, label: "MongoDB" },
    { icon: siZod, label: "Zod" },
    { icon: siJsonwebtokens, label: "JWT" },
    { label: "Groq" },
    { icon: siGooglegemini, label: "Gemini" },
    { icon: siModelcontextprotocol, label: "MCP" },
    { icon: siSocketdotio, label: "Socket.IO" },
    { icon: siBackblaze, label: "Backblaze B2" },
    { icon: siGithubactions, label: "GitHub Actions" },
    { icon: siVercel, label: "Vercel" },
];

function Item({ icon, label }: { icon?: Icon; label: string }) {
    return (
        <span className="flex shrink-0 items-center gap-2.5 text-[#8a8f98] transition-colors duration-200 hover:text-[#f7f8f8]">
            {icon ? (
                <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] fill-current" aria-hidden="true">
                    <path d={icon.path} />
                </svg>
            ) : (
                <span className="flex h-[22px] w-[22px] items-center justify-center rounded-md border border-current text-[11px] font-bold">{label[0]}</span>
            )}
            <span className="text-[19px] font-[590] tracking-[-0.02em]">{label}</span>
        </span>
    );
}

/** The stack as an endless, slowly moving logo strip; pauses on hover, still for reduced motion. */
export function StackMarquee() {
    return (
        <div className="group relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]" aria-label="Built with">
            <div className="pc-marquee flex w-max gap-14 pr-14 group-hover:[animation-play-state:paused]">
                {[...STACK, ...STACK].map((s, i) => (
                    <span key={`${s.label}-${i}`} aria-hidden={i >= STACK.length}>
                        <Item icon={s.icon} label={s.label} />
                    </span>
                ))}
            </div>
        </div>
    );
}
