"use client";

import axios, { type InternalAxiosRequestConfig } from "axios";

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081";
// La sesión vive en una cookie HttpOnly que pone el back (cm_sesion): el JavaScript de la página NO puede leer el token,
// así que un XSS ya no se lo lleva. Aquí solo se guardan datos NO secretos para la interfaz: cuándo vence la sesión y,
// en modo soporte, a qué club se entró.
export const SESION_KEY = "cheer_manager_sesion";
/** Clave donde antes se guardaba el token. Se borra al cargar para no dejar un token viejo en el navegador. */
const TOKEN_LEGADO_KEY = "cheer_manager_token";

export interface DatosSesion {
  /** Vencimiento (ms desde 1970) del token vigente. */
  exp: number;
  soporte?: boolean;
  club?: string;
  por?: string;
}

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // envía la cookie de sesión a la API
});

try {
  if (typeof window !== "undefined") window.localStorage.removeItem(TOKEN_LEGADO_KEY);
} catch {
  /* sin localStorage */
}

export function leerSesion(): DatosSesion | null {
  if (typeof window === "undefined") return null;
  try {
    const bruto = window.localStorage.getItem(SESION_KEY);
    if (!bruto) return null;
    const d = JSON.parse(bruto);
    return d && typeof d.exp === "number" ? (d as DatosSesion) : null;
  } catch {
    return null;
  }
}

function guardarSesion(datos: DatosSesion | null) {
  if (typeof window === "undefined") return;
  try {
    if (datos) window.localStorage.setItem(SESION_KEY, JSON.stringify(datos));
    else window.localStorage.removeItem(SESION_KEY);
  } catch {
    /* sin localStorage */
  }
}

/** Hay una sesión iniciada en este navegador (la validez real la decide el back con la cookie). */
export const haySesion = () => leerSesion() !== null;

/** Registra la sesión recién creada (login o entrada a soporte). El token ya quedó en la cookie. */
export const iniciarSesion = (datos: DatosSesion) => guardarSesion(datos);

/** Olvida la sesión en este navegador (el back borra la cookie en /api/logout; un 401 la deja inservible). */
export const limpiarSesionLocal = () => guardarSesion(null);

// --- Renovación silenciosa de la sesión ---------------------------------------------------------------------
// El token dura 60 min. Mientras el usuario sigue trabajando, cuando le quedan menos de 30 min se pide uno nuevo con
// POST /api/refresh-token (el back revalida al usuario, recalcula sus permisos y revoca el token anterior). Si
// falla (red, token ya revocado por otra pestaña) se sigue con el token actual: nunca se cierra la sesión por esto.
const RENOVAR_CUANDO_QUEDA_MENOS_DE_MS = 30 * 60 * 1000;
const RUTAS_SIN_RENOVAR = ["/api/login", "/api/logout", "/api/refresh-token", "/api/forgot-password", "/api/reset-password"];
let renovacionEnCurso: Promise<void> | null = null;

/** Si la sesión actual es de soporte (superadmin dentro de un club) devuelve el club y quién entró; si no, null. */
export function datosSoporte(): { club: string; por: string } | null {
  const d = leerSesion();
  return d?.soporte === true ? { club: String(d.club ?? ""), por: String(d.por ?? "") } : null;
}

async function renovarSesionSiHaceFalta(): Promise<void> {
  const sesion = leerSesion();
  if (!sesion) return;
  // La sesión de soporte dura 1 h y el back no la renueva.
  if (sesion.soporte === true) return;
  const exp = sesion.exp;
  const queda = exp - Date.now();
  if (queda <= 0 || queda > RENOVAR_CUANDO_QUEDA_MENOS_DE_MS) return;
  if (!renovacionEnCurso) {
    renovacionEnCurso = axios
      .post(`${API_URL}/api/refresh-token`, null, { withCredentials: true, timeout: 10000 })
      .then((resp) => {
        const nuevo = resp.data?.expiraEn;
        // Otra pestaña pudo renovar antes: solo se guarda si la sesión guardada sigue siendo la que se renovó.
        if (typeof nuevo === "number" && leerSesion()?.exp === exp) {
          iniciarSesion({ ...sesion, exp: nuevo });
        }
      })
      .catch(() => {
        // se sigue con el token actual
      })
      .finally(() => {
        renovacionEnCurso = null;
      });
  }
  await renovacionEnCurso;
}

api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const url = typeof config.url === "string" ? config.url : "";
  if (typeof window !== "undefined" && !RUTAS_SIN_RENOVAR.some((r) => url.includes(r))) {
    await renovarSesionSiHaceFalta();
  }
  return config;
});

// 401 = token inválido/expirado/revocado -> limpiamos sesión y mandamos a login. Pero los endpoints de
// autenticación también devuelven 401 por motivos "normales" (clave incorrecta en login, "contraseña
// actual incorrecta" en change-password): ahí NO se debe cerrar la sesión.
//
// Ojo con los errores del back: unos controllers devuelven JSON { message } y otros TEXTO PLANO en el body.
// No se normaliza aquí (varias pantallas ya leen `data` como string); usa getErrorMessage() abajo.
const AUTH_URLS_SIN_LOGOUT = [
  "/api/login",
  "/api/change-password",
  "/api/forgot-password",
  "/api/reset-password",
];

/** `code` del 403 que devuelve el back mientras el usuario no cambie su clave (temporal o asignada). */
export const CODIGO_CAMBIO_CLAVE = "CAMBIO_PASSWORD_REQUERIDO";
// Pantallas que se usan sin sesión (o la propia de cambio): ahí no se interrumpe al usuario.
const PANTALLAS_SIN_REDIRIGIR_A_CAMBIO = ["/cambiar-password", "/login", "/recuperar-password", "/reset-password", "/unete"];

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Pasa si un administrador restablece la clave con la sesión abierta: la app aún no lo sabe. Se recarga en la
    // pantalla de cambio, que vuelve a leer el usuario.
    if (
      typeof window !== "undefined" &&
      error?.response?.status === 403 &&
      error.response.data?.code === CODIGO_CAMBIO_CLAVE &&
      !PANTALLAS_SIN_REDIRIGIR_A_CAMBIO.some((p) => window.location.pathname.startsWith(p))
    ) {
      window.location.href = "/cambiar-password";
    }
    if (typeof window !== "undefined" && error?.response?.status === 401) {
      const url: string = typeof error.config?.url === "string" ? error.config.url : "";
      const esEndpointAuth = AUTH_URLS_SIN_LOGOUT.some((u) => url.includes(u));

      if (!esEndpointAuth) {
        limpiarSesionLocal();
        if (!window.location.pathname.startsWith("/login")) {
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(error);
  }
);

/** Mensaje legible a partir de un error de axios: sirve tanto para body JSON { message } como para texto plano. */
export const getErrorMessage = (error: any, fallback = "Ocurrió un error inesperado") => {
  const data = error?.response?.data;
  if (typeof data === "string" && data.trim() !== "") return data;
  if (data?.message) return String(data.message);
  if (error?.response?.status === 403) return "No tienes permiso para realizar esta acción";
  if (error?.response && error.response.status >= 500) return "Error interno del servidor";
  if (!error?.response && error?.message) return "No se pudo conectar con el servidor";
  return fallback;
};

export async function fetchWithAuth(input: RequestInfo, init: RequestInit = {}) {
  const url = typeof input === "string" && !input.startsWith("http")
    ? `${API_URL}${input.startsWith("/") ? "" : "/"}${input}`
    : input;

  const headers = new Headers(init.headers ?? {});

  if (!headers.has("Content-Type") && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(url, { ...init, headers, credentials: "include" });
}