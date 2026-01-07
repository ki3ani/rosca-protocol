import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Add empty turbopack config to allow webpack usage
  turbopack: {},
  // Use webpack for builds
  webpack: (config) => {
    config.resolve.fallback = { fs: false, net: false, tls: false };
    return config;
  },
};

export default nextConfig;
