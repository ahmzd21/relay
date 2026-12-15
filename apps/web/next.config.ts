import type { NextConfig } from "next";

// Browser calls to /api/* stay same-origin and are proxied to the API here.
// On Vercel, set API_ORIGIN to the deployed API URL (e.g. Render/Railway).
// On Vercel, never fall back to localhost: the rewrite would resolve to a
// private address and fail with DNS_HOSTNAME_RESOLVED_PRIVATE.
const apiOrigin = process.env.API_ORIGIN
  || (process.env.VERCEL ? 'https://relay-e2eg.onrender.com' : 'http://localhost:4000');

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
