import { api } from "@/lib/api";

// Costo y margen por centro, deportista y temporada (F2 2.3). Informe de gestión, no contable.

export interface LineaCentro { centroId: number; nombre: string; tipo: string | null; ingreso: number; costo: number; margen: number; margenPct: number | null }
export interface LineaDeportista { deportistaId: number; nombre: string; grupos: string[]; ingreso: number; costoEstimado: number; margenEstimado: number }
export interface InformeMargen {
  desde: string; hasta: string; temporadaId: number | null; temporadaNombre: string | null; aviso: string;
  centros: LineaCentro[]; ingresoSinAsignar: number; costoSinAsignar: number;
  totalIngreso: number; totalCosto: number; margenTotal: number; margenTotalPct: number | null; recaudado: number;
  deportistas: LineaDeportista[]; costoNoAtribuidoADeportistas: number;
}
export interface TemporadaOpcion { id: number; nombre: string }

export const obtenerMargen = (params: { temporadaId?: number; desde?: string; hasta?: string }) =>
  api.get<InformeMargen>("/api/costos/margen", { params }).then((r) => r.data);
export const listarTemporadas = () => api.get<TemporadaOpcion[]>("/api/temporadas").then((r) => r.data ?? []);
