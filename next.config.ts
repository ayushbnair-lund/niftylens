import type { NextConfig } from "next";

// Settings for the Next.js website. These are the defaults the generator chose.
const nextConfig: NextConfig = {
  // Pre-builds the fixed parts of each page so they load instantly,
  // then fills in the parts that change (like stock data) on request.
  cacheComponents: true,
  partialPrefetching: true,

  // Runs our CSS through Tailwind.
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
