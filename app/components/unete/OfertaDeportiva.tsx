import type { FichaClub, GrupoPublico } from "@/app/lib/club-publico";
import { agruparHorarios } from "@/app/lib/club-publico";
import { BotonInteresGrupo } from "./BotonInteresGrupo";

function TarjetaGrupo({ grupo }: { grupo: GrupoPublico }) {
  const dias = agruparHorarios(grupo.horarios ?? []);
  return (
    <li className="cl-grupo">
      <div className="cl-grupo-etiquetas">
        {grupo.tipo && <span className="cl-chip cl-chip--acento">{grupo.tipo}</span>}
        {grupo.division && <span className="cl-chip">{grupo.division}</span>}
        {grupo.nivel && <span className="cl-chip">{grupo.nivel}</span>}
      </div>

      <h3 className="cl-grupo-nombre">{grupo.nombre}</h3>

      {dias.length === 0 ? (
        <p className="cl-sin-horario">Horario por confirmar: pregúntanos por este grupo en tu solicitud.</p>
      ) : (
        <ul className="cl-sesiones" aria-label={`Horarios de ${grupo.nombre}`}>
          {dias.flatMap((dia) =>
            dia.bloques.map((bloque, i) => (
              <li key={`${dia.dia}-${bloque.inicio}-${i}`} className="cl-sesion">
                <span className="cl-sesion-dia">{dia.etiqueta}</span>
                <span className="cl-sesion-hora">
                  {bloque.inicio}–{bloque.fin}
                </span>
              </li>
            )),
          )}
        </ul>
      )}

      <div className="cl-grupo-pie">
        <BotonInteresGrupo grupo={grupo.nombre} />
      </div>
    </li>
  );
}

/** "Oferta deportiva": los grupos que el club tiene publicados, con nivel, división y horarios. */
export function OfertaDeportiva({ ficha }: { ficha: FichaClub }) {
  const grupos = ficha.grupos ?? [];
  return (
    <section id="oferta" className="cl-seccion cl-seccion--blanca" aria-labelledby="cl-oferta-titulo">
      <div className="cl-envoltura">
        <div className="cl-cabecera cl-aparece">
          <p className="cl-kicker">Oferta deportiva</p>
          <h2 id="cl-oferta-titulo" className="cl-titulo">
            Grupos y horarios
          </h2>
          <p className="cl-intro">
            Estos son los grupos activos del club con su nivel, su división y sus horarios de entrenamiento.
          </p>
        </div>

        {grupos.length === 0 ? (
          <div className="cl-vacio cl-aparece">
            <p>
              El club todavía no ha publicado sus divisiones ni horarios. Puedes enviar tu solicitud igualmente y el
              equipo te contará cómo empezar.
            </p>
            <a href="#solicitud" className="cl-boton cl-boton--acento">
              Enviar mi solicitud
            </a>
          </div>
        ) : (
          <ul className="cl-grupos">
            {grupos.map((grupo, i) => (
              <TarjetaGrupo key={`${grupo.nombre}-${i}`} grupo={grupo} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
