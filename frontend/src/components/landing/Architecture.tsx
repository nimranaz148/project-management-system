import { Bot, Clock, Cloud, Database, Globe, KeyRound, Layers, Server, Sparkles } from "lucide-react";

function Node({ icon: Icon, title, sub, accent = false }: { icon: React.ElementType; title: string; sub: string; accent?: boolean }) {
    return (
        <div className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${accent ? "border-indigo-400/30 bg-indigo-500/[0.07]" : "border-white/[0.08] bg-[#0f1015]"}`}>
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${accent ? "bg-indigo-500/20" : "bg-white/[0.05]"}`}>
                <Icon className={`h-4 w-4 ${accent ? "text-indigo-300" : "text-zinc-400"}`} />
            </span>
            <span className="min-w-0">
                <span className="block text-[13px] font-medium text-white">{title}</span>
                <span className="block truncate text-[11px] text-zinc-500">{sub}</span>
            </span>
        </div>
    );
}

function Connector() {
    return (
        <div className="relative hidden h-px w-full self-center overflow-hidden bg-white/10 lg:block" aria-hidden="true">
            <div className="pc-beam absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-indigo-400 to-transparent" />
        </div>
    );
}

/** System architecture: clients → serverless API → managed services. */
export function Architecture() {
    return (
        <div className="rounded-2xl border border-white/[0.07] bg-[#0a0b0e] p-6 sm:p-8">
            <div className="grid items-stretch gap-4 lg:grid-cols-[1fr_48px_1.1fr_48px_1fr]">
                <div className="space-y-3">
                    <div className="text-[11px] font-medium uppercase tracking-widest text-zinc-500">Clients</div>
                    <Node icon={Globe} title="Web app" sub="Next.js 16 · React 19 · Tailwind v4" />
                    <Node icon={Bot} title="Claude, Cursor" sub="MCP over HTTP with personal tokens" />
                    <Node icon={Clock} title="AI tick" sub="GitHub Actions, every 10 minutes" />
                </div>
                <Connector />
                <div className="space-y-3">
                    <div className="text-[11px] font-medium uppercase tracking-widest text-zinc-500">API · Vercel serverless</div>
                    <Node icon={Server} title="Express 5 REST API" sub="Zod validation · rate limits · Helmet" />
                    <Node icon={KeyRound} title="Auth" sub="httpOnly JWT · refresh rotation · Google OAuth" />
                    <Node icon={Sparkles} title="AI layer" sub="Teammate · learning gate · ambient duties" accent />
                    <Node icon={Layers} title="MCP server" sub="Same permissions as the REST API" />
                </div>
                <Connector />
                <div className="space-y-3">
                    <div className="text-[11px] font-medium uppercase tracking-widest text-zinc-500">Services</div>
                    <Node icon={Database} title="MongoDB Atlas" sub="Mongoose models · indexed queries" />
                    <Node icon={Cloud} title="Object storage" sub="S3 API on Backblaze B2 · presigned URLs" />
                    <Node icon={Sparkles} title="LLM providers" sub="Groq first, Gemini backup, every call logged" accent />
                </div>
            </div>
        </div>
    );
}
