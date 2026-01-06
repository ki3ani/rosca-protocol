import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Disable turbopack for WASM compatibility
  experimental: {
    turbo: undefined,
  },
  // Use webpack for builds
  webpack: (config) => {
    config.resolve.fallback = { fs: false, net: false, tls: false };
    return config;
  },
};

export default nextConfig;
