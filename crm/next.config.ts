import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // `next dev` allows localhost only. The README also uses 127.0.0.1.
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
