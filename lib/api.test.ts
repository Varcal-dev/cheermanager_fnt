import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CODIGO_CAMBIO_CLAVE,
  SESION_KEY,
  api,
  datosSoporte,
  fetchWithAuth,
  getErrorMessage,
  haySesion,
  iniciarSesion,
  leerSesion,
  limpiarSesionLocal,
} from "@/lib/api";

/** Una sesión que vence dentro de `m` minutos (el token real está en una cookie HttpOnly que el front no ve). */
const sesionEn = (m: number, extra: Record<string, unknown> = {}) =>
  iniciarSesion({ exp: Date.now() + m * 60_000, ...extra });

describe("sesión (solo datos no secretos en el navegador)", () => {
  beforeEach(() => limpiarSesionLocal());

  it("guarda y borra la sesión; sin sesión no hay datos", () => {
    expect(haySesion()).toBe(false);
    sesionEn(30);
    expect(haySesion()).toBe(true);
    expect(leerSesion()?.exp).toBeGreaterThan(Date.now());
    limpiarSesionLocal();
    expect(haySesion()).toBe(false);
  });

  it("no guarda ningún token: solo vencimiento y datos de soporte", () => {
    sesionEn(30, { soporte: true, club: "Club Demo" });
    const guardado = JSON.parse(window.localStorage.getItem(SESION_KEY) as string);
    expect(Object.keys(guardado).sort()).toEqual(["club", "exp", "soporte"]);
  });

  it("un valor dañado cuenta como sin sesión", () => {
    window.localStorage.setItem(SESION_KEY, "no-es-json");
    expect(leerSesion()).toBeNull();
    window.localStorage.setItem(SESION_KEY, JSON.stringify({ sin: "exp" }));
    expect(leerSesion()).toBeNull();
  });

  it("datosSoporte solo existe en una sesión de soporte", () => {
    sesionEn(30);
    expect(datosSoporte()).toBeNull();
    sesionEn(30, { soporte: true, club: "Club Demo", por: "root@x.co" });
    expect(datosSoporte()).toEqual({ club: "Club Demo", por: "root@x.co" });
    limpiarSesionLocal();
    expect(datosSoporte()).toBeNull();
  });

  it("al cargar se borra el token que se guardaba antes en localStorage", async () => {
    window.localStorage.setItem("cheer_manager_token", "viejo");
    vi.resetModules();
    await import("@/lib/api");
    expect(window.localStorage.getItem("cheer_manager_token")).toBeNull();
  });
});

describe("getErrorMessage", () => {
  it("prefiere el texto plano del cuerpo y luego el { message } del JSON", () => {
    expect(getErrorMessage({ response: { data: "Texto plano" } })).toBe("Texto plano");
    expect(getErrorMessage({ response: { data: { message: "Dato inválido" } } })).toBe("Dato inválido");
  });

  it("traduce 403, 5xx y falta de conexión", () => {
    expect(getErrorMessage({ response: { status: 403, data: {} } })).toBe("No tienes permiso para realizar esta acción");
    expect(getErrorMessage({ response: { status: 503, data: {} } })).toBe("Error interno del servidor");
    expect(getErrorMessage({ message: "Network Error" })).toBe("No se pudo conectar con el servidor");
  });

  it("usa el texto de respaldo cuando no hay nada más", () => {
    expect(getErrorMessage({ response: { status: 400, data: {} } }, "Respaldo")).toBe("Respaldo");
    expect(getErrorMessage(undefined)).toBe("Ocurrió un error inesperado");
  });
});

