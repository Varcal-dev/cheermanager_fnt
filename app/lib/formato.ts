// Fechas y dinero en la zona horaria del club (Colombia, America/Bogota, UTC-5, sin horario de verano).
//
// Por qué existe: `new Date().toISOString().slice(0, 10)` da la fecha en UTC, y entre las 7 pm y la medianoche
// en Colombia ya es "mañana" en UTC: cobros con fecha del día siguiente, mora un día antes, periodos del mes
// siguiente. Y `new Date("2026-03-05")` se interpreta como UTC y, mostrada en Colombia, sale el día 4.
// Una fecha "solo día" es un texto yyyy-MM-dd: se compara y se muestra como texto, sin pasar por Date.

const ZONA = "America/Bogota";

/** Fecha de hoy en Bogotá, "yyyy-MM-dd". `ahora` solo se usa en pruebas. */
export function hoyBogota(ahora: Date = new Date()): string {
  return ahora.toLocaleDateString("en-CA", { timeZone: ZONA });
}

/** Mes actual en Bogotá, "yyyy-MM". */
export function mesActualBogota(ahora: Date = new Date()): string {
  return hoyBogota(ahora).slice(0, 7);
}

/** Primer día del mes actual en Bogotá, "yyyy-MM-01". */
export function primerDiaMesBogota(ahora: Date = new Date()): string {
  return `${mesActualBogota(ahora)}-01`;
}

/** Año actual en Bogotá. */
export function anioActualBogota(ahora: Date = new Date()): number {
  return Number(hoyBogota(ahora).slice(0, 4));
}

/**
 * Muestra una fecha "yyyy-MM-dd" (o un datetime ISO, tomando solo el día) como dd/MM/yyyy sin que la zona horaria
 * la corra un día. Devuelve "—" si no hay fecha o no es válida.
 */
export function fechaDia(iso: string | null | undefined): string {
  if (!iso) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return "—";
  return `${m[3]}/${m[2]}/${m[1]}`;
}

/** Muestra un instante (con hora) en hora de Bogotá, "dd/MM/yyyy h:mm a. m.". Devuelve "—" si no es válido. */
export function fechaHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-CO", {
    timeZone: ZONA,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/** Pesos colombianos sin decimales, "$1.500". Un valor que no es número se muestra como "—", no como $0. */
export function formatCOP(valor: number | null | undefined): string {
  if (valor == null || !Number.isFinite(valor)) return "—";
  return valor.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
}
