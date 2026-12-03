import { api } from "@/lib/api";

// Tesorería (F1 1.1): cuentas de dinero, a qué cuenta entra cada método de pago y libro de movimientos.

export type TipoCuenta = "EFECTIVO" | "BANCO" | "OTRO";

export interface Cuenta {
  id: number;
  nombre: string;
  tipo: TipoCuenta;
  saldoInicial: number;
  activa: boolean;
  saldo: number;
  fechaCorte: string | null;
}

export interface SolicitudCuenta {
  nombre: string;
  tipo: TipoCuenta;
  saldoInicial?: number;
  activa?: boolean;
  fechaCorte?: string | null;
}

export interface MapeoMetodo {
  metodoPagoId: number;
  metodo: string;
  cuentaId: number | null;
  cuentaNombre: string | null;
}

export interface Movimiento {
  id: number;
  cuentaId: number;
  cuentaNombre: string | null;
  tipo: "INGRESO" | "EGRESO";
  monto: number;
  fecha: string;
  concepto: string;
  origenTipo: string;
  origenId: number | null;
  anulado: boolean;
  clase: "COBRO" | "EGRESO" | "TRASLADO";
  referencia: string | null;
  motivoAnulacion: string | null;
  enlaceId: number | null;
  terceroId?: number | null;
  terceroNombre?: string | null;
  categoriaId?: number | null;
  categoriaNombre?: string | null;
}

export interface ResultadoMovimiento {
  movimientos: Movimiento[];
  aviso: string | null;
}

export interface PaginaMovimientos {
  contenido: Movimiento[];
  pagina: number;
  tamano: number;
  totalElementos: number;
  totalPaginas: number;
}

export const TIPOS_CUENTA: { valor: TipoCuenta; etiqueta: string }[] = [
  { valor: "EFECTIVO", etiqueta: "Efectivo" },
  { valor: "BANCO", etiqueta: "Banco" },
  { valor: "OTRO", etiqueta: "Otra" },
];

export const etiquetaOrigen = (o: string) =>
  o === "PAGO" ? "Pago de factura" : o === "VIAJE_ABONO" ? "Abono de viaje" : o === "EGRESO" ? "Egreso" : o === "TRASLADO" ? "Traslado" : o === "PAGO_TERCERO" ? "Pago a tercero" : o;

export const listarCuentas = () => api.get<Cuenta[]>("/api/tesoreria/cuentas").then((r) => r.data);
export const crearCuenta = (b: SolicitudCuenta) => api.post<Cuenta>("/api/tesoreria/cuentas", b).then((r) => r.data);
export const actualizarCuenta = (id: number, b: SolicitudCuenta) => api.put<Cuenta>(`/api/tesoreria/cuentas/${id}`, b).then((r) => r.data);
export const listarMapeos = () => api.get<MapeoMetodo[]>("/api/tesoreria/metodos").then((r) => r.data);
export const asignarMapeo = (metodoPagoId: number, cuentaId: number) =>
  api.put<MapeoMetodo>(`/api/tesoreria/metodos/${metodoPagoId}`, { cuentaId }).then((r) => r.data);
export const listarMovimientos = (p: { cuentaId?: number; desde?: string; hasta?: string; pagina: number; tamano: number }) =>
  api.get<PaginaMovimientos>("/api/tesoreria/movimientos", { params: p }).then((r) => r.data);
export const registrarEgreso = (b: { cuentaId: number; monto: number; fecha: string; concepto: string; referencia?: string; terceroId?: number; categoriaId?: number }) =>
  api.post<ResultadoMovimiento>("/api/tesoreria/egresos", b).then((r) => r.data);
export const registrarTraslado = (b: { cuentaOrigenId: number; cuentaDestinoId: number; monto: number; fecha: string; concepto: string }) =>
  api.post<ResultadoMovimiento>("/api/tesoreria/traslados", b).then((r) => r.data);
export const anularMovimiento = (id: number, motivo: string) =>
  api.post<ResultadoMovimiento>(`/api/tesoreria/movimientos/${id}/anular`, { motivo }).then((r) => r.data);
