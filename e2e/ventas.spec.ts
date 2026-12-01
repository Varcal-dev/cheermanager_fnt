import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const producto = {
  id: 1, nombre: "Lazo", variantes: [{ id: 5, talla: "", color: "Rojo", skuVariante: "LAZO-R", precioVenta: 5000, stockActual: 20, activo: true }],
};

async function abrirVentaExterna(page: Parameters<typeof conSesion>[0]) {
  const api = await conSesion(page, { permisos: ["ver_venta", "registrar_venta"] });
  api.responder("GET", "/api/ventas", []);
  api.responder("GET", "/api/deportistas/opciones", []);
  api.responder("GET", "/api/productos/activos", [producto]);
  await page.goto("/ventas");
  await page.getByRole("button", { name: /Nueva Venta/ }).click();
  await page.getByRole("tab", { name: /Comprador externo/ }).click();
  return api;
}

test.describe("Pantalla de Ventas: comprador externo", () => {
  test("pide nombres, apellidos y documento, y los envía con la venta", async ({ page }) => {
    const api = await abrirVentaExterna(page);
    api.responder("POST", "/api/ventas/comprador", { encontrado: false, nombres: null, apellidos: null, delClub: false });
    api.responder("POST", "/api/ventas", { id: 1 }, 201);

    await page.getByLabel("Número de documento").fill("1117500");
    await page.getByLabel("Nombres").fill("Visi");
    await page.getByLabel("Apellidos").fill("Tante");
    await page.getByLabel(/Contacto/).fill("3001112233");
    await page.getByRole("combobox").filter({ hasText: "Buscar producto" }).click();
    await page.getByRole("option", { name: /Lazo/ }).click();
    await page.getByRole("button", { name: "Agregar" }).click();
    await page.getByRole("button", { name: /Guardar|Registrar/ }).last().click();

    await expect.poll(() => api.llamadas("POST", "/api/ventas").length).toBe(1);
    expect(api.llamadas("POST", "/api/ventas")[0].cuerpo).toMatchObject({
      personaId: null,
      compradorExterno: { nombres: "Visi", apellidos: "Tante", tipoDocumento: "CC", numeroDocumento: "1117500", contacto: "3001112233" },
    });
  });

  test("sin documento no guarda y avisa", async ({ page }) => {
    const api = await abrirVentaExterna(page);
    await page.getByLabel("Nombres").fill("Visi");
    await page.getByRole("combobox").filter({ hasText: "Buscar producto" }).click();
    await page.getByRole("option", { name: /Lazo/ }).click();
    await page.getByRole("button", { name: "Agregar" }).click();
    await page.getByRole("button", { name: /Guardar|Registrar/ }).last().click();

    await expect(page.getByText(/Ingresa nombres, apellidos, tipo y número de documento/)).toBeVisible();
    expect(api.llamadas("POST", "/api/ventas")).toHaveLength(0);
  });

  test("al salir del documento muestra a quién pertenece", async ({ page }) => {
    const api = await abrirVentaExterna(page);
    api.responder("POST", "/api/ventas/comprador", { encontrado: true, nombres: "Ana", apellidos: "Gil", delClub: false });

    await page.getByLabel("Número de documento").fill("1117500");
    await page.getByLabel("Nombres").click(); // sale del campo

    await expect(page.getByRole("status")).toContainText("Ana Gil");
    await expect(page.getByRole("status")).toContainText("sin cambiar sus datos");
    expect(api.llamadas("POST", "/api/ventas/comprador")[0].cuerpo).toEqual({ numeroDocumento: "1117500" });
  });

  test("si el documento es de alguien del club avisa que la venta será del club", async ({ page }) => {
    const api = await abrirVentaExterna(page);
    api.responder("POST", "/api/ventas/comprador", { encontrado: true, nombres: "Luisa", apellidos: "Mora", delClub: true });

    await page.getByLabel("Número de documento").fill("555");
    await page.getByLabel("Nombres").click();

    await expect(page.getByRole("status")).toContainText("venta del club");
  });
});
