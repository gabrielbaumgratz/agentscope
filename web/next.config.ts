import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // minimal Docker image
  poweredByHeader: false,
  async headers() {
    // No script-src here: Next injects inline hydration scripts, and a strict CSP needs per-request nonces.
    // These directives are the ones that are safe without them (clickjacking, <base>/<object> abuse, form hijack).
    const csp = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'";
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
