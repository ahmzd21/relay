import type { NextConfig } from "next";

// Browser calls to /api/* stay same-origin and are proxied to the API here.
// On Vercel, set API_ORIGIN to the deployed API URL (e.g. Render/Railway).
const apiOrigin = process.env.API_ORIGIN || 'http://localhost:4000';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
