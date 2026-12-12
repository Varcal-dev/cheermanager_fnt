import { api } from "@/lib/api";

// Administración de planes comerciales (V71): precios, paquetes, funciones por plan, excepciones por club e
// historial de tarifas. Solo el superadmin de la plataforma (permiso gestionar_clubes).

export type TipoAlcance = "TODOS" | "NUEVOS" | "PERSONALIZADO";

/** A quién llega un cambio de precio. */
export interface Alcance {
  tipo: TipoAlcance;
  clubIds?: number[];
}

export interface PaqueteAdmin {
  id: number;
  nombre: string;
  deportistasExtra: number;
  precioMensual: number;
  activo: boolean;
  clubesConElPaquete: number;
}

export interface PlanAdmin {
  id: number;
  codigo: string;
  nombre: string;
  maxDeportistas: number | null;
  precioMensual: number | null;
  maxPaquetes: number;
  diasSoloLectura: number;
  activo: boolean;
  orden: number;
  clubes: number;
  paquetes: PaqueteAdmin[];
}

export interface PlanInput {
  codigo?: string;
  nombre?: string;
  maxDeportistas?: number;
  sinLimite?: boolean;
  precioMensual?: number;
  maxPaquetes?: number;
  diasSoloLectura?: number;
  activo?: boolean;
  orden?: number;
  copiarFuncionesDePlanId?: number;
  alcance?: Alcance;
}

export interface PaqueteInput {
  nombre?: string;
  deportistasExtra?: number;
  precioMensual?: number;
  activo?: boolean;
  alcance?: Alcance;
}

export interface PlanColumna {
  id: number;
  codigo: string;
  nombre: string;
  clubes: number;
}

export interface FilaFuncion {
  codigo: string;
  nombre: string;
  descripcion: string | null;
  disponible: boolean;
  planesQueLaTraen: number[];
}

export interface MatrizFunciones {
  planes: PlanColumna[];
  funciones: FilaFuncion[];
}

export interface FilaExcepcion {
  codigo: string;
  nombre: string;
  delPlan: boolean;
  excepcion: boolean | null; // true = se la agregamos, false = se la quitamos, null = lo del plan
  motivo: string | null;
  efectiva: boolean;
}

export interface EntradaHistorial {
  id: number;
  fecha: string;
  usuario: string | null;
  tipo: "PLAN" | "PAQUETE" | "CLUB" | "FUNCION";
  referenciaId: number | null;
  referencia: string | null;
  campo: string;
  valorAnterior: string | null;
  valorNuevo: string | null;
  alcance: TipoAlcance | null;
  nota: string | null;
}

export const planesSaasApi = {
  planes: async () => (await api.get<PlanAdmin[]>("/api/planes-saas")).data ?? [],
  crear: async (body: PlanInput) => (await api.post<PlanAdmin[]>("/api/planes-saas", body)).data ?? [],
  actualizar: async (id: number, body: PlanInput) =>
    (await api.put<PlanAdmin[]>(`/api/planes-saas/${id}`, body)).data ?? [],
  crearPaquete: async (planId: number, body: PaqueteInput) =>
    (await api.post<PlanAdmin[]>(`/api/planes-saas/${planId}/paquetes`, body)).data ?? [],
  actualizarPaquete: async (paqueteId: number, body: PaqueteInput) =>
    (await api.put<PlanAdmin[]>(`/api/planes-saas/paquetes/${paqueteId}`, body)).data ?? [],
  matriz: async () => (await api.get<MatrizFunciones>("/api/planes-saas/funciones")).data,
  fijarFuncion: async (planId: number, codigo: string, habilitada: boolean) =>
    (await api.put<{ clubesAfectados: number; matriz: MatrizFunciones }>(
      `/api/planes-saas/${planId}/funciones/${codigo}`,
      { habilitada },
    )).data,
  excepciones: async (clubId: number) =>
    (await api.get<FilaExcepcion[]>(`/api/planes-saas/clubes/${clubId}/excepciones`)).data ?? [],
  fijarExcepcion: async (clubId: number, codigo: string, habilitada: boolean | null, motivo: string) =>
    (await api.put<FilaExcepcion[]>(`/api/planes-saas/clubes/${clubId}/excepciones/${codigo}`, { habilitada, motivo }))
      .data ?? [],
  historial: async (limite = 100) =>
    (await api.get<EntradaHistorial[]>(`/api/planes-saas/historial?limite=${limite}`)).data ?? [],
};

/** "120.000" / "120000" / "120000,50" -> 120000.5. null si no es un valor válido (positivo, máx. 2 decimales). */
export function parsePrecio(texto: string): number | null {
  const t = texto.trim().replace(/\./g, "").replace(",", ".");
  if (t === "" || !/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
}

/** Mensaje de error si el alcance elegido no es válido; null si lo es. */
export function errorDeAlcance(a: Alcance): string | null {
  if (a.tipo === "PERSONALIZADO" && (!a.clubIds || a.clubIds.length === 0)) {
    return "Elige al menos un club que reciba el precio nuevo";
  }
  return null;
}

export const ETIQUETA_ALCANCE: Record<TipoAlcance, string> = {
  TODOS: "Todos los clubes del plan",
  NUEVOS: "Solo clubes nuevos",
  PERSONALIZADO: "Clubes elegidos",
};

export const ETIQUETA_CAMPO: Record<string, string> = {
  precio_mensual: "Precio mensual",
  precio_pactado: "Precio pactado",
  precio_acordado: "Precio acordado",
  max_deportistas: "Máx. deportistas",
  max_paquetes: "Máx. paquetes",
  activo: "Activo",
  creado: "Creado",
};
