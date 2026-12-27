import { api } from "@/lib/api";

export type TipoInteres = "CLASE_PRUEBA" | "INSCRIPCION" | "LISTA_ESPERA";
export type EstadoInteres = "NUEVO" | "CONTACTADO" | "PRUEBA_AGENDADA" | "ASISTIO" | "EN_ESPERA" | "INSCRITO" | "DESCARTADO";

export interface Interesado {
  id: number; tipo: TipoInteres; estado: EstadoInteres; contactoNombre: string; contactoCorreo: string; contactoTelefono: string;
  deportistaNombre: string; deportistaNacimiento: string; edad: number; experiencia: string | null; mensaje: string | null;
  grupoId: number | null; fechaPrueba: string | null; notas: string | null; fechaCreacion: string; posicionEspera: number | null;
  /** Deportista creado a partir de este interesado (si ya se convirtió). */
  deportistaId: number | null;
}
export interface ResumenInteresados { porEstado: Record<EstadoInteres, number>; enEspera: number; items: Interesado[] }

export const ESTADOS_INTERES: { valor: EstadoInteres; etiqueta: string }[] = [
  { valor: "NUEVO", etiqueta: "Nuevo" },
  { valor: "CONTACTADO", etiqueta: "Contactado" },
  { valor: "PRUEBA_AGENDADA", etiqueta: "Prueba agendada" },
  { valor: "ASISTIO", etiqueta: "Asistió a la prueba" },
  { valor: "EN_ESPERA", etiqueta: "En lista de espera" },
  { valor: "INSCRITO", etiqueta: "Inscrito" },
  { valor: "DESCARTADO", etiqueta: "Descartado" },
];
export const etiquetaEstadoInteres = (e: EstadoInteres) => ESTADOS_INTERES.find((x) => x.valor === e)?.etiqueta ?? e;
export const ETIQUETA_TIPO_INTERES: Record<TipoInteres, string> = {
  CLASE_PRUEBA: "Clase de prueba", INSCRIPCION: "Inscripción", LISTA_ESPERA: "Lista de espera",
};

export const listarInteresados = () => api.get<ResumenInteresados>("/api/interesados").then((r) => r.data);
export const actualizarInteresado = (id: number, body: { estado?: EstadoInteres; grupoId?: number; fechaPrueba?: string; notas?: string }) =>
  api.put<Interesado>(`/api/interesados/${id}`, body).then((r) => r.data);

/** El club decide si aparece en la página pública "Únete" (por defecto no aparece). */
export const obtenerVisibilidadUnete = () =>
  api.get<{ visible: boolean }>("/api/interesados/visibilidad").then((r) => r.data.visible);
export const configurarVisibilidadUnete = (visible: boolean) =>
  api.put<{ visible: boolean }>("/api/interesados/visibilidad", { visible }).then((r) => r.data.visible);

export interface ConversionInteresado {
  nombre?: string; apellidos?: string; tipoDocumento: string; numeroDocumento: string; generoId: number;
  nivelActualId?: number; parentesco?: string; acudienteApellidos?: string;
}
/** Crea al deportista (y al acudiente si es menor) con los datos del interesado. Todo o nada. */
export const convertirInteresado = (id: number, body: ConversionInteresado) =>
  api.post<{ interesadoId: number; deportistaId: number; acudienteVinculado: boolean }>(`/api/interesados/${id}/convertir`, body).then((r) => r.data);

/** El nombre completo que escribió el contacto, partido a la mitad como lo hace el back (para precargar el diálogo). */
export function partirNombre(completo: string): { nombre: string; apellidos: string } {
  const t = completo.trim().split(/\s+/).filter(Boolean);
  if (t.length < 2) return { nombre: t[0] ?? "", apellidos: "" };
  const corte = Math.ceil(t.length / 2);
  return { nombre: t.slice(0, corte).join(" "), apellidos: t.slice(corte).join(" ") };
}
