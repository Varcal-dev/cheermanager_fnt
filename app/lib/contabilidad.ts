import { api } from "@/lib/api";

// Cierre mensual con el contador (F1 1.7a): flujo de caja, estado del mes, entrega y reapertura.

export interface CuentaFlujo {
  cuentaId: number; nombre: string; tipo: string; saldoInicial: number; cobros: number; egresos: number;
  trasladosEntrada: number; trasladosSalida: number; saldoFinal: number;
}
export interface Flujo {
  periodo: string; aviso: string; cuentas: CuentaFlujo[];
  cobrosPorOrigen: { origen: string; total: number }[];
  egresosPorCategoria: { categoriaId: number | null; nombre: string; codigoContable: string | null; total: number }[];
  saldoInicial: number; totalCobros: number; totalEgresos: number; flujoNeto: number; saldoFinal: number; descuadreTraslados: number;
}
export interface PeriodoContable {
  periodo: string; estado: "ABIERTO" | "ENTREGADO"; version: number; entregadoEn: string | null; entregadoPor: number | null;
  reabiertoEn: string | null; reabiertoPor: number | null;
}
export interface EventoPeriodo { tipo: "ENTREGA" | "REAPERTURA"; version: number | null; motivo: string | null; usuarioId: number | null; creadoEn: string }
export interface VistaPeriodo {
  periodo: PeriodoContable;
  pendientes: { gastosPorAprobar: number; gastosSinSoporte: number; sinConciliar: number };
  historial: EventoPeriodo[];
  puedeEntregar: boolean;
}

export const obtenerFlujo = (periodo: string) =>
  api.get<Flujo>("/api/contabilidad/flujo-caja", { params: { periodo } }).then((r) => r.data);
export const obtenerPeriodo = (periodo: string) =>
  api.get<VistaPeriodo>(`/api/contabilidad/periodos/${periodo}`).then((r) => r.data);
export const entregarPeriodo = (periodo: string) =>
  api.post<VistaPeriodo>(`/api/contabilidad/periodos/${periodo}/entregar`).then((r) => r.data);
export const reabrirPeriodo = (periodo: string, motivo: string) =>
  api.post<VistaPeriodo>(`/api/contabilidad/periodos/${periodo}/reabrir`, { motivo }).then((r) => r.data);
export const guardarCodigoContable = (id: number, codigoContable: string) =>
  api.patch(`/api/categorias-gasto/${id}/codigo-contable`, { codigoContable }).then((r) => r.data);

/** Descarga el ZIP del mes entregado (CSV + soportes). El nombre lo manda el servidor e incluye la versión. */
export async function descargarPaquete(periodo: string, version: number): Promise<void> {
  const { data } = await api.get(`/api/contabilidad/periodos/${periodo}/paquete`, { responseType: "blob" });
  const url = URL.createObjectURL(new Blob([data], { type: "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `paquete-contable-${periodo}-v${version}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Con responseType blob el mensaje de error llega como Blob: lo lee para mostrarlo. */
export async function mensajeDeBlob(e: unknown, defecto: string): Promise<string> {
  const data = (e as { response?: { data?: unknown } })?.response?.data;
  if (data instanceof Blob) {
    try {
      const j = JSON.parse(await data.text());
      return j.message || j.error || defecto;
    } catch {
      return defecto;
    }
  }
  return defecto;
}
