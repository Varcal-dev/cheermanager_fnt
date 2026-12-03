import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const gasto = {
  id: 31, terceroId: 5, terceroNombre: "Papelería Central SAS", categoriaId: 9, categoriaNombre: "Material deportivo",
  concepto: "Colchonetas", fechaEmision: "2026-11-20", fechaVencimiento: "2026-12-20", subtotal: 100000, iva: 19000, retenciones: 4000,
  total: 115000, tipoSoporte: "RECIBO", numeroSoporte: "R-1", cufe: null, pagado: 0, saldo: 115000, estado: "PENDIENTE",
  advertencia: null, anulada: false, motivoAnulacion: null,
};
const pagina = (contenido: unknown[]) => ({ contenido, pagina: 0, tamano: 20, totalElementos: contenido.length, totalPaginas: 1 });
const tercero = { id: 5, clase: "PROVEEDOR", tipoPersona: "JURIDICA", tipoDocumento: "NIT", numeroDocumento: "900123456", dv: "8", nombre: "Papelería Central SAS", factura: true, email: null, telefono: null, notas: null, personaId: null, activo: true };
const cuentas = [{ id: 1, nombre: "Caja general", tipo: "EFECTIVO", saldoInicial: 0, activa: true, saldo: 500000 }];
const categorias = [{ id: 9, nombre: "Material deportivo", padreId: null, codigoContable: null, activa: true }];

async function preparar(page: import("@playwright/test").Page, permisos: string[]) {
  const api = await conSesion(page, { permisos });
  api.responder("GET", "/api/gastos", pagina([gasto]));
  api.responder("GET", "/api/terceros", { ...pagina([tercero]) });
  api.responder("GET", "/api/categorias-gasto", categorias);
  api.responder("GET", "/api/tesoreria/cuentas", cuentas);
  return api;
}

