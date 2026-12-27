import type { FichaClub, ResumenOferta } from "@/app/lib/club-publico";

/** "El club": descripción institucional (cuando el club la publique) y su estructura deportiva real. */
export function SobreClub({ ficha, resumen }: { ficha: FichaClub; resumen: ResumenOferta }) {
  const parrafos = (ficha.descripcion ?? "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const bloques = [
    { titulo: "Programas", valores: resumen.tipos },
    { titulo: "Divisiones", valores: resumen.divisiones },
    { titulo: "Niveles", valores: resumen.niveles },
  ].filter((b) => b.valores.length > 0);

  return (
    <section id="club" className="cl-seccion" aria-labelledby="cl-club-titulo">
      <div className="cl-envoltura cl-doble">
        <div className="cl-aparece">
          <div className="cl-cabecera">
            <p className="cl-kicker">El club</p>
            <h2 id="cl-club-titulo" className="cl-titulo">
              Sobre {ficha.nombre}
            </h2>
          </div>
          {parrafos.length > 0 ? (
            parrafos.map((parrafo, i) => (
              <p key={i} className="cl-prosa">
                {parrafo}
              </p>
            ))
          ) : (
            <p className="cl-prosa">
              Este es el perfil público de {ficha.nombre}. Aquí encuentras su oferta deportiva, sus sedes y horarios, y
              puedes enviar tu solicitud de ingreso en línea.
            </p>
          )}
        </div>

        {bloques.length > 0 && (
          <div className="cl-ficha cl-aparece">
            {bloques.map((bloque) => (
              <div key={bloque.titulo} className="cl-ficha-bloque">
                <h3 className="cl-ficha-titulo">{bloque.titulo}</h3>
                <div className="cl-chips">
                  {bloque.valores.map((valor) => (
                    <span key={valor} className="cl-chip cl-chip--acento">
                      {valor}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
