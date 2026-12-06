import { api } from "@/lib/api";

// Margen de la tienda por producto y valor del inventario (F2 2.5). Informe de gestión, no contable.

export interface LineaProducto {
  productoId: number; nombre: string; unidades: number; ingreso: number; unidadesSinCosto: number; ingresoSinCosto: number;
  ingresoConCosto: number; costo: number; margen: number; margenPct: number | null;
}
export interface ValorInventario { unidades: number; valor: number; unidadesSinCosto: number; variantesSinCosto: number }
export interface InformeMargenTienda {
  desde: string; hasta: string; aviso: string; productos: LineaProducto[]; totalIngreso: number; totalIngresoConCosto: number;
  totalIngresoSinCosto: number; totalCosto: number; margenTotal: number; margenTotalPct: number | null; unidadesSinCosto: number;
  inventario: ValorInventario;
}

export const obtenerMargenTienda = (desde: string, hasta: string) =>
  api.get<InformeMargenTienda>("/api/inventario/margen", { params: { desde, hasta } }).then((r) => r.data);

export const ajustarCostoVariante = (id: number, costoPromedio: number | null) =>
  api.put(`/api/producto-variantes/${id}/costo`, { costoPromedio }).then((r) => r.data);
