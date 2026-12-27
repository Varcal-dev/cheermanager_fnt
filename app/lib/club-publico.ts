// Página pública de cada club ("Únete" → ficha del club).
// Contrato con el backend (Spring): GET /api/public/clubes/{slug} y
// POST /api/public/clubes/{slug}/interesados. Ver docs/pagina-publica-club.md.

export const API_PUBLICA_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081";

export const URL_POLITICA_DATOS = "/legal/Politicas-Tratamiento-Y-Proteccion-Datos.pdf";

const SLUG_VALIDO = /^[a-z0-9-]{2,60}$/;

export interface HorarioPublico {
  dia: string;
  inicio: string;
  fin: string;
}

export interface GrupoPublico {
  nombre: string;
  tipo: string | null;
  nivel: string | null;
  division: string | null;
  horarios: HorarioPublico[];
}

export interface SedePublica {
  nombre: string;
  direccion: string | null;
  ciudad: string | null;
}

export interface ResumenClub {
  nombre: string;
  slug: string;
  totalGrupos: number;
  niveles: string[];
  ciudades: string[];
}

/**
 * Ficha que devuelve el backend para un club publicado.
 * Los campos marcados como opcionales todavía no los envía la API: se leen si llegan
 * (ver la propuesta de ampliación en docs/pagina-publica-club.md) y, si no llegan, la
 * página usa la identidad provisional derivada del slug.
 */
export interface FichaClub {
  nombre: string;
  slug: string;
  sedes: SedePublica[];
  grupos: GrupoPublico[];
  lema?: string | null;
  descripcion?: string | null;
  logoUrl?: string | null;
  portadaUrl?: string | null;
  colorPrimario?: string | null;
  telefono?: string | null;
  whatsapp?: string | null;
  correo?: string | null;
  instagram?: string | null;
}

