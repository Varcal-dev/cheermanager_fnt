import { expect, test } from "@playwright/test";
import { conSesion, simularApi, tokenGuardado } from "./helpers/api";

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

  test("con la clave por defecto, el inicio manda a /cambiar-password", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_dash_inicio"], usuario: { requiereCambioPassword: true } });
    await page.goto("/");
    await expect(page).toHaveURL(/\/cambiar-password/);
  });

  // HALLAZGO (TST-01 / 7b): 12 pantallas privadas NO usan <ProtectedRoute> (pagos, facturas, horarios, niveles,
  // descuentos...), que es lo que redirige a /cambiar-password. El backend solo informa de `requiereCambioPassword`
  // (no lo hace cumplir), asi que quien entra con la clave temporal ("0000") puede esquivar el cambio escribiendo la
  // URL. Esta prueba describe lo CORRECTO y esta marcada test.fail(): hoy falla a proposito; cuando se arregle,
  // Playwright avisara de que "pasa inesperadamente" y habra que quitar la marca.
  test("con la clave por defecto, TAMBIÉN las pantallas sin <ProtectedRoute> mandan a /cambiar-password", async ({ page }) => {
    test.fail();
    await conSesion(page, { permisos: ["ver_pago"], usuario: { requiereCambioPassword: true } });
    await page.goto("/pagos");
    await expect(page).toHaveURL(/\/cambiar-password/, { timeout: 4_000 });
  });
});
