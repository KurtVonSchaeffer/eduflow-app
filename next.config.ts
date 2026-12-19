import path from "node:path";
import type { NextConfig } from "next";

const TURNSTILE = "https://challenges.cloudflare.com"; // optional CAPTCHA on the auth forms
const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""; // attachment uploads and images
const DEV_EVAL = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""; // React's dev error overlays

// Only this site, Supabase and Turnstile may supply scripts, images or connections. Inline scripts
// stay allowed because Next.js needs them on prerendered pages; nonces would make every page dynamic.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${TURNSTILE}${DEV_EVAL}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${SUPABASE}`,
  "font-src 'self'",
  `connect-src 'self' ${SUPABASE}`,
  `frame-src ${TURNSTILE}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  turbopack: {
    root: path.join(__dirname),
  },
  poweredByHeader: false,
  experimental: {
    // Learner CSV import uploads files of up to 1 MB to a server action (default limit 1 MB incl. form overhead).
    serverActions: { bodySizeLimit: "2mb" },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
