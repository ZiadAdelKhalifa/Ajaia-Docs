import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg", "mammoth"],
  poweredByHeader: false,
};

export default nextConfig;
