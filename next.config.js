/** @type {import('next').NextConfig} */
const API_TARGET = process.env.BACKEND_URL || 'http://localhost:8000';

const nextConfig = {
  reactStrictMode: true,
  env: {
    // Frontend code uses this as the API base. Defaults to the Next
    // rewrite proxy below, which forwards to BACKEND_URL server-side
    // (no CORS configuration required on the backend during dev).
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || '/api/backend',
  },
  async rewrites() {
    return [
      {
        source: '/api/backend/:path*',
        destination: `${API_TARGET}/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
