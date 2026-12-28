import api from "@/lib/api";

export interface AccessToken {
    _id: string;
    name: string;
    prefix: string;
    expiresAt: string;
    lastUsedAt: string | null;
    revokedAt: string | null;
    createdAt: string;
    token?: string; // only in the create response, shown once
}

export const listTokens = () => api.get<{ data: AccessToken[] }>("/auth/tokens");
export const createToken = (name: string, expiresInDays = 90) => api.post<{ data: AccessToken }>("/auth/tokens", { name, expiresInDays });
export const revokeToken = (id: string) => api.delete(`/auth/tokens/${id}`);

/** The MCP endpoint: proxied on the frontend's own domain when BACKEND_URL is set, else the API host. */
export const mcpUrl = () => {
    if (process.env.NEXT_PUBLIC_MCP_URL) return process.env.NEXT_PUBLIC_MCP_URL;
    const api = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
    if (/^https?:\/\//.test(api)) return api.replace(/\/api\/v1\/?$/, "/mcp");
    return typeof window !== "undefined" ? `${window.location.origin}/mcp` : "/mcp";
};
