"use client";

import { useEffect, useState } from "react";
import type { IdentidadClub } from "@/app/lib/club-publico";
import { MonogramaClub } from "./MonogramaClub";

/** Barra superior de la página del club: translúcida sobre la portada y sólida al hacer scroll. */
export function BarraClub({
  nombre,
  identidad,
  logoUrl,
}: {
  nombre: string;
  identidad: IdentidadClub;
  logoUrl?: string | null;
}) {
  const [solida, setSolida] = useState(false);

  useEffect(() => {
    const raiz = document.getElementById("inicio");
    const contenedor = raiz?.closest("main") ?? null;
    const objetivo: HTMLElement | Window = contenedor instanceof HTMLElement ? contenedor : window;
    const alHacerScroll = () => {
      const y = contenedor instanceof HTMLElement ? contenedor.scrollTop : window.scrollY;
      setSolida(y > 24);
    };
    alHacerScroll();
    objetivo.addEventListener("scroll", alHacerScroll, { passive: true });
    return () => objetivo.removeEventListener("scroll", alHacerScroll);
  }, []);

  return (
    <header className="cl-barra" data-solida={solida}>
      <div className="cl-envoltura cl-barra-fila">
        <a href="#inicio" className="cl-barra-marca" aria-label={`${nombre}: volver al inicio de la página`}>
          <MonogramaClub identidad={identidad} logoUrl={logoUrl} tamano="sm" />
          <span className="cl-barra-nombre">{nombre}</span>
        </a>
        <nav className="cl-barra-menu" aria-label="Secciones de la página del club">
          <a href="#club">El club</a>
          <a href="#oferta">Oferta deportiva</a>
          <a href="#contacto">Contacto</a>
        </nav>
        <a href="#solicitud" className="cl-boton cl-boton--acento cl-barra-cta">
          Únete
        </a>
      </div>
    </header>
  );
}
