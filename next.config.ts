import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      {
        source: '/openpdf',
        destination: 'https://karthiklal.in',
        permanent: false,
      },
      {
        source: '/open-pdf',
        destination: 'https://karthiklal.in',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
