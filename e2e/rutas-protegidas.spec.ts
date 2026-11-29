import { expect, test } from "@playwright/test";
import { TOKEN_KEY, conSesion, crearToken, simularApi, tokenGuardado } from "./helpers/api";

test.describe("Rutas protegidas", () => {
  test("sin sesión, una pantalla privada manda a /login", async ({ page }) => {
    await simularApi(page);
    await page.goto("/pagos");
    await expect(page).toHaveURL(/\/login/);
  });

  test("con sesión y el permiso, la pantalla se muestra", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_pago"] });
    await page.goto("/pagos");
    await expect(page.getByRole("heading", { name: "Pagos", exact: true })).toBeVisible();
  });

  test("con sesión pero SIN el permiso, muestra 'No tienes acceso' y la pantalla desaparece", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_factura"] });
    await page.goto("/pagos");

    await expect(page.getByRole("heading", { name: "No tienes acceso a Pagos" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pagos", exact: true })).toHaveCount(0);
    await expect(page.getByPlaceholder(/Buscar por número de factura/)).toHaveCount(0);
  });

  test("una respuesta 401 a mitad de sesión cierra la sesión y manda a /login", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_pago"] });
    api.responder("GET", "/api/pagos/pagina", { message: "Sesión expirada" }, 401);

    await page.goto("/pagos");

    await expect(page).toHaveURL(/\/login/);
    expect(await tokenGuardado(page)).toBeNull();
  });

  test("si el servidor rechaza al usuario al cargar la sesión, se limpia el token", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_pago"] });
    api.responder("GET", "/api/usuario/me", { message: "No autorizado" }, 401);

    await page.goto("/pagos");

    await expect(page).toHaveURL(/\/login/);
    expect(await tokenGuardado(page)).toBeNull();
  });

  test("con documentos legales pendientes, quien puede aceptarlos va a /terminos", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_dash_inicio", "aceptar_terminos"], legalAlDia: false });
    await page.goto("/");
    await expect(page).toHaveURL(/\/terminos/);
  });

  test("los documentos legales pendientes NO desvían a quien no puede aceptarlos", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_pago"], legalAlDia: false });
    await page.goto("/pagos");
    await expect(page.getByRole("heading", { name: "Pagos", exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/pagos/);
  });

  test("con la clave pendiente, el inicio manda a /cambiar-password", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_dash_inicio"], usuario: { requiereCambioPassword: true } });
    await page.goto("/");
    await expect(page).toHaveURL(/\/cambiar-password/);
  });

  // Las pantallas sin <ProtectedRoute> (pagos, facturas, horarios...) dependen de la guarda central (RouteGuard).
  test("con la clave pendiente, TAMBIÉN las pantallas sin <ProtectedRoute> mandan a /cambiar-password", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_pago"], usuario: { requiereCambioPassword: true } });
    await page.goto("/pagos");

    // La pantalla puede alcanzar a pedir datos mientras carga la sesión: ahí quien niega es el servidor (403).
    await expect(page).toHaveURL(/\/cambiar-password/);
    await expect(page.getByRole("heading", { name: "Pagos", exact: true })).toHaveCount(0);
  });

  test("si el servidor exige el cambio a mitad de sesión, va a /cambiar-password sin cerrarla", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_pago"] });
    // El administrador restableció la clave: desde ahora el usuario figura como pendiente y la API responde 403.
    api.responder("GET", "/api/pagos/pagina", () => {
      api.responder("GET", "/api/usuario/me", {
        id: 1, username: "ana", email: "ana@club.test", rolNombre: "Administrador", rolId: 1, requiereCambioPassword: true,
      });
      return { success: false, code: "CAMBIO_PASSWORD_REQUERIDO", message: "Debes cambiar tu contraseña antes de continuar." };
    }, 403);

    await page.goto("/pagos");

    await expect(page).toHaveURL(/\/cambiar-password/);
    expect(await tokenGuardado(page)).not.toBeNull();
  });

  test("tras cambiar la clave entra al inicio y no vuelve a la pantalla de cambio", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_dash_inicio"], usuario: { requiereCambioPassword: true } });
    api.responder("POST", "/api/change-password", () => {
      api.responder("GET", "/api/usuario/me", {
        id: 1, username: "ana", email: "ana@club.test", rolNombre: "Administrador", rolId: 1, requiereCambioPassword: false,
      });
      return { success: true };
    });
    await page.goto("/cambiar-password");

    await page.locator("#currentPassword").fill("Temporal12345");
    await page.locator("#newPassword").fill("MiClaveNueva99");
    await page.locator("#confirmPassword").fill("MiClaveNueva99");
    await page.getByRole("button", { name: "Actualizar contraseña" }).click();

    await expect(page).toHaveURL("/");
    await expect(page.getByTitle("Cerrar sesión").first()).toBeVisible();
    await expect(page).toHaveURL("/");
  });

  test("no deja 'cambiarla' por la misma clave", async ({ page }) => {
    const api = await conSesion(page, { usuario: { requiereCambioPassword: true } });
    await page.goto("/cambiar-password");

    for (const id of ["#currentPassword", "#newPassword", "#confirmPassword"]) {
      await page.locator(id).fill("Temporal12345");
    }
    await page.getByRole("button", { name: "Actualizar contraseña" }).click();

    await expect(page.getByText("La nueva contraseña debe ser distinta de la actual")).toBeVisible();
    expect(api.llamadas("POST", "/api/change-password")).toHaveLength(0);
  });

  test("desde /cambiar-password se puede cerrar sesión", async ({ page }) => {
    const api = await conSesion(page, { usuario: { requiereCambioPassword: true } });
    await page.goto("/cambiar-password");

    await page.getByRole("button", { name: "Cerrar sesión" }).click();

    await expect(page).toHaveURL(/\/login/);
    expect(await tokenGuardado(page)).toBeNull();
    expect(api.llamadas("POST", "/api/logout")).toHaveLength(1);
  });

  test("cerrar sesión también funciona si el servidor ya no reconoce el token", async ({ page }) => {
    const api = await conSesion(page, { usuario: { requiereCambioPassword: true } });
    api.responder("POST", "/api/logout", { success: false, message: "Token invalido o expirado" }, 400);
    await page.goto("/cambiar-password");

    await page.getByRole("button", { name: "Cerrar sesión" }).click();

    await expect(page).toHaveURL(/\/login/);
    expect(await tokenGuardado(page)).toBeNull();
  });

  test("la sesión de soporte no obliga a cambiar la clave del administrador del club", async ({ page }) => {
    await simularApi(page, { permisos: ["ver_pago"], usuario: { requiereCambioPassword: true } });
    const token = crearToken(60, { soporte: true, soporteClub: "Club de Prueba", soportePor: "root@cheer.test" });
    await page.addInitScript(([clave, valor]) => window.localStorage.setItem(clave, valor), [TOKEN_KEY, token]);

    await page.goto("/pagos");

    await expect(page.getByRole("heading", { name: "Pagos", exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/pagos/);
  });
});
