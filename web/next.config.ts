import type { NextConfig } from "next";

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  transpilePackages: ["@kosttertib/shared"],
  serverExternalPackages: ["pg", "pg-boss"],
  poweredByHeader: false,
  // Bukti bayar dan foto tiket dikirim lewat Server Action (bawaan hanya 1 MB). Batas berkas 5 MB
  // diperiksa di saveUpload; sisanya ruang untuk bidang formulir.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
};

export default config;
