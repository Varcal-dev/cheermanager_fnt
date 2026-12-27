import type { CSSProperties } from "react";
import { MessageCircle } from "lucide-react";
import { enlaceWhatsApp, resolverIdentidad, resumirOferta, type FichaClub } from "@/app/lib/club-publico";
import "./club-publico.css";
import { BarraClub } from "./BarraClub";
import { ContactoClub } from "./ContactoClub";
import { CtaFlotante } from "./CtaFlotante";
import { OfertaDeportiva } from "./OfertaDeportiva";
import { PieClub } from "./PieClub";
import { PorQueElegirnos } from "./PorQueElegirnos";
import { PortadaClub } from "./PortadaClub";
import { SobreClub } from "./SobreClub";
import { SolicitudIngreso } from "./SolicitudIngreso";
import { SolicitudProvider } from "./SolicitudProvider";

/** Página pública completa de un club, con su identidad (nombre, acento, portada) y su oferta real. */
export function ClubPublico({ ficha, nonce }: { ficha: FichaClub; nonce?: string }) {
  const identidad = resolverIdentidad(ficha);
  const resumen = resumirOferta(ficha);
  const estilo = {
    "--cl-acento": identidad.acento.principal,
    "--cl-acento-texto": identidad.acento.contraste,
    "--cl-acento-tenue": identidad.acento.tenue,
  } as CSSProperties;
  const grupos = ficha.grupos.map((grupo) => grupo.nombre).filter(Boolean);
  const whatsapp = enlaceWhatsApp(
    ficha.whatsapp,
    `Hola, escribo desde la página de ${ficha.nombre}. Quiero información sobre el club.`,
  );

  const direcciones = ficha.sedes
    .filter((sede) => sede.direccion || sede.ciudad)
    .map((sede) => ({
      "@type": "PostalAddress",
      ...(sede.direccion ? { streetAddress: sede.direccion } : {}),
      ...(sede.ciudad ? { addressLocality: sede.ciudad } : {}),
      addressCountry: "CO",
    }));
  const datosEstructurados: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "SportsClub",
    name: ficha.nombre,
    sport: "Cheerleading",
    ...(ficha.descripcion?.trim() || ficha.lema?.trim()
      ? { description: ficha.descripcion?.trim() || ficha.lema?.trim() }
      : {}),
    ...(direcciones.length > 0 ? { address: direcciones.length === 1 ? direcciones[0] : direcciones } : {}),
  };

  return (
    <div className="cl-pagina" style={estilo}>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datosEstructurados).replace(/</g, "\\u003c") }}
      />

      <SolicitudProvider>
        <BarraClub nombre={ficha.nombre} identidad={identidad} logoUrl={ficha.logoUrl} />
        <PortadaClub ficha={ficha} identidad={identidad} resumen={resumen} />
        <SobreClub ficha={ficha} resumen={resumen} />
        <OfertaDeportiva ficha={ficha} />
        <PorQueElegirnos ficha={ficha} resumen={resumen} />
        <ContactoClub ficha={ficha} />
        <SolicitudIngreso slug={ficha.slug} nombreClub={ficha.nombre} grupos={grupos} />
        <PieClub ficha={ficha} identidad={identidad} ciudades={resumen.ciudades} />
        <CtaFlotante />
        {whatsapp && (
          <a
            className="cl-whatsapp-flotante"
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Escribir a ${ficha.nombre} por WhatsApp`}
          >
            <MessageCircle size={24} aria-hidden="true" />
          </a>
        )}
      </SolicitudProvider>
    </div>
  );
}
