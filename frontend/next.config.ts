import type { NextConfig } from "next";
import path from "path";

// When BACKEND_URL is set (e.g. https://projectcamp-api.vercel.app), the browser calls the API
// on the frontend's own domain (/api/v1/...) and Next proxies it to the backend. The auth
// cookies are then first-party, which Safari and browsers that block third-party cookies
// require when the frontend and backend live on different *.vercel.app domains.
const BACKEND_URL = process.env.BACKEND_URL?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  // The repo has a backend lockfile at the root; pin Turbopack to this app.
  turbopack: {
    root: path.join(__dirname),
  },
  async rewrites() {
    if (!BACKEND_URL) return [];
    return [
      { source: "/api/v1/:path*", destination: `${BACKEND_URL}/api/v1/:path*` },
      // MCP clients can use the frontend domain too
      { source: "/mcp", destination: `${BACKEND_URL}/mcp` },
    ];
  },
};

export default nextConfig;
