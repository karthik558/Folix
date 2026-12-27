import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {},
  webpack(config, { isServer, webpack }) {
    // PptxGenJS uses these Node imports only for filesystem and network sources.
    // The browser adapter always passes in-memory image data.
    if (!isServer) {
      config.plugins.push(new webpack.IgnorePlugin({
        resourceRegExp: /^node:(fs|https)$/,
        contextRegExp: /pptxgenjs/,
      }));
    }
    return config;
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
      ],
    }];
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
