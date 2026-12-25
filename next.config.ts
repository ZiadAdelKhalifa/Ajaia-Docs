import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg", "mammoth", "sanitize-html"],
  poweredByHeader: false,
};

export default nextConfig;
