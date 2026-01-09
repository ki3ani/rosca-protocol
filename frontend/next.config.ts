import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Add empty turbopack config to allow webpack usage
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Use webpack for builds
  webpack: (config) => {
    config.resolve.fallback = { fs: false, net: false, tls: false };
    return config;
  },
};

export default nextConfig;
