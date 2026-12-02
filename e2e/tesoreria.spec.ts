import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

test.describe("Tesorería", () => {
  test("con ver_tesoreria muestra cuentas y movimientos, y pide los movimientos paginados", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_tesoreria"] });
    api.responder("GET", "/api/tesoreria/cuentas", [
      { id: 1, nombre: "Caja general", tipo: "EFECTIVO", saldoInicial: 0, activa: true, saldo: 50_000 },
    ]);
    api.responder("GET", "/api/tesoreria/metodos", [{ metodoPagoId: 1, metodo: "Efectivo", cuentaId: 1, cuentaNombre: "Caja general" }]);
    api.responder("GET", "/api/tesoreria/movimientos", {
      contenido: [{ id: 1, cuentaId: 1, cuentaNombre: "Caja general", tipo: "INGRESO", monto: 50_000, fecha: "2026-12-01",
        concepto: "Pago factura F-7", origenTipo: "PAGO", origenId: 7, anulado: false }],
      pagina: 0, tamano: 20, totalElementos: 1, totalPaginas: 1,
    });
    await page.goto("/tesoreria");

    await expect(page.getByRole("heading", { name: "Tesorería" })).toBeVisible();
    await expect(page.getByText("Pago factura F-7")).toBeVisible();
    expect(api.llamadas("GET", "/api/tesoreria/movimientos")[0].parametros).toMatchObject({ pagina: "0", tamano: "20" });
    await expect(page.getByRole("button", { name: "Crear cuenta" })).toHaveCount(0);
  });

  test("la caja muestra cuánto del efectivo esperado son egresos y traslados", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_caja"] });
    api.responder("GET", "/api/caja/resumen", {
      fecha: "2026-12-01", estado: "ABIERTA", revision: null, totalPagado: 100_000, efectivoEsperado: 45_000,
      porMetodo: [{ nombre: "Efectivo", cantidad: 2, total: 95_000 }], porTipo: [{ nombre: "Mensualidad", cantidad: 2, total: 95_000 }],
      pendientes: 0, totalPendiente: 0, anulados: 0, totalAnulado: 0, efectivoContado: null, diferencia: null, nota: null,
      cerradoPor: null, cerradoEn: null, reabiertoPor: null, reabiertoEn: null, motivoReapertura: null, desfaseConCierre: false,
      egresosEfectivo: 20_000, trasladosEfectivo: -30_000,
    });
    api.responder("GET", "/api/caja/cierres", []);
    await page.goto("/caja");
    await expect(page.getByTestId("detalle-egresos-caja")).toContainText("de egresos");
    await expect(page.getByTestId("detalle-egresos-caja")).toContainText("de traslados");
  });
});
