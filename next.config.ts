import type { NextConfig } from "next";

// Settings for the Next.js website. These are the defaults the generator chose.
const nextConfig: NextConfig = {
  // Pre-builds the fixed parts of each page so they load instantly,
  // then fills in the parts that change (like stock data) on request.
  cacheComponents: true,
  partialPrefetching: true,

  // Hides Next.js's own badge while developing. It covered the phone menu.
  devIndicators: false,

  // The site moved under /app. Old links, such as those in the README, still work.
  async redirects() {
    return [
      { source: "/favicon.ico", destination: "/icon.png", permanent: false }, // some browsers ask for it by this name
      { source: "/research/:ticker", destination: "/app/research/:ticker", permanent: false },
      { source: "/companies", destination: "/app/companies", permanent: false },
      { source: "/evals", destination: "/app/evals", permanent: false },
      { source: "/methodology", destination: "/app/methodology", permanent: false },
      { source: "/account", destination: "/app", permanent: false },
      { source: "/notes/:id*", destination: "/app/history", permanent: false },
    ];
  },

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
