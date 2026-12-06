import { api } from "@/lib/api";

// Centros de costo y reparto de gastos (F2 2.1). Informe de gestión, no contable.

export type TipoCentro = "GRUPO" | "EVENTO" | "ADMINISTRACION" | "INSTALACION" | "OTRO";
export const TIPOS_CENTRO: { valor: TipoCentro; etiqueta: string }[] = [
  { valor: "GRUPO", etiqueta: "Grupo" },
  { valor: "EVENTO", etiqueta: "Evento" },
  { valor: "ADMINISTRACION", etiqueta: "Administración" },
  { valor: "INSTALACION", etiqueta: "Instalación" },
  { valor: "OTRO", etiqueta: "Otro" },
];
export const etiquetaTipoCentro = (t: string) => TIPOS_CENTRO.find((x) => x.valor === t)?.etiqueta ?? t;

export interface Centro {
  id: number; nombre: string; tipo: TipoCentro; grupoId: number | null; grupoNombre: string | null;
  eventoId: number | null; eventoNombre: string | null; activo: boolean;
}
export interface SolicitudCentro { nombre: string; tipo: TipoCentro; grupoId?: number; eventoId?: number; activo?: boolean }

/** Una línea del reparto: o porcentaje o valor (todas las líneas del mismo modo). */
export interface LineaReparto { centroId: number; porcentaje?: number; valor?: number }
export interface LineaRepartoDTO { centroId: number; centroNombre: string | null; porcentaje: number; valor: number | null }
export interface Reparto { entidadTipo: string; entidadId: number; total: number | null; lineas: LineaRepartoDTO[]; sinAsignar: number | null }

export const listarCentros = () => api.get<Centro[]>("/api/centros-costo").then((r) => r.data);
export const crearCentro = (b: SolicitudCentro) => api.post<Centro>("/api/centros-costo", b).then((r) => r.data);
export const actualizarCentro = (id: number, b: SolicitudCentro) => api.put<Centro>(`/api/centros-costo/${id}`, b).then((r) => r.data);
export const obtenerReparto = (gastoId: number) => api.get<Reparto>(`/api/gastos/${gastoId}/reparto`).then((r) => r.data);
export const guardarReparto = (gastoId: number, lineas: LineaReparto[]) => api.put<Reparto>(`/api/gastos/${gastoId}/reparto`, lineas).then((r) => r.data);

// Centro de costo de cada factura (F2 2.2): se guarda al emitirla (foto fija) y se puede corregir a mano.
export const obtenerRepartoFactura = (facturaId: number) => api.get<Reparto>(`/api/facturas/${facturaId}/centros-costo`).then((r) => r.data);
export const guardarRepartoFactura = (facturaId: number, lineas: LineaReparto[]) => api.put<Reparto>(`/api/facturas/${facturaId}/centros-costo`, lineas).then((r) => r.data);
