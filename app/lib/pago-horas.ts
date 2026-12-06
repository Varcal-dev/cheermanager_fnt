import { api } from "@/lib/api";

// Pago de horas del personal como obligación (F3 3.2).

export interface LineaLiquidacion {
  horaId: number; fecha: string; grupoId: number | null; horas: number; vinculoId: number | null; modalidad: string | null;
  terceroId: number | null; valorHora: number | null; importe: number | null; motivo: string | null;
}
export interface GastoPorTercero { terceroId: number; tercero: string; horas: number; total: number }
export interface VistaLiquidacion {
  entrenadorId: number; entrenador: string; desde: string; hasta: string; lineas: LineaLiquidacion[]; gastos: GastoPorTercero[];
  horasLiquidables: number; total: number; horasExcluidas: number;
}
export interface ResultadoLiquidacion { gastos: { id: number; terceroNombre: string | null; total: number }[]; horas: number; total: number }
export type SoportePago = "CUENTA_COBRO" | "DOCUMENTO_SOPORTE" | "RECIBO" | "SIN_SOPORTE";
export const SOPORTES_PAGO: { valor: SoportePago; etiqueta: string }[] = [
  { valor: "CUENTA_COBRO", etiqueta: "Cuenta de cobro" },
  { valor: "DOCUMENTO_SOPORTE", etiqueta: "Documento soporte" },
  { valor: "RECIBO", etiqueta: "Recibo" },
  { valor: "SIN_SOPORTE", etiqueta: "Sin soporte" },
];

export const vistaPreviaLiquidacion = (entrenadorId: number, desde: string, hasta: string) =>
  api.get<VistaLiquidacion>("/api/liquidacion-horas", { params: { entrenadorId, desde, hasta } }).then((r) => r.data);

export const liquidarHoras = (b: { entrenadorId: number; desde: string; hasta: string; tipoSoporte: SoportePago; numeroSoporte: string | null; fechaVencimiento: string | null }) =>
  api.post<ResultadoLiquidacion>("/api/liquidacion-horas", b).then((r) => r.data);
