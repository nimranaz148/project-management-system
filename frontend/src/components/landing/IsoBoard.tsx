/**
 * A 3D (isometric) board drawn with CSS transforms: three columns as platforms, tasks as
 * blocks that travel from To Do to In Progress to Done. The amber block is a task the AI
 * planned. No WebGL, no library; reduced motion shows a still frame.
 */

const S = 46; // block size
const H = 20; // block height
const COL_W = 200;
const GAP = 40;
const DEPTH = 268;
const COLS = [
    { label: "To Do", x: 0 },
    { label: "In Progress", x: COL_W + GAP },
    { label: "Done", x: 2 * (COL_W + GAP) },
];

const GRAY = { top: "#ececee", south: "#a9aab1", west: "#6f7078" };
const AMBER = { top: "#f7c873", south: "#c9933d", west: "#8f6424" };

// Each task block: which lane it travels in, and where in the loop it starts
const BLOCKS = [
    { lane: 0, delay: 0, ai: false },
    { lane: 1, delay: -4, ai: true },
    { lane: 2, delay: -8, ai: false },
    { lane: 0, delay: -12, ai: false },
    { lane: 1, delay: -16, ai: false },
    { lane: 2, delay: -20, ai: false },
];
const LANE_Y = [34, 112, 190];

function Block({ ai }: { ai: boolean }) {
    const c = ai ? AMBER : GRAY;
    return (
        <div className="absolute left-0 top-0 [transform-style:preserve-3d]" style={{ width: S, height: S }}>
            {/* top, with two "text lines" like a task card */}
            <div className="absolute inset-0 rounded-[4px] p-2" style={{ background: c.top, transform: `translateZ(${H}px)` }}>
                <div className="h-[3px] w-6 rounded-full bg-black/25" />
                <div className="mt-1 h-[3px] w-4 rounded-full bg-black/15" />
                {ai && <div className="absolute bottom-1.5 right-1.5 h-2 w-2 rounded-full bg-black/40" />}
            </div>
            {/* the two sides the camera sees */}
            <div className="absolute left-0 origin-top" style={{ top: S, width: S, height: H, background: c.south, transform: "rotateX(90deg)" }} />
            <div className="absolute top-0 origin-right" style={{ left: -H, width: H, height: S, background: c.west, transform: "rotateY(90deg)" }} />
        </div>
    );
}

export function IsoBoard() {
    return (
        <div className="relative flex h-[360px] items-center justify-center overflow-hidden sm:h-[440px]" aria-hidden="true">
            <div className="origin-center scale-[0.5] sm:scale-75 lg:scale-100 [perspective:2400px]">
                <div
                    className="relative [transform-style:preserve-3d]"
                    style={{ width: 3 * COL_W + 2 * GAP, height: DEPTH, transform: "rotateX(58deg) rotateZ(-40deg)" }}
                >
                    {/* columns as platforms, with their names painted on */}
                    {COLS.map((c) => (
                        <div
                            key={c.label}
                            className="absolute rounded-lg border border-white/[0.08] bg-[#131417]"
                            style={{ left: c.x, top: 0, width: COL_W, height: DEPTH }}
                        >
                            <span className="absolute left-4 top-[236px] font-mono text-[13px] uppercase tracking-[0.08em] text-[#6c707a]">{c.label}</span>
                            {/* faint grid on the platform */}
                            <div className="absolute inset-3 rounded-md bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:26px_26px]" />
                        </div>
                    ))}

                    {/* tasks moving through the board */}
                    {BLOCKS.map((b, i) => (
                        <div
                            key={i}
                            className="iso-travel absolute left-0 top-0 [transform-style:preserve-3d]"
                            style={{ ["--lane-y" as string]: `${LANE_Y[b.lane]}px`, animationDelay: `${b.delay}s` }}
                        >
                            <Block ai={b.ai} />
                        </div>
                    ))}
                </div>
            </div>

            {/* legend */}
            <div className="pointer-events-none absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-5 text-[12px] text-[#8a8f98]">
                <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-[3px] bg-[#ececee]" /> Task
                </span>
                <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-[3px] bg-[#f7c873]" /> Planned by the AI
                </span>
            </div>
        </div>
    );
}
