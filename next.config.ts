import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  compress: true,

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      {
        source: '/api/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate' },
        ],
      },
    ];
  },

  // Harden the server-side configuration
  serverExternalPackages: ['pg'],

  // Production-only settings
  ...(process.env['NODE_ENV'] === 'production' && {
    // Disable the X-Powered-By header to avoid disclosing the framework
    poweredByHeader: false,
  }),
};

export default nextConfig;
