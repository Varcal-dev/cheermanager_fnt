import { api } from "@/lib/api";

// Vínculos del personal (F3 3.1): modalidad, vigencia y valor pactado de cada entrenador.

export type Modalidad = "LABORAL" | "PRESTACION_SERVICIOS";
export type UnidadValor = "HORA" | "SESION" | "MES";
export type EstadoVinculo = "VIGENTE" | "FUTURO" | "TERMINADO" | "ANULADO";

export const MODALIDADES: { valor: Modalidad; etiqueta: string }[] = [
  { valor: "LABORAL", etiqueta: "Relación laboral" },
  { valor: "PRESTACION_SERVICIOS", etiqueta: "Prestación de servicios" },
];
export const UNIDADES: { valor: UnidadValor; etiqueta: string }[] = [
  { valor: "HORA", etiqueta: "por hora" },
  { valor: "SESION", etiqueta: "por sesión" },
  { valor: "MES", etiqueta: "por mes" },
];
export const etiquetaModalidad = (m: string) => MODALIDADES.find((x) => x.valor === m)?.etiqueta ?? m;
export const etiquetaUnidad = (u: string) => UNIDADES.find((x) => x.valor === u)?.etiqueta ?? u;

export interface Vinculo {
  id: number; entrenadorId: number; entrenador: string; terceroId: number | null; tercero: string | null;
  modalidad: Modalidad; vigenteDesde: string; vigenteHasta: string | null; valor: number; unidad: UnidadValor;
  descripcion: string | null; anulado: boolean; estado: EstadoVinculo;
}
export interface SolicitudVinculo {
  entrenadorId: number; terceroId: number | null; modalidad: Modalidad; vigenteDesde: string; vigenteHasta: string | null;
  valor: number; unidad: UnidadValor; descripcion: string | null; cerrarVigente: boolean;
}

export const listarVinculos = (entrenadorId?: number) =>
  api.get<Vinculo[]>("/api/vinculos-personal", { params: entrenadorId ? { entrenadorId } : {} }).then((r) => r.data);
export const crearVinculo = (b: SolicitudVinculo) => api.post<Vinculo>("/api/vinculos-personal", b).then((r) => r.data);
export const terminarVinculo = (id: number, vigenteHasta: string) =>
  api.put<Vinculo>(`/api/vinculos-personal/${id}`, { vigenteHasta }).then((r) => r.data);
export const anularVinculo = (id: number) => api.post<Vinculo>(`/api/vinculos-personal/${id}/anular`).then((r) => r.data);
