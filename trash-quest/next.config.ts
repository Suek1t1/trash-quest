import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // 4 MiBの画像とフォームのmultipart境界・付随フィールド。
      bodySizeLimit: 4 * 1024 * 1024 + 128 * 1024,
    },
  },
};

export default nextConfig;
