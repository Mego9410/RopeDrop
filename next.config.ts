import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }] },
  serverExternalPackages: ["@electric-sql/pglite", "web-push"],
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
};

export default nextConfig;
