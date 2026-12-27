import { BadgeCheck, ClipboardCheck, ListChecks, MapPin } from "lucide-react";
import type { FichaClub, ResumenOferta } from "@/app/lib/club-publico";

interface Razon {
  icono: typeof ClipboardCheck;
  titulo: string;
  texto: string;
}

/**
 * "¿Por qué elegirnos?": solo características respaldadas por información real del club o del proceso
 * de solicitud (no hay afirmaciones inventadas sobre trayectoria, instalaciones o resultados).
 */
export function PorQueElegirnos({ ficha, resumen }: { ficha: FichaClub; resumen: ResumenOferta }) {
  const razones: Razon[] = [
    {
      icono: ClipboardCheck,
      titulo: "Solicitud directa al club",
      texto: "Tu solicitud llega al equipo que gestiona las pre-inscripciones del club. Sin intermediarios ni papeles.",
    },
    {
      icono: BadgeCheck,
      titulo: "Sin pagos en línea",
      texto: "Pedir tu ingreso no genera cobros ni compromisos. El club te explica pasos y valores cuando te contacte.",
    },
    {
      icono: ListChecks,
      titulo: "Tú eliges cómo empezar",
      texto: "Pide una clase de prueba, inicia tu inscripción o entra a la lista de espera si aún no hay cupo.",
    },
  ];

  if (resumen.totalSedes > 0) {
    const ciudades = resumen.ciudades.length > 0 ? resumen.ciudades.join(", ") : "la zona";
    const sedes = ficha.sedes.map((s) => s.nombre).join(", ");
    razones.push({
      icono: MapPin,
      titulo: `Entrena en ${ciudades}`,
      texto: `${resumen.totalSedes === 1 ? "Sede publicada" : "Sedes publicadas"}: ${sedes}.`,
    });
  }

  return (
    <section id="porque" className="cl-seccion" aria-labelledby="cl-porque-titulo">
      <div className="cl-envoltura">
        <div className="cl-cabecera cl-aparece">
          <p className="cl-kicker">¿Por qué elegirnos?</p>
          <h2 id="cl-porque-titulo" className="cl-titulo">
            Así funciona pedir tu ingreso
          </h2>
          <p className="cl-intro">
            Sin promesas vacías: esto es exactamente lo que puedes esperar del proceso de solicitud.
          </p>
        </div>

        <ul className="cl-razones cl-aparece">
          {razones.map((razon) => {
            const Icono = razon.icono;
            return (
              <li key={razon.titulo} className="cl-razon">
                <span className="cl-razon-icono" aria-hidden="true">
                  <Icono size={20} />
                </span>
                <h3>{razon.titulo}</h3>
                <p>{razon.texto}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
