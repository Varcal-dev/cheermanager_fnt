import { NextResponse, type NextRequest } from "next/server";
import { construirCsp, nombreCabeceraCsp } from "@/lib/csp";

// Pone una CSP con nonce nuevo en cada peticion. Next lee el nonce de la cabecera de la peticion y se lo agrega a sus scripts.
export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = construirCsp(nonce, {
    apiUrl: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081",
    esDev: process.env.NODE_ENV !== "production",
  });
  const cabecera = nombreCabeceraCsp(process.env.CSP_ENFORCE);

  const cabecerasPeticion = new Headers(request.headers);
  cabecerasPeticion.set("x-nonce", nonce);
  cabecerasPeticion.set(cabecera, csp);

  const respuesta = NextResponse.next({ request: { headers: cabecerasPeticion } });
  respuesta.headers.set(cabecera, csp);
  return respuesta;
}

export const config = {
  matcher: [
    {
      // Solo paginas: sin archivos estaticos ni imagenes optimizadas, ni las precargas de enlaces.
      source: "/((?!_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
