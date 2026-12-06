import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const informe = {
  desde: "2026-12-01", hasta: "2026-12-06", aviso: "Informe de gestión, no contable.",
  productos: [
    { productoId: 1, nombre: "Licra", unidades: 10, ingreso: 500000, unidadesSinCosto: 4, ingresoSinCosto: 200000, ingresoConCosto: 300000, costo: 180000, margen: 120000, margenPct: 40 },
    { productoId: 2, nombre: "Moño", unidades: 3, ingreso: 30000, unidadesSinCosto: 0, ingresoSinCosto: 0, ingresoConCosto: 30000, costo: 40000, margen: -10000, margenPct: -33.3 },
  ],
  totalIngreso: 530000, totalIngresoConCosto: 330000, totalIngresoSinCosto: 200000, totalCosto: 220000, margenTotal: 110000, margenTotalPct: 33.3,
  unidadesSinCosto: 4, inventario: { unidades: 22, valor: 110002, unidadesSinCosto: 7, variantesSinCosto: 1 },
};

test.describe("Margen de tienda", () => {
  test("muestra margen por producto, valor del inventario y avisa lo que no tiene costo", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_costos_margen"] });
    api.responder("GET", "/api/inventario/margen", informe);
    await page.goto("/margen-tienda");
    const tabla = page.getByTestId("tabla-productos");
    await expect(tabla).toContainText("Licra");
    await expect(tabla).toContainText("40 %");
    await expect(tabla).toContainText("4 u.");
    await expect(page.getByTestId("totales-tienda")).toContainText("Valor del inventario");
    await expect(page.getByTestId("totales-tienda")).toContainText("22 unidades en bodega");
    const alerta = page.getByTestId("alerta-sin-costo");
    await expect(alerta).toContainText("4 unidades vendidas");
    await expect(alerta).toContainText("7 unidades en bodega");
    await expect(page.getByTestId("aviso-tienda")).toContainText("no contable");
  });

  test("Calcular pide el rango elegido", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_costos_margen"] });
    api.responder("GET", "/api/inventario/margen", informe);
    await page.goto("/margen-tienda");
    await expect(page.getByTestId("tabla-productos")).toBeVisible();
    await page.getByLabel("Desde").fill("2026-11-01");
    await page.getByLabel("Hasta").fill("2026-11-30");
    await page.getByRole("button", { name: "Calcular" }).click();
    await expect.poll(() => api.llamadas("GET", "/api/inventario/margen").length).toBeGreaterThan(1);
    const llamadas = api.llamadas("GET", "/api/inventario/margen");
    expect(llamadas[llamadas.length - 1].parametros).toEqual({ desde: "2026-11-01", hasta: "2026-11-30" });
  });

  test("sin ver_costos_margen no se entra", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_producto"] });
    await page.goto("/margen-tienda");
    await expect(page.getByRole("heading", { name: "No tienes acceso a Margen de tienda" })).toBeVisible();
    await expect(page.getByTestId("tabla-productos")).toHaveCount(0);
  });
});
