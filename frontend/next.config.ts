import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // The repo has a backend lockfile at the root; pin Turbopack to this app.
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
