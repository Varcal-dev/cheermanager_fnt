import type React from "react";
import type { Viewport } from "next";
import { headers } from "next/headers";
import { Inter, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import "react-toastify/dist/ReactToastify.css";

import AppShell from "./components/AppShell";

// viewport-fit=cover: sin esto el iPhone ignora env(safe-area-inset-bottom) y la barra inferior
// quedaría debajo de la línea de inicio. Por eso el layout raíz ahora es de servidor (el `viewport`
// no se puede exportar desde un componente de cliente); toda la lógica de cliente vive en AppShell.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Leer las cabeceras obliga a renderizar en cada peticion: asi Next puede poner el nonce de la CSP (middleware.ts) en sus scripts.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans">
        <AppShell nonce={nonce}>{children}</AppShell>
      </body>
    </html>
  );
}
