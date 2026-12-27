import type { CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import type { FichaClub, IdentidadClub, ResumenOferta } from "@/app/lib/club-publico";

const retraso = (i: number) => ({ "--i": i }) as CSSProperties;

/** Portada: nombre, lema y accesos a la oferta y al formulario, sobre la imagen del club. */
export function PortadaClub({
  ficha,
  identidad,
  resumen,
}: {
  ficha: FichaClub;
  identidad: IdentidadClub;
  resumen: ResumenOferta;
}) {
  const ciudades = resumen.ciudades;
  const lema = ficha.lema?.trim();
  const entradilla = lema || "Conoce los grupos, horarios y sedes del club, y envía tu solicitud de ingreso en línea.";

  const marcador: { valor: number; etiqueta: string }[] = [];
  if (resumen.totalGrupos > 0) {
    marcador.push({ valor: resumen.totalGrupos, etiqueta: resumen.totalGrupos === 1 ? "Grupo" : "Grupos" });
  }
  if (resumen.divisiones.length > 0) {
    marcador.push({
      valor: resumen.divisiones.length,
      etiqueta: resumen.divisiones.length === 1 ? "División" : "Divisiones",
    });
  }
  if (resumen.niveles.length > 0) {
    marcador.push({ valor: resumen.niveles.length, etiqueta: resumen.niveles.length === 1 ? "Nivel" : "Niveles" });
  }
  if (resumen.totalSedes > 0) {
    marcador.push({ valor: resumen.totalSedes, etiqueta: resumen.totalSedes === 1 ? "Sede" : "Sedes" });
  }

  return (
    <section id="inicio" className="cl-hero" aria-labelledby="cl-titular">
      <div
        className="cl-hero-fondo"
        style={{ backgroundImage: `url("${identidad.portada}")` }}
        aria-hidden="true"
      />
      <div className="cl-hero-velo" aria-hidden="true" />
      <div className="cl-hero-rayas" aria-hidden="true" />

      <div className="cl-envoltura cl-hero-contenido">
        <p className="cl-ceja cl-entra" style={retraso(0)}>
          Club de cheerleading{ciudades.length > 0 ? ` · ${ciudades.join(" / ")}` : ""}
        </p>
        <h1 id="cl-titular" className="cl-titular cl-entra" style={retraso(1)}>
          {ficha.nombre}
        </h1>
        <p className="cl-entradilla cl-entra" style={retraso(2)}>
          {entradilla}
        </p>

        <div className="cl-acciones cl-entra" style={retraso(3)}>
          <a href="#solicitud" className="cl-boton cl-boton--acento cl-boton--grande">
            Únete a nuestro club
            <ArrowRight size={18} aria-hidden="true" />
          </a>
          <a href="#club" className="cl-boton cl-boton--fantasma cl-boton--grande">
            Conoce nuestro club
          </a>
        </div>

        {marcador.length > 0 && (
          <dl className="cl-marcador cl-entra" style={retraso(4)}>
            {marcador.map((dato) => (
              <div key={dato.etiqueta}>
                <dt>{dato.etiqueta}</dt>
                <dd>{dato.valor}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}
