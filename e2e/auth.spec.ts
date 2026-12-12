import { expect, test } from "@playwright/test";
import { simularApi, tokenGuardado } from "./helpers/api";

test.describe("Inicio de sesión", () => {
  test("credenciales correctas: guarda la sesión y entra al inicio", async ({ page }) => {
    const api = await simularApi(page, { permisos: ["ver_dash_inicio"] });
    api.responder("POST", "/api/login", { success: true, expiraEn: Date.now() + 3_600_000, requiereCambioPassword: false });

    await page.goto("/login");
    await page.locator("#email").fill("ana@club.test");
    await page.locator("#password").fill("secreto123");
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL("/");
    expect(await tokenGuardado(page)).not.toBeNull();
    const [login] = api.llamadas("POST", "/api/login");
    expect(login.cuerpo).toEqual({ email: "ana@club.test", password: "secreto123" });
    // Con sesión, la aplicación pide quién es y qué puede hacer.
    expect(api.llamadas("GET", "/api/usuario/me").length).toBeGreaterThan(0);
    expect(api.llamadas("GET", "/api/usuario/permisos").length).toBeGreaterThan(0);
    await expect(page.getByTitle("Cerrar sesión").first()).toBeVisible();
  });

  test("credenciales erróneas: muestra el mensaje del servidor, no guarda sesión y se queda en /login", async ({ page }) => {
    const api = await simularApi(page);
    api.responder("POST", "/api/login", { success: false, message: "Correo o contraseña incorrectos" }, 401);

    await page.goto("/login");
    await page.locator("#email").fill("ana@club.test");
    await page.locator("#password").fill("mala");
    await page.locator('button[type="submit"]').click();

    await expect(page.getByText("Correo o contraseña incorrectos")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    expect(await tokenGuardado(page)).toBeNull();
  });

  test("demasiados intentos (429): muestra el aviso del servidor", async ({ page }) => {
    const api = await simularApi(page);
    api.responder(
      "POST",
      "/api/login",
      { success: false, message: "Demasiados intentos. Espera unos minutos antes de volver a intentar." },
      429,
    );

    await page.goto("/login");
    await page.locator("#email").fill("ana@club.test");
    await page.locator("#password").fill("x");
    await page.locator('button[type="submit"]').click();

    await expect(page.getByText(/Demasiados intentos/)).toBeVisible();
    expect(await tokenGuardado(page)).toBeNull();
  });

  test("con la clave por defecto obliga a cambiarla antes de entrar", async ({ page }) => {
    const api = await simularApi(page, { usuario: { requiereCambioPassword: true } });
    api.responder("POST", "/api/login", { success: true, expiraEn: Date.now() + 3_600_000, requiereCambioPassword: true });

    await page.goto("/login");
    await page.locator("#email").fill("deportista@club.test");
    await page.locator("#password").fill("0000");
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/cambiar-password/);
  });
});
