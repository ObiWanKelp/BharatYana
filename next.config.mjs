/** @type {import('next').NextConfig} */

// Content Security Policy. Hosts allowed beyond our own origin:
//   Google Sign-In (accounts.google.com), Cloudinary upload widget and images,
//   Google Fonts, Google profile pictures, and MapTiler (vector tiles,
//   geocoding and the logo) for the street-level map. MapLibre runs its
//   tile parser in a blob: worker.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://accounts.google.com https://upload-widget.cloudinary.com https://widget.cloudinary.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://res.cloudinary.com https://*.googleusercontent.com https://images.unsplash.com https://api.maptiler.com",
  "connect-src 'self' https://accounts.google.com https://api.cloudinary.com https://api.maptiler.com",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "frame-src https://accounts.google.com https://upload-widget.cloudinary.com https://widget.cloudinary.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Map files never change between deploys of the same build: cache hard.
      {
        source: "/maps/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      // Inter glyphs for map labels: change only when the font is rebuilt.
      {
        source: "/map-glyphs/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
