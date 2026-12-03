import type { NextConfig } from "next";

// The browser always calls /api/... on the frontend's own origin.
// Next.js forwards those calls to the NestJS backend, so the httpOnly auth cookies
// stay first-party and no CORS setup is needed in the browser.
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:3001";

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
