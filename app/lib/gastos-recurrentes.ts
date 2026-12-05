import { api } from "@/lib/api";
import type { LineaReparto, LineaRepartoDTO } from "@/app/lib/centros";

// Gastos recurrentes (F1 1.5): una plantilla genera la obligación de cada periodo.

export const FRECUENCIAS: { valor: number; etiqueta: string }[] = [
  { valor: 1, etiqueta: "Cada mes" },
  { valor: 2, etiqueta: "Cada 2 meses" },
  { valor: 3, etiqueta: "Cada 3 meses" },
  { valor: 6, etiqueta: "Cada 6 meses" },
  { valor: 12, etiqueta: "Cada año" },
];

export const etiquetaFrecuencia = (n: number) => FRECUENCIAS.find((f) => f.valor === n)?.etiqueta ?? `Cada ${n} meses`;

export type TipoSoporteRecurrente = "DOCUMENTO_SOPORTE" | "CUENTA_COBRO" | "RECIBO" | "SIN_SOPORTE";

export interface Recurrente {
  id: number;
  terceroId: number;
  terceroNombre: string | null;
  categoriaId: number | null;
  categoriaNombre: string | null;
  concepto: string;
  subtotal: number;
  iva: number;
  retenciones: number;
  total: number;
  tipoSoporte: TipoSoporteRecurrente;
  cadaMeses: number;
  diaMes: number;
  diasParaPagar: number;
  desde: string;
  hasta: string | null;
  requiereAprobacion: boolean;
  activa: boolean;
  ultimoPeriodo: string | null;
  proximoPeriodo: string | null;
  reparto: LineaRepartoDTO[];
}

export interface SolicitudRecurrente {
  terceroId: number;
  categoriaId?: number;
  concepto: string;
  subtotal: number;
  iva: number;
  retenciones: number;
  tipoSoporte: TipoSoporteRecurrente;
  cadaMeses: number;
  diaMes: number;
  diasParaPagar: number;
  desde: string;
  hasta?: string;
  requiereAprobacion: boolean;
  activa: boolean;
  /** undefined = no tocar el reparto; [] = quitarlo. */
  reparto?: LineaReparto[];
}

export const listarRecurrentes = () => api.get<Recurrente[]>("/api/gastos/recurrentes").then((r) => r.data);
export const crearRecurrente = (b: SolicitudRecurrente) => api.post<Recurrente>("/api/gastos/recurrentes", b).then((r) => r.data);
export const actualizarRecurrente = (id: number, b: SolicitudRecurrente) => api.put<Recurrente>(`/api/gastos/recurrentes/${id}`, b).then((r) => r.data);
export const generarRecurrentes = () => api.post<{ generadas: number; errores: string[] }>("/api/gastos/recurrentes/generar").then((r) => r.data);

export const aSolicitud = (r: Recurrente, cambios: Partial<SolicitudRecurrente> = {}): SolicitudRecurrente => ({
  terceroId: r.terceroId,
  categoriaId: r.categoriaId ?? undefined,
  concepto: r.concepto,
  subtotal: r.subtotal,
  iva: r.iva,
  retenciones: r.retenciones,
  tipoSoporte: r.tipoSoporte,
  cadaMeses: r.cadaMeses,
  diaMes: r.diaMes,
  diasParaPagar: r.diasParaPagar,
  desde: r.desde,
  hasta: r.hasta ?? undefined,
  requiereAprobacion: r.requiereAprobacion,
  activa: r.activa,
  ...cambios,
});
