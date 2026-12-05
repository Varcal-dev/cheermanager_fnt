import { api } from "@/lib/api";
import type { PaginaTerceros } from "@/app/lib/gastos";

// Gastos y cuentas por pagar (F1 1.4): obligaciones, pagos, abonos y anticipos.

export type EstadoGasto = "POR_APROBAR" | "PENDIENTE" | "PARCIAL" | "PAGADA" | "VENCIDA" | "ANULADA" | "RECHAZADA";
export type TipoSoporteGasto = "FACTURA_ELECTRONICA" | "DOCUMENTO_SOPORTE" | "CUENTA_COBRO" | "RECIBO" | "SIN_SOPORTE";

export const TIPOS_SOPORTE_GASTO: { valor: TipoSoporteGasto; etiqueta: string }[] = [
  { valor: "FACTURA_ELECTRONICA", etiqueta: "Factura electrónica" },
  { valor: "DOCUMENTO_SOPORTE", etiqueta: "Documento soporte" },
  { valor: "CUENTA_COBRO", etiqueta: "Cuenta de cobro" },
  { valor: "RECIBO", etiqueta: "Recibo" },
  { valor: "SIN_SOPORTE", etiqueta: "Sin soporte" },
];

export const ESTADOS_GASTO: { valor: EstadoGasto; etiqueta: string }[] = [
  { valor: "POR_APROBAR", etiqueta: "Por aprobar" },
  { valor: "PENDIENTE", etiqueta: "Pendiente" },
  { valor: "PARCIAL", etiqueta: "Pago parcial" },
  { valor: "VENCIDA", etiqueta: "Vencida" },
  { valor: "PAGADA", etiqueta: "Pagada" },
  { valor: "ANULADA", etiqueta: "Anulada" },
];

export const etiquetaEstadoGasto = (e: string) =>
  e === "RECHAZADA" ? "Rechazada" : ESTADOS_GASTO.find((x) => x.valor === e)?.etiqueta ?? e;

export interface Gasto {
  id: number;
  terceroId: number;
  terceroNombre: string | null;
  categoriaId: number | null;
  categoriaNombre: string | null;
  concepto: string;
  fechaEmision: string;
  fechaVencimiento: string;
  subtotal: number;
  iva: number;
  retenciones: number;
  total: number;
  tipoSoporte: TipoSoporteGasto;
  numeroSoporte: string | null;
  cufe: string | null;
  pagado: number;
  saldo: number;
  estado: EstadoGasto;
  advertencia: string | null;
  anulada: boolean;
  motivoAnulacion: string | null;
  recurrenteId: number | null;
  periodo: string | null;
  estadoAprobacion: "APROBADA" | "PENDIENTE" | "RECHAZADA";
}

export type PaginaGastos = Omit<PaginaTerceros, "contenido"> & { contenido: Gasto[] };

export interface PagoTercero {
  id: number;
  terceroId: number;
  terceroNombre: string | null;
  cuentaId: number;
  tipo: "PAGO" | "ANTICIPO";
  fecha: string;
  monto: number;
  aplicado: number;
  disponible: number;
  referencia: string | null;
  anulado: boolean;
  motivoAnulacion: string | null;
}

export interface SolicitudGasto {
  terceroId: number;
  categoriaId?: number;
  concepto: string;
  fechaEmision: string;
  fechaVencimiento: string;
  subtotal: number;
  iva: number;
  retenciones: number;
  tipoSoporte: TipoSoporteGasto;
  numeroSoporte?: string;
  cufe?: string;
  pagarAhora?: { cuentaId: number; fecha: string; referencia?: string };
  reparto?: import("@/app/lib/centros").LineaReparto[];
}

export interface ResultadoGasto {
  obligacion: Gasto | null;
  pago: PagoTercero | null;
  aviso: string | null;
}

export interface SaldoTercero {
  terceroId: number;
  porPagar: number;
  saldoAFavor: number;
}

export const listarGastos = (p: { q?: string; estado?: string; terceroId?: number; pagina: number; tamano: number }) =>
  api.get<PaginaGastos>("/api/gastos", { params: p }).then((r) => r.data);
export const crearGasto = (b: SolicitudGasto) => api.post<ResultadoGasto>("/api/gastos", b).then((r) => r.data);
export const anularGasto = (id: number, motivo: string) => api.post<Gasto>(`/api/gastos/${id}/anular`, { motivo }).then((r) => r.data);
export const pagarGasto = (b: {
  terceroId: number; cuentaId: number; fecha: string; monto: number; referencia?: string;
  aplicaciones: { obligacionId: number; monto: number }[];
}) => api.post<ResultadoGasto>("/api/gastos/pagos", b).then((r) => r.data);
export const aplicarPago = (pagoId: number, aplicaciones: { obligacionId: number; monto: number }[]) =>
  api.post<ResultadoGasto>(`/api/gastos/pagos/${pagoId}/aplicar`, aplicaciones).then((r) => r.data);
export const anularPagoTercero = (id: number, motivo: string) => api.post<PagoTercero>(`/api/gastos/pagos/${id}/anular`, { motivo }).then((r) => r.data);
export const listarPagosTercero = (terceroId: number) => api.get<PagoTercero[]>(`/api/gastos/terceros/${terceroId}/pagos`).then((r) => r.data);
export const saldoTercero = (terceroId: number) => api.get<SaldoTercero>(`/api/gastos/terceros/${terceroId}/saldo`).then((r) => r.data);

// Aprobación (F1 1.5): quien aprueba puede corregir los valores mientras el gasto está pendiente.
export const aprobarGasto = (id: number, ajuste?: { subtotal: number; iva: number; retenciones: number }) =>
  api.post<Gasto>(`/api/gastos/${id}/aprobar`, ajuste ?? {}).then((r) => r.data);
export const rechazarGasto = (id: number, motivo: string) => api.post<Gasto>(`/api/gastos/${id}/rechazar`, { motivo }).then((r) => r.data);
