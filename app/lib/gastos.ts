import { api } from "@/lib/api";

// Terceros, categorías de gasto y soportes (F1 1.3).

export type ClaseTercero = "PROVEEDOR" | "CONTRATISTA" | "EMPLEADO" | "OTRO";
export type TipoPersona = "NATURAL" | "JURIDICA";
export type TipoDocumento = "CC" | "CE" | "NIT" | "PASAPORTE" | "TI" | "OTRO";

export interface Tercero {
  id: number;
  clase: ClaseTercero;
  tipoPersona: TipoPersona;
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  dv: string | null;
  nombre: string;
  factura: boolean;
  email: string | null;
  telefono: string | null;
  notas: string | null;
  personaId: number | null;
  activo: boolean;
}

export interface SolicitudTercero {
  clase: ClaseTercero;
  tipoPersona: TipoPersona;
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  dv?: string;
  nombre: string;
  factura?: boolean;
  email?: string;
  telefono?: string;
  notas?: string;
  activo?: boolean;
}

export interface PaginaTerceros {
  contenido: Tercero[];
  pagina: number;
  tamano: number;
  totalElementos: number;
  totalPaginas: number;
}

export interface CategoriaGasto {
  id: number;
  nombre: string;
  padreId: number | null;
  codigoContable: string | null;
  activa: boolean;
}

export interface SolicitudCategoria {
  nombre: string;
  padreId?: number | null;
  codigoContable?: string;
  activa?: boolean;
}

export interface Soporte {
  id: number;
  entidadTipo: "TERCERO" | "MOVIMIENTO" | "OBLIGACION";
  entidadId: number;
  nombreOriginal: string;
  tipoMime: string;
  tamano: number;
  subidoEn: string;
  retirado: boolean;
  motivoRetiro: string | null;
}

export const CLASES_TERCERO: { valor: ClaseTercero; etiqueta: string }[] = [
  { valor: "PROVEEDOR", etiqueta: "Proveedor" },
  { valor: "CONTRATISTA", etiqueta: "Contratista" },
  { valor: "EMPLEADO", etiqueta: "Empleado" },
  { valor: "OTRO", etiqueta: "Otro" },
];

export const TIPOS_DOCUMENTO: TipoDocumento[] = ["CC", "CE", "NIT", "PASAPORTE", "TI", "OTRO"];

export const etiquetaClase = (c: string) => CLASES_TERCERO.find((x) => x.valor === c)?.etiqueta ?? c;

export const listarTerceros = (p: { q?: string; clase?: string; activo?: boolean; pagina: number; tamano: number }) =>
  api.get<PaginaTerceros>("/api/terceros", { params: p }).then((r) => r.data);
export const crearTercero = (b: SolicitudTercero) => api.post<Tercero>("/api/terceros", b).then((r) => r.data);
export const actualizarTercero = (id: number, b: SolicitudTercero) => api.put<Tercero>(`/api/terceros/${id}`, b).then((r) => r.data);

export const listarCategorias = () => api.get<CategoriaGasto[]>("/api/categorias-gasto").then((r) => r.data);
export const crearCategoria = (b: SolicitudCategoria) => api.post<CategoriaGasto>("/api/categorias-gasto", b).then((r) => r.data);
export const actualizarCategoria = (id: number, b: SolicitudCategoria) =>
  api.put<CategoriaGasto>(`/api/categorias-gasto/${id}`, b).then((r) => r.data);

export const listarSoportes = (tipo: string, entidadId: number) =>
  api.get<Soporte[]>("/api/soportes", { params: { tipo, entidadId } }).then((r) => r.data);
export const subirSoporte = (tipo: string, entidadId: number, archivo: File) => {
  const f = new FormData();
  f.append("tipo", tipo);
  f.append("entidadId", String(entidadId));
  f.append("archivo", archivo);
  return api.post<Soporte>("/api/soportes", f).then((r) => r.data);
};
export const retirarSoporte = (id: number, motivo: string) => api.post<Soporte>(`/api/soportes/${id}/retirar`, { motivo }).then((r) => r.data);

/** Baja el soporte con la sesión del usuario (nunca por un enlace público) y lo entrega como descarga. */
export async function descargarSoporte(s: Pick<Soporte, "id" | "nombreOriginal">) {
  const res = await api.get<Blob>(`/api/soportes/${s.id}/descargar`, { responseType: "blob" });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = s.nombreOriginal;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
