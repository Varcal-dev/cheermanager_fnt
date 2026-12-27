"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import Link from "next/link";
import { RotateCw } from "lucide-react";

/** Estado cuando la API no responde (red, 5xx o tiempo de espera agotado). Se puede reintentar sin recargar todo. */
export function ErrorCargaClub() {
  const router = useRouter();
  const [reintentando, iniciarTransicion] = useTransition();

  return (
    <div className="cl-estado" role="alert">
      <p className="cl-estado-marca">CheerManager · Únete</p>
      <p className="cl-estado-codigo" aria-hidden="true">
        !
      </p>
      <h1>No pudimos cargar este club</h1>
      <p>
        Hubo un problema de conexión con el servidor de CheerManager. Revisa tu conexión e inténtalo de nuevo en unos
        segundos.
      </p>
      <div className="cl-estado-acciones">
        <button
          type="button"
          className="cl-boton cl-boton--acento"
          disabled={reintentando}
          onClick={() => iniciarTransicion(() => router.refresh())}
        >
          <RotateCw size={17} aria-hidden="true" />
          {reintentando ? "Reintentando…" : "Reintentar"}
        </button>
        <Link className="cl-boton cl-boton--fantasma" href="/unete">
          Ver todos los clubes
        </Link>
      </div>
    </div>
  );
}