/** Solo se aceptan rutas propias o URLs http(s): lo demás se ignora. */
export function urlPermitida(valor: string | null | undefined): string | null {
  const url = (valor ?? "").trim();
  if (!url || /[\s"'()<>]/.test(url)) return null;
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  return /^https?:\/\//i.test(url) ? url : null;
}

export const normalizarSlug = (slug: string) => slug.trim().toLowerCase();

export const esSlugValido = (slug: string) => SLUG_VALIDO.test(normalizarSlug(slug));

export type ResultadoFicha =
  | { estado: "ok"; ficha: FichaClub }
  | { estado: "no-encontrado" }
  | { estado: "error" };

function esFicha(valor: unknown): valor is FichaClub {
  if (!valor || typeof valor !== "object") return false;
  const f = valor as Partial<FichaClub>;
  return typeof f.nombre === "string" && f.nombre.trim() !== "" && Array.isArray(f.sedes) && Array.isArray(f.grupos);
}

/** Lee la ficha pública. Nunca lanza: la página necesita distinguir "no existe" de "no se pudo conectar". */
export async function pedirFichaPublica(slug: string): Promise<ResultadoFicha> {
  const normalizado = normalizarSlug(slug);
  if (!esSlugValido(normalizado)) return { estado: "no-encontrado" };
  try {
    const res = await fetch(`${API_PUBLICA_URL}/api/public/clubes/${encodeURIComponent(normalizado)}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return { estado: "no-encontrado" };
    if (!res.ok) return { estado: "error" };
    const ficha: unknown = await res.json();
    return esFicha(ficha) ? { estado: "ok", ficha } : { estado: "error" };
  } catch {
    return { estado: "error" };
  }
}

// ---- Identidad visual ------------------------------------------------------
// Mientras el club no tenga logotipo, colores ni portada en el backend, la página
// deriva una identidad estable de su slug: iniciales, un acento de una paleta
// atlética y una portada de la plantilla. En cuanto la API envíe colorPrimario,
// portadaUrl o logoUrl, esos valores mandan.

export interface AcentoClub {
  nombre: string;
  principal: string;
  contraste: string;
  tenue: string;
}

export interface IdentidadClub {
  iniciales: string;
  acento: AcentoClub;
  portada: string;
}

const ACENTOS: Omit<AcentoClub, "tenue">[] = [
  { nombre: "cobalto", principal: "#2B4EFF", contraste: "#ffffff" },
  { nombre: "carmesi", principal: "#E11D48", contraste: "#ffffff" },
  { nombre: "ambar", principal: "#FFB020", contraste: "#0b0e13" },
  { nombre: "naranja", principal: "#FF6B1A", contraste: "#0b0e13" },
  { nombre: "turquesa", principal: "#12C4B2", contraste: "#0b0e13" },
  { nombre: "fucsia", principal: "#FF4FA3", contraste: "#0b0e13" },
];

const PORTADAS = ["/unete/portada-1.jpg", "/unete/portada-2.jpg"];

const TINTA = "#0b0e13";
const BLANCO = "#ffffff";

/** Hash djb2: suficiente para repartir clubes entre la paleta sin depender de nada externo. */
export function hashClub(clave: string): number {
  let h = 5381;
  for (let i = 0; i < clave.length; i++) h = ((h << 5) + h + clave.charCodeAt(i)) >>> 0;
  return h >>> 0;
}

function hexARgb(hex: string): [number, number, number] | null {
  const limpio = hex.trim().replace(/^#/, "");
  const completo = limpio.length === 3 ? limpio.split("").map((c) => c + c).join("") : limpio;
  if (!/^[0-9a-f]{6}$/i.test(completo)) return null;
  return [0, 2, 4].map((i) => parseInt(completo.slice(i, i + 2), 16)) as [number, number, number];
}

/** Luminancia relativa (WCAG) para decidir si el texto sobre el acento va en tinta o en blanco. */
function luminancia([r, g, b]: [number, number, number]): number {
  const lineal = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b);
}

function contrasteSobre(hex: string): string {
  const rgb = hexARgb(hex);
  if (!rgb) return BLANCO;
  const l = luminancia(rgb);
  // Se compara el contraste contra blanco y contra tinta y se elige el mayor.
  const conBlanco = 1.05 / (l + 0.05);
  const conTinta = (l + 0.05) / (luminancia([11, 14, 19]) + 0.05);
  return conBlanco >= conTinta ? BLANCO : TINTA;
}

function conAlfa(hex: string, alfa: number): string {
  const rgb = hexARgb(hex) ?? [43, 78, 255];
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alfa})`;
}

const CONECTORAS = new Set(["de", "del", "la", "las", "los", "y", "e", "el", "club", "the", "of"]);

/** Iniciales del club para el monograma: las dos primeras palabras con peso (sin "de", "la", "club"...). */
export function inicialesClub(nombre: string): string {
  const palabras = nombre
    .split(/\s+/)
    .map((p) => p.replace(/^[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+|[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+$/g, ""))
    .filter(Boolean);
  const utiles = palabras.filter((p) => !CONECTORAS.has(p.toLowerCase()));
  const fuente = utiles.length ? utiles : palabras;
  const iniciales = fuente.slice(0, 2).map((p) => p[0].toUpperCase()).join("");
  return iniciales || "C";
}

export function resolverIdentidad(ficha: Pick<FichaClub, "slug" | "nombre" | "colorPrimario" | "portadaUrl">): IdentidadClub {
  const h = hashClub(ficha.slug || ficha.nombre.toLowerCase());
  const base = ACENTOS[h % ACENTOS.length];
  const principal = ficha.colorPrimario && hexARgb(ficha.colorPrimario) ? ficha.colorPrimario.trim() : base.principal;
  const acento: AcentoClub = {
    nombre: ficha.colorPrimario && hexARgb(ficha.colorPrimario) ? "club" : base.nombre,
    principal,
    contraste: ficha.colorPrimario && hexARgb(ficha.colorPrimario) ? contrasteSobre(principal) : base.contraste,
    tenue: conAlfa(principal, 0.14),
  };
  const portada = urlPermitida(ficha.portadaUrl) ?? PORTADAS[(h >>> 4) % PORTADAS.length];
  return { iniciales: inicialesClub(ficha.nombre), acento, portada };
}

// ---- Horarios y oferta deportiva -------------------------------------------

const DIAS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
const ETIQUETA_DIA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export const sinTildes = (texto: string) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function ordenDia(dia: string): number {
  const i = DIAS.indexOf(sinTildes(dia.trim()));
  return i === -1 ? DIAS.length : i;
}

export function abreviarDia(dia: string): string {
  const i = DIAS.indexOf(sinTildes(dia.trim()));
  return i === -1 ? dia.trim().slice(0, 3) : ETIQUETA_DIA[i];
}

export interface DiaConHorarios {
  dia: string;
  etiqueta: string;
  bloques: HorarioPublico[];
}

/** Agrupa los horarios de un grupo por día, en orden de semana y luego por hora de inicio. */
export function agruparHorarios(horarios: HorarioPublico[]): DiaConHorarios[] {
  const porDia = new Map<string, HorarioPublico[]>();
  for (const h of horarios) {
    if (!h || !h.dia) continue;
    const clave = sinTildes(h.dia.trim());
    porDia.set(clave, [...(porDia.get(clave) ?? []), h]);
  }
  return [...porDia.entries()]
    .sort(([a], [b]) => ordenDia(a) - ordenDia(b))
    .map(([dia, bloques]) => ({
      dia,
      etiqueta: abreviarDia(dia),
      bloques: [...bloques].sort((x, y) => (x.inicio ?? "").localeCompare(y.inicio ?? "")),
    }));
}

export interface ResumenOferta {
  totalGrupos: number;
  totalSedes: number;
  sesionesSemanales: number;
  divisiones: string[];
  niveles: string[];
  tipos: string[];
  dias: string[];
  ciudades: string[];
}

const unicos = (valores: (string | null | undefined)[]) =>
  [...new Set(valores.map((v) => (v ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));

/** Lo que el club publica hoy, calculado solo con datos reales de la ficha. */
export function resumirOferta(ficha: Pick<FichaClub, "grupos" | "sedes">): ResumenOferta {
  const grupos = ficha.grupos ?? [];
  const sedes = ficha.sedes ?? [];
  const horarios = grupos.flatMap((g) => g.horarios ?? []);
  const dias = unicos(horarios.map((h) => sinTildes(h.dia ?? ""))).sort((a, b) => ordenDia(a) - ordenDia(b));
  return {
    totalGrupos: grupos.length,
    totalSedes: sedes.length,
    sesionesSemanales: horarios.length,
    divisiones: unicos(grupos.map((g) => g.division)),
    niveles: unicos(grupos.map((g) => g.nivel)),
    tipos: unicos(grupos.map((g) => g.tipo)),
    dias,
    ciudades: unicos(sedes.map((s) => s.ciudad)),
  };
}

// ---- Enlaces de contacto ----------------------------------------------------

export function soloDigitos(valor: string): string {
  return (valor ?? "").replace(/\D/g, "");
}

export function enlaceMapa(sede: SedePublica): string | null {
  const consulta = [sede.direccion, sede.ciudad, "Colombia"].filter(Boolean).join(", ");
  if (!sede.direccion && !sede.ciudad) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`;
}

export function enlaceWhatsApp(numero: string | null | undefined, texto?: string): string | null {
  const digitos = soloDigitos(numero ?? "");
  if (digitos.length < 7) return null;
  // wa.me exige el indicativo del país; Colombia es 57. Si el club ya lo escribió, se respeta.
  const internacional = digitos.length === 10 && digitos.startsWith("3") ? `57${digitos}` : digitos;
  const consulta = texto ? `?text=${encodeURIComponent(texto)}` : "";
  return `https://wa.me/${internacional}${consulta}`;
}

export function enlaceInstagram(usuario: string | null | undefined): string | null {
  const limpio = (usuario ?? "").trim();
  if (!limpio) return null;
  if (/^https?:\/\//i.test(limpio)) return limpio;
  const handle = limpio.replace(/^@/, "").replace(/^instagram\.com\//i, "").replace(/\/+$/, "");
  return handle ? `https://instagram.com/${encodeURIComponent(handle)}` : null;
}

export const enlaceCorreo = (correo: string | null | undefined) => {
  const limpio = (correo ?? "").trim();
  return limpio && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(limpio) ? `mailto:${limpio}` : null;
};

export const enlaceTelefono = (telefono: string | null | undefined) => {
  const digitos = soloDigitos(telefono ?? "");
  return digitos.length >= 7 ? `tel:${digitos}` : null;
};

// ---- Solicitud de ingreso ---------------------------------------------------

export const TIPOS_SOLICITUD = [
  { valor: "CLASE_PRUEBA", titulo: "Clase de prueba", ayuda: "Quieres entrenar una vez con el equipo antes de decidir." },
  { valor: "INSCRIPCION", titulo: "Inscripción", ayuda: "Quieres iniciar el proceso para ingresar a un grupo." },
  { valor: "LISTA_ESPERA", titulo: "Lista de espera", ayuda: "Quieres quedar en la fila por si se abre un cupo." },
] as const;

export type TipoSolicitud = (typeof TIPOS_SOLICITUD)[number]["valor"];

export const PARENTESCOS = [
  "Madre",
  "Padre",
  "Acudiente",
  "Tutor legal",
  "Deportista mayor de edad",
  "Otro",
] as const;

export const EXPERIENCIAS = ["Menos de 1 año", "Entre 1 y 3 años", "Más de 3 años"] as const;

export const SIN_DIVISION = "no-se";

export const LIMITES = { experiencia: 300, mensaje: 500 } as const;

export interface DatosSolicitud {
  tipo: TipoSolicitud;
  nombres: string;
  apellidos: string;
  nacimiento: string;
  experiencia: string;
  infoDeportiva: string;
  contactoNombre: string;
  parentesco: string;
  telefono: string;
  correo: string;
  interesGrupo: string;
  mensaje: string;
  consentimiento: boolean;
  /** Campo trampa (invisible para personas): si viene con valor, el backend descarta el envío. */
  sitioWeb?: string;
}

export const SOLICITUD_VACIA: DatosSolicitud = {
  tipo: "CLASE_PRUEBA",
  nombres: "",
  apellidos: "",
  nacimiento: "",
  experiencia: "",
  infoDeportiva: "",
  contactoNombre: "",
  parentesco: "",
  telefono: "",
  correo: "",
  interesGrupo: SIN_DIVISION,
  mensaje: "",
  consentimiento: false,
  sitioWeb: "",
};

export type CampoSolicitud =
  | "nombres"
  | "apellidos"
  | "nacimiento"
  | "experiencia"
  | "contactoNombre"
  | "parentesco"
  | "telefono"
  | "correo"
  | "mensaje"
  | "consentimiento";

export type ErroresSolicitud = Partial<Record<CampoSolicitud, string>>;

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const compactar = (texto: string) => (texto ?? "").trim().replace(/\s+/g, " ");

/** Edad cumplida en años a la fecha de referencia; null si la fecha no es válida. */
export function edadEn(nacimiento: string, referencia = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((nacimiento ?? "").trim());
  if (!m) return null;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  const fecha = new Date(anio, mes - 1, dia);
  if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes - 1 || fecha.getDate() !== dia) return null;
  let edad = referencia.getFullYear() - anio;
  const cumplePendiente =
    referencia.getMonth() < mes - 1 || (referencia.getMonth() === mes - 1 && referencia.getDate() < dia);
  if (cumplePendiente) edad -= 1;
  return edad;
}

export function componerExperiencia(d: Pick<DatosSolicitud, "experiencia" | "infoDeportiva">): string {
  const nivel = d.experiencia.trim();
  const info = d.infoDeportiva.trim();
  const parteNivel = nivel ? `${nivel}.` : "";
  return [parteNivel, info].filter(Boolean).join(" ").trim();
}

/**
 * El backend guarda un solo "mensaje" y no tiene columnas para la división de interés ni el parentesco.
 * Hasta que se agreguen (ver docs/pagina-publica-club.md), esos datos viajan etiquetados al inicio del mensaje,
 * así el club los ve en la gestión de pre-inscripciones sin perder información.
 */
export function componerMensaje(d: Pick<DatosSolicitud, "interesGrupo" | "parentesco" | "mensaje">): string {
  const lineas: string[] = [];
  if (d.interesGrupo && d.interesGrupo !== SIN_DIVISION) lineas.push(`División o equipo de interés: ${d.interesGrupo.trim()}`);
  if (d.parentesco.trim()) lineas.push(`Parentesco con el deportista: ${d.parentesco.trim()}`);
  const encabezado = lineas.join("\n");
  const cuerpo = d.mensaje.trim();
  return [encabezado, cuerpo].filter(Boolean).join("\n\n").trim();
}

/** Reglas espejo de InteresadoService.registrarPublico para avisar en el formulario antes de enviar. */
export function validarSolicitud(d: DatosSolicitud, referencia = new Date()): ErroresSolicitud {
  const errores: ErroresSolicitud = {};

  if (compactar(d.nombres).length < 2) errores.nombres = "Escribe los nombres del deportista.";
  else if (`${compactar(d.nombres)} ${compactar(d.apellidos)}`.trim().length > 120) {
    errores.nombres = "Entre nombres y apellidos no puede superar 120 caracteres.";
  }
  if (compactar(d.apellidos).length < 1) errores.apellidos = "Escribe los apellidos del deportista.";

  const edad = edadEn(d.nacimiento, referencia);
  if (!d.nacimiento.trim()) errores.nacimiento = "Indica la fecha de nacimiento del deportista.";
  else if (edad === null || edad < 3 || edad > 60) {
    errores.nacimiento = "Revisa la fecha: el deportista debe tener entre 3 y 60 años.";
  }

  if (componerExperiencia(d).length > LIMITES.experiencia) {
    errores.experiencia = `La información deportiva es demasiado larga (máximo ${LIMITES.experiencia} caracteres).`;
  }
  if (compactar(d.contactoNombre).length < 2) {
    errores.contactoNombre = "Escribe el nombre completo de la persona de contacto.";
  } else if (compactar(d.contactoNombre).length > 120) {
    errores.contactoNombre = "El nombre no puede superar 120 caracteres.";
  }
  if (!d.parentesco.trim()) errores.parentesco = "Indica tu parentesco con el deportista.";

  const digitos = soloDigitos(d.telefono);
  if (digitos.length < 7) errores.telefono = "Escribe un teléfono de contacto válido (mínimo 7 dígitos).";
  else if (digitos.length > 15) errores.telefono = "El teléfono no puede tener más de 15 dígitos.";

  if (!CORREO.test(d.correo.trim())) errores.correo = "Escribe un correo electrónico válido.";
  else if (d.correo.trim().length > 150) errores.correo = "El correo no puede superar 150 caracteres.";

  if (componerMensaje(d).length > LIMITES.mensaje) {
    errores.mensaje = `El mensaje es demasiado largo (máximo ${LIMITES.mensaje} caracteres en total).`;
  }
  if (!d.consentimiento) errores.consentimiento = "Debes autorizar el tratamiento de los datos personales.";

  return errores;
}

export const tieneErrores = (errores: ErroresSolicitud) => Object.keys(errores).length > 0;

export interface CuerpoSolicitud {
  tipo: TipoSolicitud;
  contactoNombre: string;
  contactoCorreo: string;
  contactoTelefono: string;
  deportistaNombre: string;
  deportistaNacimiento: string;
  experiencia?: string;
  mensaje?: string;
  consentimiento: true;
  website: string;
}

/** Traduce el formulario al cuerpo exacto que espera POST /api/public/clubes/{slug}/interesados. */
export function construirCuerpoSolicitud(d: DatosSolicitud): CuerpoSolicitud {
  const experiencia = componerExperiencia(d);
  const mensaje = componerMensaje(d);
  return {
    tipo: d.tipo,
    contactoNombre: compactar(d.contactoNombre),
    contactoCorreo: d.correo.trim().toLowerCase(),
    contactoTelefono: d.telefono.trim(),
    deportistaNombre: `${compactar(d.nombres)} ${compactar(d.apellidos)}`.trim(),
    deportistaNacimiento: d.nacimiento.trim(),
    ...(experiencia ? { experiencia } : {}),
    ...(mensaje ? { mensaje } : {}),
    consentimiento: true,
    website: d.sitioWeb ?? "",
  };
}

export type RespuestaSolicitud = { ok: true } | { ok: false; mensaje: string };

/** Interpreta la respuesta del endpoint público. El backend responde igual si guardó o si era repetida. */
export function interpretarRespuestaSolicitud(estado: number, cuerpo: unknown): RespuestaSolicitud {
  if (estado === 201 || estado === 200) return { ok: true };
  const delServidor =
    cuerpo && typeof cuerpo === "object" && typeof (cuerpo as { message?: unknown }).message === "string"
      ? (cuerpo as { message: string }).message
      : null;
  if (estado === 429) {
    return { ok: false, mensaje: delServidor ?? "Recibimos muchos intentos desde tu conexión. Inténtalo de nuevo en una hora." };
  }
  if (estado === 400) {
    return { ok: false, mensaje: delServidor ?? "Revisa los datos: hay un campo con un formato que no es válido." };
  }
  return { ok: false, mensaje: "No pudimos registrar tu solicitud en este momento. Inténtalo de nuevo en unos minutos." };
}

export const MENSAJE_SIN_CONEXION =
  "No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo; tus datos siguen aquí.";

/** Envía la solicitud al endpoint existente de pre-inscripción. Nunca lanza. */
export async function enviarSolicitud(slug: string, cuerpo: CuerpoSolicitud): Promise<RespuestaSolicitud> {
  try {
    const res = await fetch(`${API_PUBLICA_URL}/api/public/clubes/${encodeURIComponent(normalizarSlug(slug))}/interesados`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(15000),
    });
    const datos: unknown = await res.json().catch(() => null);
    return interpretarRespuestaSolicitud(res.status, datos);
  } catch {
    return { ok: false, mensaje: MENSAJE_SIN_CONEXION };
  }
}