test.describe("Gastos y cuentas por pagar", () => {
  test("solo con ver_gastos: se consulta, sin formularios ni acciones de pago o anulación", async ({ page }) => {
    await preparar(page, ["ver_gastos"]);
    await page.goto("/gastos");
    await expect(page.getByText("Colchonetas")).toBeVisible();
    await expect(page.getByText("Pendiente", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Registrar gasto" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Pagar", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Anular", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Registrar anticipo" })).toHaveCount(0);
  });

  test("calcula el total como subtotal + IVA − retenciones y registra el gasto", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "registrar_gasto", "ver_terceros"]);
    api.responder("POST", "/api/gastos", { obligacion: gasto, pago: null, aviso: null });
    await page.goto("/gastos");
    await page.getByLabel("Tercero del gasto").click();
    await page.getByRole("option", { name: "Papelería Central SAS" }).click();
    await page.getByLabel("Concepto").fill("Colchonetas");
    await page.getByLabel("Vencimiento").fill("2026-12-20");
    await page.getByLabel("Subtotal").fill("100000");
    await page.getByLabel("IVA").fill("19000");
    await page.getByLabel("Retenciones").fill("4000");
    await expect(page.getByTestId("total-nuevo")).toContainText("115.000");
    await expect(page.getByLabel("Cuenta desde la que se paga")).toHaveCount(0);
    await page.getByRole("button", { name: "Registrar gasto" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/gastos").length).toBe(1);
    expect(api.llamadas("POST", "/api/gastos")[0].cuerpo).toMatchObject({
      terceroId: 5, concepto: "Colchonetas", subtotal: 100000, iva: 19000, retenciones: 4000, tipoSoporte: "RECIBO",
    });
    expect(api.llamadas("POST", "/api/gastos")[0].cuerpo).not.toHaveProperty("pagarAhora");
  });

  test("pagar ahora: sin permiso pagar_gasto no se ofrece; con permiso envía la cuenta", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "registrar_gasto", "pagar_gasto", "ver_terceros"]);
    api.responder("POST", "/api/gastos", { obligacion: { ...gasto, estado: "PAGADA", saldo: 0, pagado: 115000 }, pago: { id: 70 }, aviso: null });
    await page.goto("/gastos");
    await page.getByLabel("Tercero del gasto").click();
    await page.getByRole("option", { name: "Papelería Central SAS" }).click();
    await page.getByLabel("Concepto").fill("Colchonetas");
    await page.getByLabel("Vencimiento").fill("2026-12-20");
    await page.getByLabel("Subtotal").fill("115000");
    await page.getByLabel("Pagar ahora").check();
    await page.getByLabel("Cuenta desde la que se paga").click();
    await page.getByRole("option", { name: "Caja general" }).click();
    await page.getByRole("button", { name: "Registrar y pagar" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/gastos").length).toBe(1);
    expect(api.llamadas("POST", "/api/gastos")[0].cuerpo).toMatchObject({ pagarAhora: { cuentaId: 1 } });
  });

  test("no deja pagar más que el saldo y envía el abono con su aplicación", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "pagar_gasto"]);
    api.responder("GET", "/api/gastos/terceros/5/saldo", { terceroId: 5, porPagar: 115000, saldoAFavor: 0 });
    api.responder("GET", "/api/gastos/terceros/5/pagos", []);
    api.responder("POST", "/api/gastos/pagos", { obligacion: null, pago: { id: 80 }, aviso: "La cuenta «Caja general» queda con saldo negativo (-5000)" });
    await page.goto("/gastos");
    await page.getByRole("button", { name: "Pagar", exact: true }).click();
    await page.getByLabel("Cuenta del pago").click();
    await page.getByRole("option", { name: "Caja general" }).click();
    await page.getByLabel("Valor a pagar").fill("200000");
    await page.getByRole("button", { name: "Registrar pago" }).click();
    expect(api.llamadas("POST", "/api/gastos/pagos")).toHaveLength(0);
    await page.getByLabel("Valor a pagar").fill("40000");
    await page.getByRole("button", { name: "Registrar pago" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/gastos/pagos").length).toBe(1);
    expect(api.llamadas("POST", "/api/gastos/pagos")[0].cuerpo).toMatchObject({
      terceroId: 5, cuentaId: 1, monto: 40000, aplicaciones: [{ obligacionId: 31, monto: 40000 }],
    });
  });

  test("anular un gasto exige motivo", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "anular_gasto"]);
    api.responder("POST", "/api/gastos/31/anular", { ...gasto, anulada: true, estado: "ANULADA" });
    await page.goto("/gastos");
    await page.getByRole("button", { name: "Anular", exact: true }).click();
    const boton = page.getByRole("button", { name: "Anular gasto" });
    await expect(boton).toBeDisabled();
    await page.getByLabel("Motivo").fill("Factura duplicada");
    await boton.click();
    await expect.poll(() => api.llamadas("POST", "/api/gastos/31/anular").length).toBe(1);
    expect(api.llamadas("POST", "/api/gastos/31/anular")[0].cuerpo).toEqual({ motivo: "Factura duplicada" });
  });

  test("anticipo: se registra sin aplicaciones y el gasto muestra soportes de la obligación", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "pagar_gasto", "ver_soportes", "ver_terceros"]);
    api.responder("POST", "/api/gastos/pagos", { obligacion: null, pago: { id: 81 }, aviso: null });
    api.responder("GET", "/api/soportes", []);
    await page.goto("/gastos");
    await page.getByLabel("Tercero del anticipo").click();
    await page.getByRole("option", { name: "Papelería Central SAS" }).click();
    await page.getByLabel("Cuenta del anticipo").click();
    await page.getByRole("option", { name: "Caja general" }).click();
    await page.getByLabel("Monto", { exact: true }).fill("50000");
    await page.getByRole("button", { name: "Registrar anticipo" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/gastos/pagos").length).toBe(1);
    expect(api.llamadas("POST", "/api/gastos/pagos")[0].cuerpo).toMatchObject({ terceroId: 5, monto: 50000, aplicaciones: [] });
    await page.getByRole("button", { name: "Soportes" }).click();
    await expect(page.getByTestId("panel-soportes")).toContainText("Colchonetas");
    expect(api.llamadas("GET", "/api/soportes")[0].parametros).toMatchObject({ tipo: "OBLIGACION", entidadId: "31" });
  });
});
