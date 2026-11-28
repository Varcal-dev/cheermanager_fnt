import { expect, test } from "@playwright/test";
import { conSesion, type FuncionesSimuladas } from "./helpers/api";

const TIENDA = {
  codigo: "TIENDA", nombre: "Tienda", descripcion: "Vende productos del club",
  planMinimo: "Pro", planMinimoCodigo: "PRO", soloEscritura: false,
};

test.describe("Funciones del plan", () => {
  test("función que el plan no incluye: candado con el plan mínimo", async ({ page }) => {
    const plan: Partial<FuncionesSimuladas> = { todas: false, funciones: [], perdidas: [], catalogo: [TIENDA] };
    await conSesion(page, { permisos: ["ver_producto"], plan });

    await page.goto("/inventario");

    await expect(page.getByRole("heading", { name: "Tienda" })).toBeVisible();
    await expect(page.getByText("Disponible desde el plan Pro.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver mi plan" })).toHaveCount(0); // sin permiso para administrar el plan
  });

  test("función en solo lectura: la pantalla se ve con un aviso y su fecha límite", async ({ page }) => {
    const plan: Partial<FuncionesSimuladas> = {
      todas: false, funciones: [], catalogo: [TIENDA],
      perdidas: [{ funcion: "TIENDA", nombre: "Tienda", estado: "SOLO_LECTURA", soloLecturaHasta: "2026-12-31" }],
    };
    await conSesion(page, { permisos: ["ver_producto"], plan });

    await page.goto("/inventario");

    const aviso = page.getByRole("status").filter({ hasText: "solo lectura" });
    await expect(aviso).toContainText("2026-12-31");
    await expect(aviso).toContainText("no crear ni editar");
  });

  test("plan completo: sin avisos de plan", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_producto"] });
    await page.goto("/inventario");
    await expect(page.getByText(/Disponible desde el plan/)).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "solo lectura" })).toHaveCount(0);
  });
});
