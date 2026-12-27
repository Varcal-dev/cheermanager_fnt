import { urlPermitida, type IdentidadClub } from "@/app/lib/club-publico";

const TAMANOS = {
  sm: "cl-mono cl-mono--sm",
  lg: "cl-mono cl-mono--lg",
  xl: "cl-mono cl-mono--xl",
} as const;

/** Logotipo del club o, mientras el club no tenga uno, su monograma. Siempre va junto al nombre del club. */
export function MonogramaClub({
  identidad,
  logoUrl,
  tamano = "sm",
}: {
  identidad: IdentidadClub;
  logoUrl?: string | null;
  tamano?: keyof typeof TAMANOS;
}) {
  const logo = urlPermitida(logoUrl);
  return (
    <span className={TAMANOS[tamano]} aria-hidden="true">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" loading="lazy" />
      ) : (
        identidad.iniciales
      )}
    </span>
  );
}
