import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The sandbox preview runs the standalone server itself; Vercel builds its
  // own optimized output, so standalone mode must be off there.
  output: process.env.VERCEL ? undefined : "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;

