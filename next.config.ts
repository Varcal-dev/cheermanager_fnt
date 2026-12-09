import type { NextConfig } from "next";

// La CSP (con nonce por peticion) se pone en middleware.ts; ver lib/csp.ts. Aqui quedan las demas cabeceras de seguridad.

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          // La camara solo para esta app (lector de QR de asistencia: getUserMedia); sin microfono, geolocalizacion ni pagos.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
