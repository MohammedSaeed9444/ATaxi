import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: {
      // Driver photos are capped at 5 MB; leave room for the rest of the form.
      bodySizeLimit: "6mb",
    },
  },
};

export default nextConfig;
