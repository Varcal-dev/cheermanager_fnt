import Link from "next/link";
import { URL_POLITICA_DATOS, enlaceCorreo, type FichaClub, type IdentidadClub } from "@/app/lib/club-publico";
import { MonogramaClub } from "./MonogramaClub";

/** Pie de página del club: identidad, navegación, privacidad y la referencia a CheerManager. */
export function PieClub({
  ficha,
  identidad,
  ciudades,
}: {
  ficha: FichaClub;
  identidad: IdentidadClub;
  ciudades: string[];
}) {
  const anio = new Date().getFullYear();
  const correo = enlaceCorreo(ficha.correo);

  const sedes = ficha.sedes
    .map((sede) => [sede.nombre, sede.direccion, sede.ciudad].filter(Boolean).join(" · "))
    .filter(Boolean);

  return (
    <footer className="cl-pie">
      <div className="cl-envoltura">
        <div className="cl-pie-red">
          <div>
            <div className="cl-pie-marca">
              <MonogramaClub identidad={identidad} logoUrl={ficha.logoUrl} tamano="sm" />
              <div>
                <strong>{ficha.nombre}</strong>
                <span className="cl-pie-sub">
                  {ciudades.length > 0 ? `Cheerleading en ${ciudades.join(", ")}` : "Club de cheerleading"}
                </span>
              </div>
            </div>
            {sedes.length > 0 && (
              <div className="cl-pie-lista-texto" style={{ marginTop: "1.1rem" }}>
                {sedes.map((sede) => (
                  <p key={sede} style={{ margin: 0 }}>
                    {sede}
                  </p>
                ))}
              </div>
            )}
          </div>

          <nav aria-label="Secciones de la página del club">
            <h2>Explora</h2>
            <ul>
              <li>
                <a href="#club">El club</a>
              </li>
              <li>
                <a href="#oferta">Oferta deportiva</a>
              </li>
              <li>
                <a href="#contacto">Contacto</a>
              </li>
              <li>
                <a href="#solicitud">Solicitud de ingreso</a>
              </li>
            </ul>
          </nav>

          <nav aria-label="Información institucional">
            <h2>Institucional</h2>
            <ul>
              <li>
                <a href={URL_POLITICA_DATOS} target="_blank" rel="noopener noreferrer">
                  Política de privacidad
                </a>
              </li>
              {correo && (
                <li>
                  <a href={correo}>Escríbenos</a>
                </li>
              )}
              <li>
                <Link href="/unete">Otros clubes</Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="cl-pie-final">
          <span>
            © {anio} {ficha.nombre}. Todos los derechos reservados.
          </span>
          <span className="cl-pie-powered">
            Powered by <Link href="/unete">CheerManager</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
