import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "base-uri 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  serverExternalPackages: ["@react-pdf/renderer", "exceljs", "bcryptjs"],
  // pdfkit loads its built-in fonts (Helvetica…) and data files by computed paths, which the
  // deployment file tracer cannot see. Ship them with every route that can produce a PDF.
  outputFileTracingIncludes: {
    // PDFs are made by API routes but also by pages and their server actions (Send to parents emails the card,
    // /card/<token> opens it) — bug 2026-12-07: the send page had no Helvetica.cjs, so no email went out. ~0.9 MB, so: everywhere.
    "/**/*": ["./node_modules/pdfkit/js/standard-fonts/**/*", "./node_modules/pdfkit/js/data/**/*", "./src/server/reports/fonts/**/*", "./public/geo/ug/**/*"],
  },
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  // Browsers ask for /favicon.ico on their own; serve the school-logo icon there too.
  // Old address (QR codes printed before 5 Dec 2026, old bookmarks) → the official one. Paths are kept, so old
  // QR codes (/verify/<token>) and links (/card/<token>) still work. Preview deployments use other hosts and are not touched.
  async redirects() {
    return [{ source: "/:path*", has: [{ type: "host", value: "bishop-ogez-smis.vercel.app" }], destination: "https://smis.bishopogez.com/:path*", permanent: false }];
  },
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/api/icon?size=48" }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The service worker must be re-checked on every visit so updates reach installed apps.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] },
    ];
  },
};

export default nextConfig;
