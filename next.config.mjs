/** @type {import('next').NextConfig} */
const nextConfig = {
  // The e2e suite builds against a mock Supabase (NEXT_PUBLIC_* values are
  // inlined at build time), so it builds into its own directory rather than
  // clobbering a real .next build. Unset everywhere else → default ".next".
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Nothing in src uses next/image. Turning optimisation off disables the
  // /_next/image endpoint entirely, which removes the attack surface of the
  // Image Optimization API (SSRF / RCE advisories against Next 14.x).
  images: {
    unoptimized: true,
  },
  async headers() {
    // Content-Security-Policy is NOT set here: it needs a fresh nonce on
    // every request (for the App Router's inline hydration scripts to be
    // allowed), which a static next.config header can't provide. It's set in
    // middleware.ts instead. Everything else here is fine as a static value.
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
