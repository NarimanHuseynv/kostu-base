import type { NextConfig } from "next";

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const dev = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`, // Next.js sayfa verisini satır içi betikle taşır
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https: ${supabase}`,
  `media-src 'self' blob: https: ${supabase}`, // ana sayfanın tanıtım videoları okulun sitesinden akar
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${supabase.replace(/^http/, "ws")}${dev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "frame-src https://www.youtube-nocookie.com https://www.instagram.com", // yalnızca oynat düğmesinden sonra yüklenir
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" }, // QR okutma için kamera
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // YouTube kapakları ve süper adminin yüklediği site görselleri
    remotePatterns: [new URL("https://i.ytimg.com/vi/**"), ...(supabase ? [new URL(`${supabase}/storage/v1/object/public/club-media/**`)] : [])],
    dangerouslyAllowLocalIP: supabase.startsWith("http://"), // yalnızca bu bilgisayardaki Supabase ile geliştirirken
  },
  // Sistem yönetimi önceden SKS panelinin bir sekmesiydi
  redirects: async () => [{ source: "/admin", has: [{ type: "query", key: "t", value: "system" }], destination: "/system", permanent: false }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // PDF raporunun diskten okuduğu font ve logo, sunucusuz pakete dahil edilsin
  outputFileTracingIncludes: {
    "/api/reports/*": ["./src/assets/fonts/*.ttf", "./public/images/kostu-logo.png"],
  },
};

export default nextConfig;
