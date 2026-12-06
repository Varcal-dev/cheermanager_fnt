import { api } from "@/lib/api";

// Presupuesto mensual de gastos contra lo real (F2 2.4). Informe de gestión, no contable.

export interface LineaPresupuesto { id: number; periodo: string; categoriaId: number; centroId: number | null; monto: number }
export interface FilaCategoria {
  categoriaId: number | null; categoria: string; presupuesto: number; real: number; desviacion: number; desviacionPct: number | null;
  alerta: boolean; sinPresupuesto: boolean;
}
export interface FilaDetalle {
  categoriaId: number | null; categoria: string; centroId: number | null; centro: string; presupuesto: number; real: number; desviacion: number;
  desviacionPct: number | null; alerta: boolean; sinPresupuesto: boolean;
}
export interface Comparacion {
  desde: string; hasta: string; aviso: string; categorias: FilaCategoria[]; detalle: FilaDetalle[];
  totalPresupuesto: number; totalReal: number; desviacion: number; desviacionPct: number | null; alerta: boolean;
}

export const listarPresupuestoAnio = (anio: number) => api.get<LineaPresupuesto[]>("/api/presupuestos", { params: { anio } }).then((r) => r.data);
export const compararPresupuesto = (desde: string, hasta: string) =>
  api.get<Comparacion>("/api/presupuestos/comparacion", { params: { desde, hasta } }).then((r) => r.data);
export const guardarPresupuesto = (b: { periodo: string; categoriaId: number; centroId: number | null; monto: number }) =>
  api.put("/api/presupuestos", b).then((r) => r.data);
export const copiarPresupuesto = (periodo: string, sobrescribir: boolean) =>
  api.post<{ lineas: number }>("/api/presupuestos/copiar", { periodo, sobrescribir }).then((r) => r.data);
