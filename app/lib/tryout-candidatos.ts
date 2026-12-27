import { api } from "@/lib/api";

export type DecisionTryout = "PENDIENTE" | "APROBADO" | "RECHAZADO";
export interface CandidatoTryout {
  id: number; interesadoId: number; nombre: string; contacto: string; decision: DecisionTryout; nota: string | null;
  puntajes: Record<string, number>; promedio: number | null; evaluados: number; totalCriterios: number; completo: boolean;
  deportistaId: number | null;
}

export const listarCandidatosTryout = (plantillaId: number, fecha: string) =>
  api.get<CandidatoTryout[]>(`/api/tryouts/${plantillaId}/candidatos`, { params: { fecha } }).then((r) => r.data);
export const agregarCandidatoTryout = (plantillaId: number, interesadoId: number, fecha: string) =>
  api.post<{ id: number }>(`/api/tryouts/${plantillaId}/candidatos`, { interesadoId, fecha }).then((r) => r.data);
export const guardarPuntajesTryout = (candidatoId: number, puntajes: { criterioId: number; puntaje: number }[]) =>
  api.put(`/api/tryouts/candidatos/${candidatoId}/puntajes`, { puntajes }).then((r) => r.data);
export const decidirCandidatoTryout = (candidatoId: number, decision: "APROBADO" | "RECHAZADO", nota?: string) =>
  api.post(`/api/tryouts/candidatos/${candidatoId}/decision`, { decision, nota }).then((r) => r.data);
export const quitarCandidatoTryout = (candidatoId: number) => api.delete(`/api/tryouts/candidatos/${candidatoId}`).then((r) => r.data);
