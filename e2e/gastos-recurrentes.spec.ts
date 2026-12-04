import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const base = {
  id: 41, terceroId: 5, terceroNombre: "Arriendo SAS", categoriaId: null, categoriaNombre: null,
  concepto: "Arriendo sede · 2026-12", fechaEmision: "2026-12-01", fechaVencimiento: "2026-12-06", subtotal: 2000000, iva: 0, retenciones: 80000,
  total: 1920000, tipoSoporte: "CUENTA_COBRO", numeroSoporte: null, cufe: null, pagado: 0, saldo: 1920000, estado: "POR_APROBAR",
  advertencia: null, anulada: false, motivoAnulacion: null, recurrenteId: 3, periodo: "2026-12", estadoAprobacion: "PENDIENTE",
};
const pagina = (contenido: unknown[]) => ({ contenido, pagina: 0, tamano: 20, totalElementos: contenido.length, totalPaginas: 1 });
const tercero = { id: 5, clase: "PROVEEDOR", tipoPersona: "JURIDICA", tipoDocumento: "NIT", numeroDocumento: "900123456", dv: "8", nombre: "Arriendo SAS", factura: true, email: null, telefono: null, notas: null, personaId: null, activo: true };
const recurrente = {
  id: 3, terceroId: 5, terceroNombre: "Arriendo SAS", categoriaId: null, categoriaNombre: null, concepto: "Arriendo sede", subtotal: 2000000, iva: 0,
  retenciones: 80000, total: 1920000, tipoSoporte: "CUENTA_COBRO", cadaMeses: 1, diaMes: 1, diasParaPagar: 5, desde: "2026-12-01", hasta: null,
  requiereAprobacion: true, activa: true, ultimoPeriodo: "2026-12", proximoPeriodo: "2027-01",
};

async function preparar(page: import("@playwright/test").Page, permisos: string[], gastos: unknown[] = [base]) {
  const api = await conSesion(page, { permisos });
  api.responder("GET", "/api/gastos", pagina(gastos));
  api.responder("GET", "/api/terceros", pagina([tercero]));
  api.responder("GET", "/api/categorias-gasto", []);
  api.responder("GET", "/api/tesoreria/cuentas", []);
  api.responder("GET", "/api/gastos/recurrentes", [recurrente]);
  return api;
}

