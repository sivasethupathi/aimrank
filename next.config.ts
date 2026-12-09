import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Almost every page here is personalised (logged-in candidate or admin), so we render on demand
  // rather than using Cache Components / partial prerendering.
  cacheComponents: false,
  serverExternalPackages: ["exceljs"],
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
