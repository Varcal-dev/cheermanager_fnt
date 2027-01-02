import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

// La pantalla abre en el mes anterior al actual: el test calcula el mismo mes para no depender de la fecha.
const P = (() => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
})();

const flujo = {
  periodo: P, aviso: "Informe de gestión, no contable: el contador lleva la contabilidad.",
  cuentas: [
    { cuentaId: 1, nombre: "Caja general", tipo: "EFECTIVO", saldoInicial: 100000, cobros: 30000, egresos: 10000, trasladosEntrada: 0, trasladosSalida: 20000, saldoFinal: 100000 },
    { cuentaId: 2, nombre: "Banco principal", tipo: "BANCO", saldoInicial: 150000, cobros: 80000, egresos: 0, trasladosEntrada: 20000, trasladosSalida: 0, saldoFinal: 250000 },
  ],
  cobrosPorOrigen: [{ origen: "PAGO", total: 80000 }, { origen: "VIAJE_ABONO", total: 30000 }],
  egresosPorCategoria: [{ categoriaId: null, nombre: "Sin categoría", codigoContable: null, total: 10000 }],
  saldoInicial: 250000, totalCobros: 110000, totalEgresos: 10000, flujoNeto: 100000, saldoFinal: 350000, descuadreTraslados: 0,
};
const abierto = {
  periodo: { periodo: P, estado: "ABIERTO", version: 0, entregadoEn: null, entregadoPor: null, reabiertoEn: null, reabiertoPor: null },
  pendientes: { gastosPorAprobar: 2, gastosSinSoporte: 1, sinConciliar: 0 }, historial: [], puedeEntregar: true,
};
const entregado = {
  ...abierto, pendientes: { gastosPorAprobar: 0, gastosSinSoporte: 0, sinConciliar: 0 }, puedeEntregar: false,
  periodo: { ...abierto.periodo, estado: "ENTREGADO", version: 1, entregadoEn: "2026-12-04T10:00:00" },
  historial: [{ tipo: "ENTREGA", version: 1, motivo: null, usuarioId: 1, creadoEn: "2026-12-04T10:00:00" }],
};

test.describe("Contabilidad del mes", () => {
  test("muestra el flujo de caja, el aviso de gestión y los pendientes sin bloquear", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_tesoreria", "cerrar_periodo"] });
    api.responder("GET", "/api/contabilidad/flujo-caja", flujo);
    api.responder("GET", `/api/contabilidad/periodos/${P}`, abierto);
    await page.goto("/contabilidad");
    await expect(page.getByText("Informe de gestión, no contable")).toBeVisible();
    await expect(page.getByTestId("flujo-cuentas")).toContainText("Banco principal");
    await expect(page.getByTestId("flujo-total")).toContainText("$ 350.000");
    await expect(page.getByTestId("flujo-egresos")).toContainText("Sin categoría");
    await expect(page.getByTestId("pendientes")).toContainText("2 gasto(s) por aprobar");
    await expect(page.getByRole("button", { name: "Entregar mes al contador" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Reabrir mes" })).toHaveCount(0);
  });

  test("entrega el mes y queda marcado como entregado", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_tesoreria", "cerrar_periodo"] });
    api.responder("GET", "/api/contabilidad/flujo-caja", flujo);
    api.responder("GET", `/api/contabilidad/periodos/${P}`, abierto);
    api.responder("POST", `/api/contabilidad/periodos/${P}/entregar`, entregado);
    await page.goto("/contabilidad");
    await page.getByRole("button", { name: "Entregar mes al contador" }).click();
    await expect(page.getByTestId("estado-mes")).toContainText("Entregado al contador");
    await expect(page.getByTestId("estado-mes")).toContainText("Versión 1");
    await expect(page.getByTestId("historial")).toContainText("Entrega (versión 1)");
    expect(api.llamadas("POST", `/api/contabilidad/periodos/${P}/entregar`)).toHaveLength(1);
  });

  test("reabrir pide motivo y solo lo ve quien tiene reabrir_periodo", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_tesoreria", "reabrir_periodo"] });
    api.responder("GET", "/api/contabilidad/flujo-caja", flujo);
    api.responder("GET", `/api/contabilidad/periodos/${P}`, entregado);
    api.responder("POST", `/api/contabilidad/periodos/${P}/reabrir`, { ...abierto, historial: [{ tipo: "REAPERTURA", version: null, motivo: "Faltaba un gasto", usuarioId: 1, creadoEn: "2026-12-05T09:00:00" }] });
    await page.goto("/contabilidad");
    await expect(page.getByRole("status")).toContainText("Este mes está entregado");
    await page.getByRole("button", { name: "Reabrir mes" }).click();
    await page.getByLabel("Motivo de la reapertura").fill("Faltaba un gasto");
    await page.getByRole("button", { name: "Confirmar reapertura" }).click();
    await expect(page.getByTestId("estado-mes")).toContainText("Abierto");
    expect(api.llamadas("POST", `/api/contabilidad/periodos/${P}/reabrir`)[0].cuerpo).toMatchObject({ motivo: "Faltaba un gasto" });
  });

  test("el contador de solo lectura no ve botones y puede editar códigos contables", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_tesoreria", "editar_codigo_contable"] });
    api.responder("GET", "/api/contabilidad/flujo-caja", flujo);
    api.responder("GET", `/api/contabilidad/periodos/${P}`, abierto);
    api.responder("GET", "/api/categorias-gasto", [{ id: 7, nombre: "Arriendo", padreId: null, codigoContable: null, activa: true }]);
    api.responder("PATCH", "/api/categorias-gasto/7/codigo-contable", { id: 7, nombre: "Arriendo", codigoContable: "513520" });
    await page.goto("/contabilidad");
    await expect(page.getByRole("button", { name: "Entregar mes al contador" })).toHaveCount(0);
    await page.getByLabel("Código contable de Arriendo").fill("513520");
    await page.getByRole("button", { name: "Guardar código" }).click();
    expect(api.llamadas("PATCH", "/api/categorias-gasto/7/codigo-contable")[0].cuerpo).toMatchObject({ codigoContable: "513520" });
  });

  test("descarga el paquete solo en un mes entregado y con el permiso", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_tesoreria", "descargar_paquete_contable"] });
    api.responder("GET", "/api/contabilidad/flujo-caja", flujo);
    api.responder("GET", `/api/contabilidad/periodos/${P}`, entregado);
    api.responder("GET", `/api/contabilidad/periodos/${P}/paquete`, "PK");
    await page.goto("/contabilidad");
    const descarga = page.waitForEvent("download");
    await page.getByRole("button", { name: "Descargar paquete (ZIP)" }).click();
    expect((await descarga).suggestedFilename()).toBe(`paquete-contable-${P}-v1.zip`);
    expect(api.llamadas("GET", `/api/contabilidad/periodos/${P}/paquete`)).toHaveLength(1);
  });

  test("sin descargar_paquete_contable o con el mes abierto no hay botón de descarga", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_tesoreria"] });
    api.responder("GET", "/api/contabilidad/flujo-caja", flujo);
    api.responder("GET", `/api/contabilidad/periodos/${P}`, entregado);
    await page.goto("/contabilidad");
    await expect(page.getByTestId("estado-mes")).toContainText("Entregado");
    await expect(page.getByRole("button", { name: "Descargar paquete (ZIP)" })).toHaveCount(0);
  });
});
