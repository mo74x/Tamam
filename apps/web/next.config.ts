import path from 'node:path';
import type { NextConfig } from 'next';

const apiInternalUrl = (process.env.API_INTERNAL_URL || 'http://localhost:3000').replace(/\/$/, '');

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname, '../../'),
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${apiInternalUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
