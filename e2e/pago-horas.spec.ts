import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const vista = {
  entrenadorId: 1, entrenador: "Ana Pérez", desde: "2026-12-01", hasta: "2026-12-06",
  lineas: [
    { horaId: 1, fecha: "2026-12-02", grupoId: 5, horas: 2, vinculoId: 1, modalidad: "PRESTACION_SERVICIOS", terceroId: 11, valorHora: 30000, importe: 60000, motivo: null },
    { horaId: 2, fecha: "2026-12-03", grupoId: null, horas: 1, vinculoId: 2, modalidad: "PRESTACION_SERVICIOS", terceroId: 11, valorHora: null, importe: null, motivo: "El vínculo se paga por mes, no por horas" },
  ],
  gastos: [{ terceroId: 11, tercero: "Ana SAS", horas: 2, total: 60000 }], horasLiquidables: 2, total: 60000, horasExcluidas: 1,
};

async function abrir(page: Parameters<typeof conSesion>[0]) {
  const api = await conSesion(page, { permisos: ["liquidar_horas_personal"] });
  api.responder("GET", "/api/entrenadores", [{ id: 1, persona: { nombre: "Ana", apellidos: "Pérez" } }]);
  api.responder("GET", "/api/liquidacion-horas", vista);
  await page.goto("/pago-horas");
  return api;
}

test.describe("Pago de horas", () => {
  test("revisa las horas, muestra lo que no se liquida y el gasto que se creará", async ({ page }) => {
    const api = await abrir(page);
    await page.getByLabel("Entrenador").selectOption("1");
    await page.getByLabel("Desde").fill("2026-12-01");
    await page.getByLabel("Hasta").fill("2026-12-06");
    await page.getByRole("button", { name: "Revisar horas" }).click();
    await expect(page.getByTestId("resumen-liquidacion")).toContainText("2 h");
    await expect(page.getByTestId("resumen-liquidacion")).toContainText("60.000");
    await expect(page.getByTestId("tabla-horas-liquidar")).toContainText("se paga por mes");
    await expect(page.getByTestId("gastos-a-crear")).toContainText("Ana SAS");
    expect(api.llamadas("GET", "/api/liquidacion-horas")[0].parametros).toEqual({ entrenadorId: "1", desde: "2026-12-01", hasta: "2026-12-06" });
  });

  test("liquida con el soporte elegido", async ({ page }) => {
    const api = await abrir(page);
    api.responder("POST", "/api/liquidacion-horas", { gastos: [{ id: 101, terceroNombre: "Ana SAS", total: 60000 }], horas: 2, total: 60000 }, 200);
    page.on("dialog", (d) => d.accept());
    await page.getByLabel("Entrenador").selectOption("1");
    await page.getByRole("button", { name: "Revisar horas" }).click();
    await page.getByLabel("Soporte", { exact: true }).selectOption("DOCUMENTO_SOPORTE");
    await page.getByLabel(/N\.º del soporte/).fill("DS-9");
    await page.getByRole("button", { name: "Liquidar" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/liquidacion-horas").length).toBe(1);
    expect(api.llamadas("POST", "/api/liquidacion-horas")[0].cuerpo).toMatchObject({
      entrenadorId: 1, desde: "2026-12-01", tipoSoporte: "DOCUMENTO_SOPORTE", numeroSoporte: "DS-9",
    });
    await expect(page.getByTestId("resumen-liquidacion")).toHaveCount(0);
  });

  test("sin horas liquidables no ofrece liquidar", async ({ page }) => {
    const api = await abrir(page);
    api.responder("GET", "/api/liquidacion-horas", { ...vista, lineas: [], gastos: [], horasLiquidables: 0, total: 0, horasExcluidas: 0 });
    await page.getByLabel("Entrenador").selectOption("1");
    await page.getByRole("button", { name: "Revisar horas" }).click();
    await expect(page.getByText("No hay horas sin pagar en ese rango.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Liquidar" })).toHaveCount(0);
  });

  test("sin liquidar_horas_personal no se entra", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_entrenador"] });
    await page.goto("/pago-horas");
    await expect(page.getByRole("heading", { name: "No tienes acceso a Pago de horas" })).toBeVisible();
  });
});
