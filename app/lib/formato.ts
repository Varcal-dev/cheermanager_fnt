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

/**
 * Edad en años cumplidos a `hoy` (por defecto, hoy en Bogotá) para una fecha de nacimiento "yyyy-MM-dd".
 * Se calcula con los números del texto, sin Date: `new Date("2010-05-20")` es UTC y en Colombia da el día anterior.
 * Devuelve null si la fecha falta o no es válida.
 */
export function edadEn(nacimiento: string | null | undefined, hoy: string = hoyBogota()): number | null {
  const n = /^(\d{4})-(\d{2})-(\d{2})/.exec(nacimiento ?? "");
  const h = /^(\d{4})-(\d{2})-(\d{2})/.exec(hoy);
  if (!n || !h) return null;
  let edad = Number(h[1]) - Number(n[1]);
  if (Number(h[2]) < Number(n[2]) || (Number(h[2]) === Number(n[2]) && Number(h[3]) < Number(n[3]))) edad--;
  return edad;
}

/**
 * "yyyy-MM-dd" como Date a medianoche LOCAL, para los selectores de fecha (react-day-picker). Con
 * `new Date("2026-03-05")` (UTC) el selector mostraba el 4 y, al guardar, la fecha se corría un día en cada edición.
 */
export function fechaDiaALocal(iso: string | null | undefined): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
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
