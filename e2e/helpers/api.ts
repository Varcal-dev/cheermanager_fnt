import type { Page, Route } from "@playwright/test";

/**
 * API simulada para las pruebas E2E. El navegador y la aplicación son reales; solo las respuestas de /api/... las da
 * este archivo. Es un CONTRATO escrito a mano: si el backend cambia la forma de una respuesta, estas pruebas no se
 * enteran (no son pruebas de contrato).
 */

export const SESION_KEY = "cheer_manager_sesion"; // igual que lib/api.ts
export const COOKIE_SESION = "cm_sesion"; // la cookie HttpOnly que pone el back

function base64url(valor: unknown): string {
  return Buffer.from(JSON.stringify(valor)).toString("base64url");
}

/** Un JWT de mentira: el front solo lee `exp` y algunos claims; la firma no se valida en el navegador. */
export function crearToken(minutosDeVida = 120, claims: Record<string, unknown> = {}): string {
  const exp = Math.floor(Date.now() / 1000) + minutosDeVida * 60;
  return `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ exp, sub: "ana@club.test", ...claims })}.firma`;
}

export interface UsuarioSimulado {
  id: number;
  username: string;
  email: string;
  rolNombre: string;
  rolId: number;
  requiereCambioPassword: boolean;
}

export interface FuncionesSimuladas {
  todas: boolean;
  funciones: string[];
  perdidas: { funcion: string; nombre: string; estado: "SOLO_LECTURA" | "BLOQUEADA"; soloLecturaHasta?: string }[];
  catalogo: {
    codigo: string;
    nombre: string;
    descripcion: string | null;
    planMinimo: string | null;
    planMinimoCodigo: string | null;
    soloEscritura: boolean;
  }[];
}

export interface OpcionesSesion {
  permisos?: string[];
  usuario?: Partial<UsuarioSimulado>;
  /** false = el club tiene documentos legales pendientes (solo importa a quien tiene `aceptar_terminos`). */
  legalAlDia?: boolean;
  clubNombre?: string;
  plan?: Partial<FuncionesSimuladas>;
}

export interface Peticion {
  metodo: string;
  ruta: string;
  parametros: Record<string, string>;
  cuerpo: unknown;
}

// Un cuerpo JSON fijo, o una funcion que lo calcula a partir de la peticion. (Se evita `unknown` en la union: absorberia
// a la funcion y el compilador dejaria de tipar sus parametros.)
type Generador = object | string | number | boolean | null | ((peticion: Peticion) => unknown);
interface Respuesta {
  estado: number;
  cuerpo: Generador;
}

export interface ApiSimulada {
  /** Todas las peticiones a /api/ que hizo la aplicación, en orden. */
  peticiones: Peticion[];
  /** Fija la respuesta de un endpoint. `ruta` sin parámetros de consulta (p. ej. "/api/pagos/pagina"). */
  responder(metodo: string, ruta: string, cuerpo: Generador, estado?: number): void;
  /** Peticiones a un endpoint concreto. */
  llamadas(metodo: string, ruta: string): Peticion[];
  /** Endpoints llamados que NO tenían respuesta preparada (devolvieron una vacía). */
  sinSimular(): string[];
}

// Endpoints que el backend atiende SIN sesion; en los demas, sin cabecera Authorization responde 401, como el real.
const PUBLICOS = [
  "/api/login", "/api/forgot-password", "/api/reset-password", "/api/refresh-token",
  "/api/preregistro", "/api/pre-registro", "/api/interesados", "/api/legal/documentos", "/api/unete",
];

const PLAN_COMPLETO: FuncionesSimuladas = { todas: true, funciones: [], perdidas: [], catalogo: [] };

/**
 * Intercepta /api/... y responde con lo preparado. Las llamadas de fondo que hace SIEMPRE la aplicación al cargar la
 * sesión ya tienen respuesta por defecto; lo demás devuelve una lista vacía (GET) u objeto vacío y se anota en
 * `sinSimular()`.
 */
