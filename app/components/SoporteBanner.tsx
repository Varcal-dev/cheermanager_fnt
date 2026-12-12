"use client";

import { useEffect, useState } from "react";
import { LifeBuoy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, datosSoporte, iniciarSesion, limpiarSesionLocal } from "@/lib/api";

/**
 * Pasa a la sesión de soporte de un club. El back ya puso la cookie de soporte y guardó (también en cookie HttpOnly) la
 * sesión de plataforma del superadmin para volver a ella: aquí solo se anota lo que la pantalla necesita mostrar.
 */
export function entrarComoSoporte(datos: { club: string; duracionMs: number }) {
  iniciarSesion({ exp: Date.now() + datos.duracionMs, soporte: true, club: datos.club });
  window.location.href = "/";
}

/** Franja visible mientras el superadmin trabaja dentro de un club como su administrador. */
export default function SoporteBanner() {
  const [info, setInfo] = useState<{ club: string; por: string } | null>(null);

  useEffect(() => {
    setInfo(datosSoporte());
  }, []);

  if (!info) return null;

  const volver = async () => {
    try {
      // Revoca el token de soporte y restaura la sesión de plataforma (si el back la guardó).
      const res = await api.post("/api/soporte/volver", {});
      if (res.data?.restaurada && typeof res.data.expiraEn === "number") {
        iniciarSesion({ exp: res.data.expiraEn });
        window.location.href = "/clubes";
        return;
      }
    } catch {
      /* se vuelve a pedir inicio de sesión */
    }
    limpiarSesionLocal();
    window.location.href = "/login";
  };

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400 bg-amber-50 px-4 py-2 text-sm text-amber-900">
      <span className="flex items-center gap-2">
        <LifeBuoy className="h-4 w-4" />
        Modo soporte en <strong>{info.club}</strong> como administrador. Cada acción cuenta como del club; la sesión dura 1 hora.
      </span>
      <Button size="sm" variant="outline" onClick={volver}>
        Volver a Plataforma
      </Button>
    </div>
  );
}
