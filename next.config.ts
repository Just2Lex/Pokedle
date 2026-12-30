import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: { unoptimized: true },
  // The catalog is read with fs from Route Handlers, so include the local fallback in Vercel traces.
  outputFileTracingIncludes: {
    "/api/*": ["./database/pokemon.json", "./database/media/**/*"],
  },
};

export default nextConfig;