test.describe("Gastos recurrentes y aprobación", () => {
  test("solo con ver_gastos: se ve la plantilla y el gasto por aprobar, sin acciones", async ({ page }) => {
    await preparar(page, ["ver_gastos"]);
    await page.goto("/gastos");
    const panel = page.getByTestId("panel-recurrentes");
    await expect(panel).toContainText("Arriendo sede");
    await expect(panel).toContainText("2027-01");
    await expect(page.getByText("Por aprobar", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("recurrente 2026-12")).toBeVisible();
    await expect(page.getByRole("button", { name: "Nuevo gasto recurrente" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Generar ahora" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Aprobar", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Pagar", exact: true })).toHaveCount(0);
  });

  test("crea una plantilla con frecuencia y aprobación", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "registrar_gasto", "ver_terceros"]);
    api.responder("POST", "/api/gastos/recurrentes", recurrente);
    await page.goto("/gastos");
    await page.getByRole("button", { name: "Nuevo gasto recurrente" }).click();
    await page.getByLabel("Tercero del gasto recurrente").click();
    await page.getByRole("option", { name: "Arriendo SAS" }).click();
    await page.locator("#r-concepto").fill("Arriendo sede");
    await page.locator("#r-subtotal").fill("2000000");
    await page.locator("#r-ret").fill("80000");
    await expect(page.getByTestId("total-recurrente")).toContainText("1.920.000");
    await page.getByLabel("Frecuencia").click();
    await page.getByRole("option", { name: "Cada 3 meses" }).click();
    await page.getByLabel("Requiere aprobación").check();
    await page.getByRole("button", { name: "Crear gasto recurrente" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/gastos/recurrentes").length).toBe(1);
    expect(api.llamadas("POST", "/api/gastos/recurrentes")[0].cuerpo).toMatchObject({
      terceroId: 5, concepto: "Arriendo sede", subtotal: 2000000, retenciones: 80000, cadaMeses: 3, requiereAprobacion: true, activa: true,
    });
  });

  test("pausar envía la plantilla completa con activa=false; generar ahora avisa lo generado", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "registrar_gasto"]);
    api.responder("PUT", "/api/gastos/recurrentes/3", { ...recurrente, activa: false });
    api.responder("POST", "/api/gastos/recurrentes/generar", { generadas: 2, errores: [] });
    await page.goto("/gastos");
    await page.getByRole("button", { name: "Pausar" }).click();
    await expect.poll(() => api.llamadas("PUT", "/api/gastos/recurrentes/3").length).toBe(1);
    expect(api.llamadas("PUT", "/api/gastos/recurrentes/3")[0].cuerpo).toMatchObject({ terceroId: 5, concepto: "Arriendo sede", cadaMeses: 1, activa: false });
    await page.getByRole("button", { name: "Generar ahora" }).click();
    await expect(page.getByText("Se generaron 2 gastos")).toBeVisible();
    await expect.poll(() => api.llamadas("POST", "/api/gastos/recurrentes/generar").length).toBe(1);
  });

  test("aprobar con ajuste de valores envía subtotal, IVA y retenciones", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "aprobar_gasto"]);
    api.responder("POST", "/api/gastos/41/aprobar", { ...base, estado: "PENDIENTE", estadoAprobacion: "APROBADA" });
    await page.goto("/gastos");
    await expect(page.getByRole("button", { name: "Pagar", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Aprobar", exact: true }).click();
    await page.locator("#ap-subtotal").fill("2200000");
    await expect(page.getByTestId("total-aprobar")).toContainText("2.120.000");
    await page.getByRole("button", { name: "Confirmar aprobación" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/gastos/41/aprobar").length).toBe(1);
    expect(api.llamadas("POST", "/api/gastos/41/aprobar")[0].cuerpo).toEqual({ subtotal: 2200000, iva: 0, retenciones: 80000 });
  });

  test("aprobar sin cambios no manda valores", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "aprobar_gasto"]);
    api.responder("POST", "/api/gastos/41/aprobar", { ...base, estado: "PENDIENTE", estadoAprobacion: "APROBADA" });
    await page.goto("/gastos");
    await page.getByRole("button", { name: "Aprobar", exact: true }).click();
    await page.getByRole("button", { name: "Confirmar aprobación" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/gastos/41/aprobar").length).toBe(1);
    expect(api.llamadas("POST", "/api/gastos/41/aprobar")[0].cuerpo).toEqual({});
  });

  test("rechazar exige motivo", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "aprobar_gasto"]);
    api.responder("POST", "/api/gastos/41/rechazar", { ...base, estado: "RECHAZADA", anulada: true, estadoAprobacion: "RECHAZADA" });
    await page.goto("/gastos");
    await page.getByRole("button", { name: "Rechazar", exact: true }).click();
    const boton = page.getByRole("button", { name: "Rechazar gasto" });
    await expect(boton).toBeDisabled();
    await page.locator("#r-motivo").fill("No corresponde este mes");
    await boton.click();
    await expect.poll(() => api.llamadas("POST", "/api/gastos/41/rechazar").length).toBe(1);
    expect(api.llamadas("POST", "/api/gastos/41/rechazar")[0].cuerpo).toEqual({ motivo: "No corresponde este mes" });
  });

  test("filtro «Por aprobar» pide ese estado al servidor", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos"]);
    await page.goto("/gastos");
    await page.getByLabel("Filtrar por estado").click();
    await page.getByRole("option", { name: "Por aprobar" }).click();
    await expect.poll(() => api.llamadas("GET", "/api/gastos").some((l) => l.parametros.estado === "POR_APROBAR")).toBe(true);
  });
});
