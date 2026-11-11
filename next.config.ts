import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Enable standalone output for Docker
  output: 'standalone',
  // Enable middleware for subdomain routing
  experimental: {
    // Middleware is enabled by default in Next.js 13+
  },
  // Headers for Content Security Policy
  async headers() {
    return [
      {
        // Apply CSP to all pages (including editor)
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              // Allow Google Sign-In scripts, Firebase SDK, and Facebook SDK
              "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://cdn.tailwindcss.com https://apis.google.com https://www.gstatic.com https://*.googleapis.com https://connect.facebook.net",
              "style-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              "img-src 'self' data: https: blob:",
              // Allow connections to Firebase services, Google Sign-In, backend API, and Facebook/Meta APIs
              "connect-src 'self' https://shorp-epos-backend.onrender.com https://api.anthropic.com https://*.firebaseio.com https://*.googleapis.com wss://*.firebaseio.com wss://*.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://accounts.google.com https://graph.facebook.com https://www.facebook.com",
              // Allow Google Sign-In, Firebase, and Facebook OAuth iframes
              "frame-src 'self' https://accounts.google.com https://*.googleapis.com https://*.firebaseapp.com https://www.facebook.com https://web.facebook.com",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
              "upgrade-insecure-requests",
            ].join('; '),
          },
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
