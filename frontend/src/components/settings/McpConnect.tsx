"use client";

import { useEffect, useState } from "react";
import { Plug, Copy, Check, Trash2, KeyRound, AlertTriangle } from "lucide-react";
import { listTokens, createToken, revokeToken, mcpUrl, AccessToken } from "@/services/token.service";
import { getErrorMessage } from "@/lib/api";

const CLIENTS = [
    {
        id: "claude-code",
        label: "Claude Code",
        snippet: (url: string, token: string) => `claude mcp add --transport http projectcamp ${url} --header "Authorization: Bearer ${token}"`,
    },
    {
        id: "cursor",
        label: "Cursor",
        snippet: (url: string, token: string) =>
            JSON.stringify({ mcpServers: { projectcamp: { url, headers: { Authorization: `Bearer ${token}` } } } }, null, 2),
    },
    {
        id: "claude-desktop",
        label: "Claude Desktop",
        snippet: (url: string, token: string) =>
            JSON.stringify(
                { mcpServers: { projectcamp: { command: "npx", args: ["-y", "mcp-remote", url, "--header", `Authorization: Bearer ${token}`] } } },
                null,
                2
            ),
    },
] as const;

function CopyButton({ value }: { value: string }) {
    const [copied, setCopied] = useState(false);
    return (
        <button
            onClick={() => navigator.clipboard.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
            className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20"
        >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} {copied ? "Copied" : "Copy"}
        </button>
    );
}

/** Personal access tokens + copy-paste setup for MCP clients. */
export function McpConnect() {
    const [tokens, setTokens] = useState<AccessToken[]>([]);
    const [nonce, setNonce] = useState(0);
    const [name, setName] = useState("Claude Desktop");
    const [fresh, setFresh] = useState<string | null>(null);
    const [client, setClient] = useState<(typeof CLIENTS)[number]["id"]>("claude-code");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const url = mcpUrl();

    useEffect(() => {
        listTokens()
            .then((res) => setTokens(res.data.data))
            .catch((err) => setError(getErrorMessage(err, "Failed to load tokens")));
    }, [nonce]);

    const create = () => {
        setBusy(true);
        setError("");
        createToken(name.trim())
            .then((res) => {
                setFresh(res.data.data.token || null);
                setNonce((n) => n + 1);
            })
            .catch((err) => setError(getErrorMessage(err, "Could not create the token")))
            .finally(() => setBusy(false));
    };

    const revoke = (id: string) =>
        revokeToken(id)
            .then(() => setNonce((n) => n + 1))
            .catch((err) => setError(getErrorMessage(err, "Could not revoke")));

    const active = tokens.filter((t) => !t.revokedAt && new Date(t.expiresAt) > new Date());
    const selected = CLIENTS.find((c) => c.id === client)!;

    return (
        <div className="space-y-6 rounded-[24px] border border-slate-200/80 bg-white p-8 shadow-sm">
            <div>
                <h3 className="flex items-center gap-2 font-syne text-xl font-bold text-slate-900">
                    <Plug className="h-5 w-5 text-violet-600" /> Connect AI tools (MCP)
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                    Let Claude Code, Claude Desktop or Cursor read and update your projects. A token acts as you, with exactly your
                    permissions, and can be revoked at any time.
                </p>
            </div>

            <div className="flex flex-wrap items-end gap-3">
                <label className="flex-1 text-xs font-bold text-slate-600">
                    Token name
                    <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={60}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-800"
                    />
                </label>
                <button
                    onClick={create}
                    disabled={busy || name.trim().length < 2}
                    className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                    <KeyRound className="h-4 w-4" /> Create token
                </button>
            </div>
            {error && <p className="text-sm font-semibold text-red-600">{error}</p>}

            {fresh && (
                <div className="space-y-3 rounded-2xl bg-slate-900 p-5 text-white">
                    <p className="flex items-center gap-2 text-sm font-bold text-amber-300">
                        <AlertTriangle className="h-4 w-4" /> Copy your setup now: the token is shown only once.
                    </p>
                    <div className="flex gap-2" role="tablist" aria-label="MCP client">
                        {CLIENTS.map((c) => (
                            <button
                                key={c.id}
                                role="tab"
                                aria-selected={client === c.id}
                                onClick={() => setClient(c.id)}
                                className={`rounded-lg px-3 py-1 text-xs font-bold ${client === c.id ? "bg-white text-slate-900" : "text-slate-300 hover:bg-white/10"}`}
                            >
                                {c.label}
                            </button>
                        ))}
                    </div>
                    <div className="relative">
                        <pre className="overflow-x-auto rounded-xl bg-black/40 p-4 text-xs leading-relaxed text-emerald-200">{selected.snippet(url, fresh)}</pre>
                        <div className="absolute right-2 top-2"><CopyButton value={selected.snippet(url, fresh)} /></div>
                    </div>
                    <p className="text-xs text-slate-400">
                        {client === "cursor" ? "Paste into ~/.cursor/mcp.json." : client === "claude-desktop" ? "Paste into claude_desktop_config.json, then restart Claude Desktop." : "Run this in a terminal."}{" "}
                        Then ask: “What are my open tasks?” or “Create a task in WR to fix the login bug.”
                    </p>
                    <button onClick={() => setFresh(null)} className="text-xs font-bold text-slate-300 hover:text-white">I copied it, hide</button>
                </div>
            )}

            <div>
                <h4 className="mb-2 text-sm font-bold text-slate-900">Your tokens ({active.length} active)</h4>
                {tokens.length === 0 && <p className="text-sm text-slate-400">No tokens yet.</p>}
                <ul className="divide-y divide-slate-100">
                    {tokens.map((t) => {
                        const dead = !!t.revokedAt || new Date(t.expiresAt) <= new Date();
                        return (
                            <li key={t._id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                                <span className={`font-semibold ${dead ? "text-slate-400 line-through" : "text-slate-800"}`}>{t.name}</span>
                                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500">{t.prefix}…</code>
                                <span className="text-xs text-slate-400">
                                    {t.revokedAt ? "revoked" : `expires ${new Date(t.expiresAt).toLocaleDateString()}`} · last used{" "}
                                    {t.lastUsedAt ? new Date(t.lastUsedAt).toLocaleString() : "never"}
                                </span>
                                {!dead && (
                                    <button onClick={() => revoke(t._id)} className="ml-auto flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-red-600">
                                        <Trash2 className="h-3.5 w-3.5" /> Revoke
                                    </button>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>

            <p className="text-xs text-slate-400">
                Endpoint: <code className="rounded bg-slate-100 px-1.5 py-0.5">{url}</code> · Tools: my_tasks, search, get_task, create_task,
                update_task, add_comment, project_forecast, ai_inbox, approve_inbox_item
            </p>
        </div>
    );
}
