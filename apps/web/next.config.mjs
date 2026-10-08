import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? "",
  cacheMaxMemorySize: 16 * 1024 * 1024,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'",
          },
        ],
      },
    ];
  },
  images: {
    // BR-14: imagem da LL2 é HOTLINK. O otimizador do Next copiaria os bytes
    // para a nossa origem, que é exatamente o que a licença não permite.
    unoptimized: true,
    remotePatterns: [{ protocol: "https", hostname: "**.thespacedevs.com" }],
  },
  // O browser só fala com a mesma origem; a api fica atrás deste rewrite.
  async rewrites() {
    const apiBaseUrl = process.env.API_BASE_URL ?? "http://localhost:3003";
    return [{ source: "/api/:path*", destination: `${apiBaseUrl}/api/:path*` }];
  },
};

export default withNextIntl(nextConfig);
