import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Almost every page here is personalised (logged-in candidate or admin), so we render on demand
  // rather than using Cache Components / partial prerendering.
  cacheComponents: false,
  serverExternalPackages: ["exceljs"],
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
    // Hostinger's build sandbox blocks loopback TCP, so Turbopack's default child-process loader
    // workers (used for @tailwindcss/turbopack on CSS) can't connect. Worker threads need no socket.
    turbopackPluginRuntimeStrategy: "workerThreads",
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
