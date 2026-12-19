import type { NextConfig } from 'next';

const apiUrl = process.env.API_URL || 'http://127.0.0.1:4000';

const config: NextConfig = {
  turbopack: { root: __dirname },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }],
  },
  // The browser only talks to this origin, so the session cookie stays first-party.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

export default config;