export async function simularApi(page: Page, opciones: OpcionesSesion = {}): Promise<ApiSimulada> {
  const usuario: UsuarioSimulado = {
    id: 1, username: "ana", email: "ana@club.test", rolNombre: "Administrador", rolId: 1,
    requiereCambioPassword: false, ...opciones.usuario,
  };
  const peticiones: Peticion[] = [];
  const noSimuladas = new Set<string>();
  const respuestas = new Map<string, Respuesta>();
  const clave = (metodo: string, ruta: string) => `${metodo.toUpperCase()} ${ruta}`;
  const fijar = (metodo: string, ruta: string, cuerpo: Generador, estado = 200) =>
    respuestas.set(clave(metodo, ruta), { estado, cuerpo });

  // Por defecto: lo que la aplicación pide al cargar cualquier pantalla con sesión.
  fijar("GET", "/api/usuario/me", usuario);
  fijar("GET", "/api/usuario/permisos", opciones.permisos ?? []);
  fijar("GET", "/api/legal/estado", { alDia: opciones.legalAlDia ?? true });
  fijar("GET", "/api/suscripcion", { clubNombre: opciones.clubNombre ?? "Club de Prueba" });
  fijar("GET", "/api/suscripcion/funciones", { ...PLAN_COMPLETO, ...opciones.plan });

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route: Route) => {
      const solicitud = route.request();
      const url = new URL(solicitud.url());
      let cuerpo: unknown = null;
      try {
        cuerpo = solicitud.postDataJSON();
      } catch {
        cuerpo = solicitud.postData();
      }
      const peticion: Peticion = {
        metodo: solicitud.method(),
        ruta: url.pathname,
        parametros: Object.fromEntries(url.searchParams.entries()),
        cuerpo,
      };
      peticiones.push(peticion);

      // Sin la cookie de sesión el backend real responde 401: sin esto, "no haber iniciado sesion" parecería una sesion valida.
      const sinSesion = !(await solicitud.allHeaders())["cookie"]?.includes(`${COOKIE_SESION}=`);
      if (sinSesion && !PUBLICOS.some((p) => peticion.ruta.startsWith(p))) {
        await route.fulfill({
          status: 401, contentType: "application/json", body: JSON.stringify({ message: "No autenticado" }),
        });
        return;
      }

      const preparada = respuestas.get(clave(peticion.metodo, peticion.ruta));
      if (!preparada) {
        noSimuladas.add(clave(peticion.metodo, peticion.ruta));
      }
      const { estado, cuerpo: generador } = preparada ?? { estado: 200, cuerpo: peticion.metodo === "GET" ? [] : {} };
      const contenido = typeof generador === "function" ? (generador as (p: Peticion) => unknown)(peticion) : generador;
      // Como el back real: el login y la renovación ponen la cookie de sesión; el logout la borra.
      const headers: Record<string, string> = {};
      if (estado < 400 && ["/api/login", "/api/refresh-token"].includes(peticion.ruta)) {
        headers["set-cookie"] = `${COOKIE_SESION}=e2e; Path=/; HttpOnly`;
      } else if (peticion.ruta === "/api/logout") {
        headers["set-cookie"] = `${COOKIE_SESION}=; Path=/; Max-Age=0; HttpOnly`;
      }
      await route.fulfill({
        status: estado, contentType: "application/json", headers, body: JSON.stringify(contenido),
      });
    },
  );

  return {
    peticiones,
    responder: fijar,
    llamadas: (metodo, ruta) => peticiones.filter((p) => p.metodo === metodo.toUpperCase() && p.ruta === ruta),
    sinSimular: () => [...noSimuladas],
  };
}

/** Cookie de sesión simulada: el mock de la API la exige (sin ella responde 401, como el back real). */
const cookieSesion = (url: string) => ({ name: COOKIE_SESION, value: "e2e", url });

/**
 * Deja la sesión abierta (cookie de sesión + datos de sesión en localStorage) y la API simulada. Los datos se siembran
 * UNA vez por pestaña: si la aplicación los borra (sesión caducada), no reaparecen al recargar.
 */
export async function conSesion(page: Page, opciones: OpcionesSesion = {}): Promise<ApiSimulada> {
  await page.context().addCookies([cookieSesion("http://localhost:3100")]);
  await sembrarSesion(page, { exp: Date.now() + 120 * 60_000 });
  return simularApi(page, opciones);
}

/** Siembra los datos de sesión (vencimiento y, si aplica, soporte) en localStorage, una vez por pestaña. */
export async function sembrarSesion(page: Page, datos: { exp: number; soporte?: boolean; club?: string; por?: string }) {
  await page.addInitScript(
    ([clave, valor]) => {
      if (!window.sessionStorage.getItem("__e2e_sesion_sembrada")) {
        window.localStorage.setItem(clave, valor);
        window.sessionStorage.setItem("__e2e_sesion_sembrada", "1");
      }
    },
    [SESION_KEY, JSON.stringify(datos)],
  );
}

/** Lee los datos de sesión guardados (null = no hay sesión). */
export function tokenGuardado(page: Page): Promise<string | null> {
  return page.evaluate((clave) => window.localStorage.getItem(clave), SESION_KEY);
}
