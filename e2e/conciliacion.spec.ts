import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const pago = { id: 11, fecha: "2026-12-01", monto: 80000, metodo: "Transferencia bancaria", tipo: "Mensualidad", numeroFactura: "F-100", referencia: "TRF-1", conciliado: false, conciliadoEn: null };
const egreso = {
  id: 21, cuentaId: 2, cuentaNombre: "Banco principal", fecha: "2026-12-01", monto: 50000, tipo: "EGRESO", concepto: "Arriendo sede",
  origenTipo: "EGRESO", referencia: "TRF-9981", conciliado: false, conciliadoEn: null,
};
const informe = {
  lineasLeidas: 3, lineasIgnoradas: 0, avisos: [],
  sugerencias: [
    { fila: 2, fecha: "2026-12-01", valor: 80000, descripcion: "ABONO TRANSFERENCIA", referencia: "TRF-1", pagoId: 11, criterio: "REFERENCIA", diasDiferencia: 0, movimientoId: null, detalleMovimiento: null },
    { fila: 3, fecha: "2026-12-01", valor: -50000, descripcion: "PAGO PSE", referencia: "TRF-9981", pagoId: null, criterio: "REFERENCIA", diasDiferencia: 0, movimientoId: 21, detalleMovimiento: "Arriendo sede · Banco principal" },
  ],
  lineasSinPago: [{ fila: 4, fecha: "2026-12-02", valor: -12345, descripcion: "COMISION BANCARIA", referencia: "" }],
  pagosSinLinea: [],
  movimientosSinLinea: [{ ...egreso, id: 22, concepto: "Servicios", monto: 40000 }],
};

async function preparar(page: import("@playwright/test").Page) {
  const api = await conSesion(page, { permisos: ["conciliar_pagos"] });
  api.responder("GET", "/api/conciliacion/pagos", [pago]);
  api.responder("GET", "/api/conciliacion/movimientos", [egreso]);
  return api;
}

test.describe("Conciliación de ingresos y egresos", () => {
  test("lista los pagos y los movimientos no efectivo con los mismos filtros", async ({ page }) => {
    const api = await preparar(page);
    await page.goto("/conciliacion");
    await expect(page.getByText("F-100")).toBeVisible();
    await expect(page.getByTestId("movimientos-no-efectivo")).toContainText("Arriendo sede");
    await expect(page.getByTestId("movimientos-no-efectivo")).toContainText("-$ 50.000");
    expect(api.llamadas("GET", "/api/conciliacion/movimientos")[0].parametros).toMatchObject({ conciliado: "false" });
  });

  test("concilia los movimientos seleccionados y los puede desconciliar", async ({ page }) => {
    const api = await preparar(page);
    api.responder("POST", "/api/conciliacion/marcar-movimientos", { actualizados: 1 });
    await page.goto("/conciliacion");
    const boton = page.getByRole("button", { name: /Conciliar movimientos seleccionados/ });
    await expect(boton).toBeDisabled();
    await page.getByLabel("Seleccionar movimiento 21").check();
    await boton.click();
    await expect.poll(() => api.llamadas("POST", "/api/conciliacion/marcar-movimientos").length).toBe(1);
    expect(api.llamadas("POST", "/api/conciliacion/marcar-movimientos")[0].cuerpo).toEqual({ ids: [21], conciliado: true });
    await page.getByLabel("Seleccionar movimiento 21").check();
    await page.getByRole("button", { name: "Quitar conciliación a los movimientos" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/conciliacion/marcar-movimientos").length).toBe(2);
    expect(api.llamadas("POST", "/api/conciliacion/marcar-movimientos")[1].cuerpo).toEqual({ ids: [21], conciliado: false });
  });

  test("el extracto con líneas negativas: se aceptan pagos y movimientos, cada uno por su endpoint", async ({ page }) => {
    const api = await preparar(page);
    api.responder("POST", "/api/conciliacion/extracto", informe);
    api.responder("POST", "/api/conciliacion/marcar", { actualizados: 1 });
    api.responder("POST", "/api/conciliacion/marcar-movimientos", { actualizados: 1 });
    await page.goto("/conciliacion");
    await page.locator('input[type="file"]').setInputFiles({ name: "extracto.csv", mimeType: "text/csv", buffer: Buffer.from("fecha,valor\n2026-12-01,80000\n") });
    await page.getByRole("button", { name: "Analizar extracto" }).click();
    await expect(page.getByText("Movimiento #21 · Arriendo sede · Banco principal")).toBeVisible();
    await expect(page.getByText("COMISION BANCARIA")).toBeVisible();
    await expect(page.getByText("Servicios")).toBeVisible();
    await page.getByRole("button", { name: "Conciliar 2 línea(s) marcada(s)" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/conciliacion/marcar-movimientos").length).toBe(1);
    expect(api.llamadas("POST", "/api/conciliacion/marcar")[0].cuerpo).toEqual({ ids: [11], conciliado: true });
    expect(api.llamadas("POST", "/api/conciliacion/marcar-movimientos")[0].cuerpo).toEqual({ ids: [21], conciliado: true });
  });

  test("desmarcar una sugerencia la deja fuera de la confirmación", async ({ page }) => {
    const api = await preparar(page);
    api.responder("POST", "/api/conciliacion/extracto", informe);
    api.responder("POST", "/api/conciliacion/marcar", { actualizados: 1 });
    await page.goto("/conciliacion");
    await page.locator('input[type="file"]').setInputFiles({ name: "extracto.csv", mimeType: "text/csv", buffer: Buffer.from("fecha,valor\n2026-12-01,80000\n") });
    await page.getByRole("button", { name: "Analizar extracto" }).click();
    await page.getByLabel("Aceptar fila 3").click();
    await page.getByRole("button", { name: "Conciliar 1 línea(s) marcada(s)" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/conciliacion/marcar").length).toBe(1);
    expect(api.llamadas("POST", "/api/conciliacion/marcar-movimientos")).toHaveLength(0);
  });
});
