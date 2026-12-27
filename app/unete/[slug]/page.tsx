import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { normalizarSlug, pedirFichaPublica, resolverIdentidad, resumirOferta } from "@/app/lib/club-publico";
import { ClubNoDisponible } from "@/app/components/unete/ClubNoDisponible";
import { ClubPublico } from "@/app/components/unete/ClubPublico";
import { ErrorCargaClub } from "@/app/components/unete/ErrorCargaClub";

// Página pública de un club (/unete/<slug>), sin sesión.
// Datos: GET /api/public/clubes/{slug} (ClubPublicoController) y el POST de pre-inscripción que usa el formulario.
// La petición se deduplica entre generateMetadata y la página con cache() de React.

const obtenerFicha = cache(pedirFichaPublica);

type Props = { params: Promise<{ slug: string }> };

function origenActual(cabeceras: Headers): string | undefined {
  const host = cabeceras.get("x-forwarded-host") ?? cabeceras.get("host");
  if (!host) return undefined;
  const protocolo = cabeceras.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  try {
    return new URL(`${protocolo}://${host}`).origin;
  } catch {
    return undefined;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const resultado = await obtenerFicha(slug);

  if (resultado.estado !== "ok") {
    return {
      title: resultado.estado === "no-encontrado" ? "Club no disponible · CheerManager" : "No pudimos cargar el club · CheerManager",
      robots: { index: false },
    };
  }

  const ficha = resultado.ficha;
  const resumen = resumirOferta(ficha);
  const ciudad = resumen.ciudades[0];
  const titulo = `${ficha.nombre}${ciudad ? ` · Cheerleading en ${ciudad}` : " · Cheerleading"}`;
  const descripcion = (
    ficha.descripcion?.trim() ||
    ficha.lema?.trim() ||
    `Conoce la oferta deportiva de ${ficha.nombre}, sus sedes y horarios, y envía tu solicitud de ingreso.`
  ).slice(0, 160);
  const identidad = resolverIdentidad(ficha);
  const origen = origenActual(await headers());

  return {
    ...(origen ? { metadataBase: new URL(origen) } : {}),
    title: titulo,
    description: descripcion,
    alternates: { canonical: `/unete/${ficha.slug}` },
    openGraph: {
      title: titulo,
      description: descripcion,
      type: "website",
      images: [{ url: identidad.portada }],
    },
    twitter: { card: "summary_large_image", title: titulo, description: descripcion },
  };
}

export default async function ClubPublicoPage({ params }: Props) {
  const { slug } = await params;
  const resultado = await obtenerFicha(slug);

  if (resultado.estado === "no-encontrado") return <ClubNoDisponible />;
  if (resultado.estado === "error") return <ErrorCargaClub />;

  const ficha = resultado.ficha;
  // El slug oficial es el del club: si llegan mayúsculas o un alias, se redirige a la URL canónica.
  if (normalizarSlug(slug) !== ficha.slug) redirect(`/unete/${ficha.slug}`);

  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return <ClubPublico ficha={ficha} nonce={nonce} />;
}