describe("interceptores de la API", () => {
  let enviadas: InternalAxiosRequestConfig[];

  const respuestaOk = (config: InternalAxiosRequestConfig) => ({
    data: { ok: true }, status: 200, statusText: "OK", headers: {}, config,
  });

  beforeEach(() => {
    enviadas = [];
    limpiarSesionLocal();
    api.defaults.adapter = async (config) => {
      enviadas.push(config);
      return respuestaOk(config);
    };
  });

  it("las peticiones viajan con la cookie y SIN cabecera Authorization", async () => {
    sesionEn(50);
    await api.get("/api/algo");
    expect(enviadas[0].withCredentials).toBe(true);
    expect(enviadas[0].headers["Authorization"]).toBeUndefined();
  });

  it("con más de 30 min de vida NO pide una sesión nueva", async () => {
    const post = vi.spyOn(axios, "post");
    sesionEn(45);
    await api.get("/api/algo");
    expect(post).not.toHaveBeenCalled();
  });

  it("con menos de 30 min renueva UNA sola vez aunque haya peticiones en paralelo y guarda el nuevo vencimiento", async () => {
    const nuevoExp = Date.now() + 60 * 60_000;
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: { expiraEn: nuevoExp } });
    sesionEn(10);

    await Promise.all([api.get("/api/a"), api.get("/api/b")]);

    expect(post).toHaveBeenCalledTimes(1);
    expect(String(post.mock.calls[0][0])).toContain("/api/refresh-token");
    expect(post.mock.calls[0][2]).toMatchObject({ withCredentials: true });
    expect(leerSesion()?.exp).toBe(nuevoExp);
  });

  it("si la renovación falla sigue con la sesión actual y NO la cierra", async () => {
    vi.spyOn(axios, "post").mockRejectedValue(new Error("sin red"));
    sesionEn(10);
    const antes = leerSesion()?.exp;

    await api.get("/api/a");

    expect(leerSesion()?.exp).toBe(antes);
  });

  it("no renueva sesiones de soporte ni vencidas", async () => {
    const post = vi.spyOn(axios, "post");
    sesionEn(10, { soporte: true });
    await api.get("/api/a");
    sesionEn(-5);
    await api.get("/api/a");
    expect(post).not.toHaveBeenCalled();
  });

  it("no intenta renovar al llamar a los endpoints de autenticación", async () => {
    const post = vi.spyOn(axios, "post");
    sesionEn(10);
    await api.post("/api/login", {});
    await api.post("/api/logout", {});
    expect(post).not.toHaveBeenCalled();
  });

  describe("respuesta 401", () => {
    const fallar401 = () => {
      api.defaults.adapter = async (config) => {
        throw new AxiosError("no autorizado", "ERR_BAD_REQUEST", config, null, {
          status: 401, data: {}, statusText: "Unauthorized", headers: {}, config,
        });
      };
    };

    // jsdom no navega: avisa con "Not implemented: navigation" al asignar window.location.href. Eso es justo lo que
    // indica que la aplicación mandó al usuario a /login.
    const navegaciones = () => {
      // jsdom (con vitest 5) ya no avisa por consola: se sustituye window.location por un objeto que cuenta las
      // asignaciones a href.
      let n = 0;
      const real = window.location;
      const falsa = {};
      for (const k of ["pathname", "search", "origin"] as const) {
        Object.defineProperty(falsa, k, { get: () => real[k] });
      }
      Object.defineProperty(falsa, "href", { get: () => real.href, set: () => { n += 1; } });
      vi.stubGlobal("location", falsa);
      return () => n;
    };

    it("en un endpoint normal limpia la sesión y manda a /login", async () => {
      const contar = navegaciones();
      window.history.pushState({}, "", "/pagos");
      sesionEn(50);
      fallar401();
      await expect(api.get("/api/deportistas")).rejects.toBeTruthy();
      expect(haySesion()).toBe(false);
      expect(contar()).toBe(1);
    });

    it("si ya está en /login no vuelve a redirigir (evita bucles)", async () => {
      const contar = navegaciones();
      window.history.pushState({}, "", "/login");
      sesionEn(50);
      fallar401();
      await expect(api.get("/api/deportistas")).rejects.toBeTruthy();
      expect(haySesion()).toBe(false);
      expect(contar()).toBe(0);
    });

    it("en login / change-password / forgot / reset NO cierra la sesión (son 401 normales)", async () => {
      for (const url of ["/api/login", "/api/change-password", "/api/forgot-password", "/api/reset-password"]) {
        sesionEn(50);
        fallar401();
        await expect(api.post(url, {})).rejects.toBeTruthy();
        expect(haySesion()).toBe(true);
      }
    });
  });

  describe("403 por clave pendiente de cambio", () => {
    const fallar403 = (data: unknown) => {
      api.defaults.adapter = async (config) => {
        throw new AxiosError("prohibido", "ERR_BAD_REQUEST", config, null, {
          status: 403, data, statusText: "Forbidden", headers: {}, config,
        });
      };
    };
    const navegaciones = () => {
      // jsdom (con vitest 5) ya no avisa por consola: se sustituye window.location por un objeto que cuenta las
      // asignaciones a href.
      let n = 0;
      const real = window.location;
      const falsa = {};
      for (const k of ["pathname", "search", "origin"] as const) {
        Object.defineProperty(falsa, k, { get: () => real[k] });
      }
      Object.defineProperty(falsa, "href", { get: () => real.href, set: () => { n += 1; } });
      vi.stubGlobal("location", falsa);
      return () => n;
    };

    async function pedir(pantalla: string, data: unknown) {
      const contar = navegaciones();
      window.history.pushState({}, "", pantalla);
      sesionEn(50);
      fallar403(data);
      await expect(api.get("/api/deportistas")).rejects.toBeTruthy();
      return contar();
    }

    it("manda a /cambiar-password sin cerrar la sesión", async () => {
      expect(await pedir("/pagos", { code: CODIGO_CAMBIO_CLAVE })).toBe(1);
      expect(haySesion()).toBe(true);
    });

    it("un 403 de permisos o de plan no redirige", async () => {
      expect(await pedir("/pagos", { code: "FUNCION_NO_INCLUIDA" })).toBe(0);
    });

    it("no interrumpe en la propia pantalla de cambio ni en las que no piden sesión", async () => {
      for (const pantalla of ["/cambiar-password", "/login", "/unete"]) {
        expect(await pedir(pantalla, { code: CODIGO_CAMBIO_CLAVE })).toBe(0);
      }
    });
  });
});

describe("fetchWithAuth", () => {
  it("manda la cookie (credentials: include) y nunca una cabecera Authorization", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    await fetchWithAuth("/api/reportes/x");
    const init = f.mock.calls[0][1] as RequestInit;
    expect(init.credentials).toBe("include");
    expect(new Headers(init.headers).has("Authorization")).toBe(false);
    f.mockRestore();
  });
});
