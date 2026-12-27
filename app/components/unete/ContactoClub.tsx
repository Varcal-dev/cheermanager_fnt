import { ArrowUpRight, AtSign, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import {
  enlaceCorreo,
  enlaceInstagram,
  enlaceMapa,
  enlaceTelefono,
  enlaceWhatsApp,
  type FichaClub,
} from "@/app/lib/club-publico";

/** "Información de contacto": sedes con enlace al mapa y los canales que el club haya publicado. */
export function ContactoClub({ ficha }: { ficha: FichaClub }) {
  const sedes = ficha.sedes ?? [];
  const textoWhatsApp = `Hola, escribo desde la página de ${ficha.nombre}. Quiero información sobre el club.`;

  const canales = [
    { clase: "whatsapp", icono: MessageCircle, etiqueta: "WhatsApp", href: enlaceWhatsApp(ficha.whatsapp, textoWhatsApp), externo: true },
    { clase: "", icono: Phone, etiqueta: ficha.telefono?.trim() ?? "Teléfono", href: enlaceTelefono(ficha.telefono), externo: false },
    { clase: "", icono: Mail, etiqueta: ficha.correo?.trim() ?? "Correo", href: enlaceCorreo(ficha.correo), externo: false },
    { clase: "", icono: AtSign, etiqueta: "Instagram", href: enlaceInstagram(ficha.instagram), externo: true },
  ].filter((c) => c.href);

  if (sedes.length === 0 && canales.length === 0) {
    return (
      <section id="contacto" className="cl-seccion cl-seccion--blanca" aria-labelledby="cl-contacto-titulo">
        <div className="cl-envoltura">
          <div className="cl-cabecera cl-aparece">
            <p className="cl-kicker">Contacto</p>
            <h2 id="cl-contacto-titulo" className="cl-titulo">
              Hablemos
            </h2>
          </div>
          <div className="cl-vacio cl-aparece">
            <p>
              El club todavía no ha publicado sus sedes ni canales de contacto. Envía tu solicitud y el club se pondrá
              en contacto contigo con los datos que dejes.
            </p>
            <a href="#solicitud" className="cl-boton cl-boton--acento">
              Enviar mi solicitud
            </a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="contacto" className="cl-seccion cl-seccion--blanca" aria-labelledby="cl-contacto-titulo">
      <div className="cl-envoltura">
        <div className="cl-cabecera cl-aparece">
          <p className="cl-kicker">Contacto</p>
          <h2 id="cl-contacto-titulo" className="cl-titulo">
            {sedes.length > 0 ? "Dónde entrenamos" : "Canales de contacto"}
          </h2>
          <p className="cl-intro">
            {sedes.length > 0
              ? "Estas son las sedes publicadas por el club. Abre cada una en el mapa para ver cómo llegar."
              : "Estos son los canales publicados por el club para responder a tus preguntas."}
          </p>
        </div>

        {sedes.length > 0 && (
          <div className="cl-contacto cl-aparece">
            {sedes.map((sede, i) => {
              const mapa = enlaceMapa(sede);
              return (
                <article key={`${sede.nombre}-${i}`} className="cl-sede">
                  <div className="cl-sede-principal">
                    <span className="cl-sede-icono" aria-hidden="true">
                      <MapPin size={18} />
                    </span>
                    <div>
                      <h3>{sede.nombre}</h3>
                      <p>{[sede.direccion, sede.ciudad].filter(Boolean).join(" · ") || "Dirección por confirmar"}</p>
                    </div>
                  </div>
                  {mapa && (
                    <a className="cl-sede-enlace" href={mapa} target="_blank" rel="noopener noreferrer">
                      Ver en el mapa
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {canales.length > 0 && (
          <ul className="cl-canales" aria-label="Canales de contacto del club">
            {canales.map((canal) => {
              const Icono = canal.icono;
              return (
                <li key={canal.etiqueta}>
                  <a
                    className={`cl-canal${canal.clase ? ` cl-canal--${canal.clase}` : ""}`}
                    href={canal.href ?? "#contacto"}
                    {...(canal.externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  >
                    <Icono size={17} aria-hidden="true" />
                    {canal.etiqueta}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
