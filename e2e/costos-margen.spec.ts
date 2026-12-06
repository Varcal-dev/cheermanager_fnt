import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const informe = {
  desde: "2026-01-01", hasta: "2026-12-31", temporadaId: null, temporadaNombre: null, aviso: "Informe de gestión, no contable.",
  centros: [
    { centroId: 2, nombre: "Grupo Élite", tipo: "GRUPO", ingreso: 100000, costo: 150000, margen: -50000, margenPct: -50 },
    { centroId: 1, nombre: "Administración", tipo: "ADMINISTRACION", ingreso: 0, costo: 20000, margen: -20000, margenPct: null },
  ],
  ingresoSinAsignar: 40000, costoSinAsignar: 10000, totalIngreso: 140000, totalCosto: 180000, margenTotal: -40000, margenTotalPct: -28.6, recaudado: 90000,
  deportistas: [{ deportistaId: 10, nombre: "Ana Prueba", grupos: ["Grupo Élite"], ingreso: 100000, costoEstimado: 150000, margenEstimado: -50000 }],
  costoNoAtribuidoADeportistas: 30000,
};
const temporadaInforme = { ...informe, temporadaId: 1, temporadaNombre: "2026" };

test.describe("Costos y margen", () => {
  test("muestra centros, sin asignar, totales y la estimación por deportista", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_costos_margen"] });
    api.responder("GET", "/api/temporadas", [{ id: 1, nombre: "2026" }]);
    api.responder("GET", "/api/costos/margen", informe);
    await page.goto("/costos-margen");
    const centros = page.getByTestId("tabla-centros");
    await expect(centros).toContainText("Grupo Élite");
    await expect(centros).toContainText("Sin asignar");
    await expect(centros).toContainText("-50 %");
    await expect(page.getByTestId("totales-margen")).toContainText("Recaudado");
    await expect(page.getByTestId("tabla-deportistas")).toContainText("Ana Prueba");
    await expect(page.getByText("Por deportista (estimación)")).toBeVisible();
    await expect(page.getByTestId("aviso-margen")).toContainText("no contable");
  });

  test("al elegir una temporada pide el informe por temporadaId", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_costos_margen"] });
    api.responder("GET", "/api/temporadas", [{ id: 1, nombre: "2026" }]);
    api.responder("GET", "/api/costos/margen", informe);
    await page.goto("/costos-margen");
    await expect(page.getByTestId("tabla-centros")).toBeVisible();
    api.responder("GET", "/api/costos/margen", temporadaInforme);
    await page.getByLabel("Temporada").selectOption("1");
    await page.getByRole("button", { name: "Calcular" }).click();
    await expect(page.getByTestId("aviso-margen")).toContainText("temporada 2026");
    const llamadas = api.llamadas("GET", "/api/costos/margen");
    expect(llamadas[llamadas.length - 1].parametros).toEqual({ temporadaId: "1" });
  });

  test("sin ver_costos_margen no se entra", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_factura"] });
    await page.goto("/costos-margen");
    await expect(page.getByRole("heading", { name: "No tienes acceso a Costos y margen" })).toBeVisible();
    await expect(page.getByTestId("tabla-centros")).toHaveCount(0);
  });
});
