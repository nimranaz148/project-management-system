import { Bot, Clock, Cloud, Database, Globe, KeyRound, Layers, Server, Sparkles } from "lucide-react";

function Node({ icon: Icon, title, sub, accent = false }: { icon: React.ElementType; title: string; sub: string; accent?: boolean }) {
    return (
        <div className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${accent ? "border-[#f5a524]/30 bg-[#16171b]" : "border-white/[0.08] bg-[#121316]"}`}>
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${accent ? "bg-[#f5a524]/15" : "bg-white/[0.05]"}`}>
                <Icon className={`h-4 w-4 ${accent ? "text-[#f5c26b]" : "text-[#9a9ba3]"}`} />
            </span>
            <span className="min-w-0">
                <span className="block text-[13px] font-medium text-white">{title}</span>
                <span className="block truncate text-[11px] text-[#6c6d75]">{sub}</span>
            </span>
        </div>
    );
}

function Connector({ delay = 0 }: { delay?: number }) {
    return (
        <div className="relative hidden h-px w-full self-center overflow-hidden bg-white/15 lg:block" aria-hidden="true">
            {/* a request travelling along the line */}
            <span className="flow-beam absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white to-transparent" style={{ animationDelay: `${delay}s` }} />
        </div>
    );
}

/** System architecture: clients → serverless API → managed services. */
export function Architecture() {
    return (
        <div className="rounded-xl border border-white/[0.08] bg-[#0f1012] p-6 sm:p-8">
            <div className="grid items-stretch gap-4 lg:grid-cols-[1fr_48px_1.1fr_48px_1fr]">
                <div className="space-y-3">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-[#6c6d75]">Clients</div>
                    <Node icon={Globe} title="Web app" sub="Next.js 16 · React 19 · Tailwind v4" />
                    <Node icon={Bot} title="Claude, Cursor" sub="MCP over HTTP with personal tokens" />
                    <Node icon={Clock} title="AI tick" sub="GitHub Actions, every 10 minutes" />
                </div>
                <Connector />
                <div className="space-y-3">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-[#6c6d75]">API · Vercel serverless</div>
                    <Node icon={Server} title="Express 5 REST API" sub="Zod validation · rate limits · Helmet" />
                    <Node icon={KeyRound} title="Auth" sub="httpOnly JWT · refresh rotation · Google OAuth" />
                    <Node icon={Sparkles} title="AI layer" sub="Teammate · learning gate · ambient duties" accent />
                    <Node icon={Layers} title="MCP server" sub="Same permissions as the REST API" />
                </div>
                <Connector delay={1} />
                <div className="space-y-3">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-[#6c6d75]">Services</div>
                    <Node icon={Database} title="MongoDB Atlas" sub="Mongoose models · indexed queries" />
                    <Node icon={Cloud} title="Object storage" sub="S3 API on Backblaze B2 · presigned URLs" />
                    <Node icon={Sparkles} title="LLM providers" sub="Groq first, Gemini backup, every call logged" accent />
                </div>
            </div>
        </div>
    );
}
