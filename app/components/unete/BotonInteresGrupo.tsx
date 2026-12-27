"use client";

import { ArrowRight } from "lucide-react";
import { useSolicitud } from "./SolicitudProvider";

/** Preselecciona el grupo en el formulario de solicitud y lleva al visitante hasta él. */
export function BotonInteresGrupo({ grupo }: { grupo: string }) {
  const { elegirGrupo } = useSolicitud();

  const alPulsar = () => {
    elegirGrupo(grupo);
    const formulario = document.getElementById("solicitud");
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    formulario?.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
  };

  return (
    <button type="button" className="cl-enlace-grupo" onClick={alPulsar} aria-label={`Quiero información sobre el grupo ${grupo}`}>
      <span>Me interesa este grupo</span>
      <ArrowRight size={16} aria-hidden="true" />
    </button>
  );
}
