import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const vinculo = (id: number, extra: object = {}) => ({
  id, entrenadorId: 1, entrenador: "Ana Pérez", terceroId: 11, tercero: "Ana SAS", modalidad: "PRESTACION_SERVICIOS",
  vigenteDesde: "2026-01-01", vigenteHasta: null, valor: 30000, unidad: "HORA", descripcion: null, anulado: false, estado: "VIGENTE", ...extra,
});

async function abrir(page: Parameters<typeof conSesion>[0], permisos: string[]) {
  const api = await conSesion(page, { permisos: ["ver_vinculos_personal", ...permisos] });
  api.responder("GET", "/api/vinculos-personal", [vinculo(1), vinculo(2, { estado: "TERMINADO", vigenteHasta: "2025-12-31", vigenteDesde: "2025-01-01", valor: 25000 })]);
  api.responder("GET", "/api/entrenadores", [{ id: 1, persona: { nombre: "Ana", apellidos: "Pérez" } }]);
  api.responder("GET", "/api/terceros", { contenido: [
    { id: 10, nombre: "Empleado SAS", clase: "EMPLEADO" }, { id: 11, nombre: "Ana SAS", clase: "CONTRATISTA" },
  ], pagina: 0, tamano: 100, totalElementos: 2, totalPaginas: 1 });
  await page.goto("/vinculos-personal");
  return api;
}

test.describe("Vínculos del personal", () => {
  test("lista vínculos con modalidad, vigencia, valor y estado", async ({ page }) => {
    await abrir(page, []);
    const fila = page.getByTestId("vinculo-1");
    await expect(fila).toContainText("Ana Pérez");
    await expect(fila).toContainText("Prestación de servicios");
    await expect(fila).toContainText("sin fin");
    await expect(fila).toContainText("30.000");
    await expect(fila).toContainText("por hora");
    await expect(page.getByTestId("vinculo-2")).toContainText("Terminado");
    await expect(page.getByRole("button", { name: "Nuevo vínculo" })).toHaveCount(0);
  });

  test("crea un vínculo y solo ofrece terceros de la clase de la modalidad", async ({ page }) => {
    const api = await abrir(page, ["gestionar_vinculos_personal", "ver_terceros"]);
    api.responder("POST", "/api/vinculos-personal", vinculo(3), 201);
    await page.getByRole("button", { name: "Nuevo vínculo" }).click();
    await page.getByLabel("Entrenador", { exact: true }).last().selectOption("1");
    await expect(page.getByLabel(/Se le paga a/).locator("option", { hasText: "Ana SAS" })).toHaveCount(1);
    await expect(page.getByLabel(/Se le paga a/).locator("option", { hasText: "Empleado SAS" })).toHaveCount(0);
    await page.getByLabel("Modalidad").selectOption("LABORAL");
    await expect(page.getByLabel(/Se le paga a/).locator("option", { hasText: "Empleado SAS" })).toHaveCount(1);
    await page.getByLabel("Modalidad").selectOption("PRESTACION_SERVICIOS");
    await page.getByLabel("Desde").fill("2026-09-01");
    await page.getByLabel("Valor pactado").fill("35000");
    await page.getByLabel(/Se le paga a/).selectOption("11");
    await page.getByLabel(/cambio de tarifa/).check();
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/vinculos-personal").length).toBe(1);
    expect(api.llamadas("POST", "/api/vinculos-personal")[0].cuerpo).toMatchObject({
      entrenadorId: 1, terceroId: 11, modalidad: "PRESTACION_SERVICIOS", vigenteDesde: "2026-09-01", vigenteHasta: null,
      valor: 35000, unidad: "HORA", cerrarVigente: true,
    });
  });

  test("sin valor no guarda y avisa", async ({ page }) => {
    const api = await abrir(page, ["gestionar_vinculos_personal"]);
    await page.getByRole("button", { name: "Nuevo vínculo" }).click();
    await page.getByLabel("Entrenador", { exact: true }).last().selectOption("1");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("El valor pactado debe ser mayor que cero")).toBeVisible();
    expect(api.llamadas("POST", "/api/vinculos-personal")).toHaveLength(0);
  });

  test("termina un vínculo vigente", async ({ page }) => {
    const api = await abrir(page, ["gestionar_vinculos_personal"]);
    api.responder("PUT", "/api/vinculos-personal/1", vinculo(1, { vigenteHasta: "2026-12-31", estado: "VIGENTE" }));
    await page.getByTestId("vinculo-1").getByRole("button", { name: "Terminar" }).click();
    await page.getByLabel("Último día del vínculo").fill("2026-12-31");
    await page.getByRole("dialog").getByRole("button", { name: "Terminar" }).click();
    await expect.poll(() => api.llamadas("PUT", "/api/vinculos-personal/1").length).toBe(1);
    expect(api.llamadas("PUT", "/api/vinculos-personal/1")[0].cuerpo).toEqual({ vigenteHasta: "2026-12-31" });
  });

  test("sin ver_vinculos_personal no se entra", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_entrenador"] });
    await page.goto("/vinculos-personal");
    await expect(page.getByRole("heading", { name: "No tienes acceso a Vínculos del personal" })).toBeVisible();
    await expect(page.getByTestId("tabla-vinculos")).toHaveCount(0);
  });
});
