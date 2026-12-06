import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const factura = {
  id: 7, numeroFactura: "FAC-7", descripcion: "Mensualidad", total: 100_000, anulada: false, totalPagado: 0,
  saldoPendiente: 100_000, estadoCuenta: "PENDIENTE", fechaEmision: "2026-06-01", persona: { id: 1, nombre: "Ana", apellidos: "Prueba" },
};
const pagina = { contenido: [factura], pagina: 0, tamano: 20, totalElementos: 1, totalPaginas: 1 };
const centros = [
  { id: 1, nombre: "Administración", tipo: "ADMINISTRACION", grupoId: null, grupoNombre: null, eventoId: null, eventoNombre: null, activo: true },
  { id: 2, nombre: "Grupo Élite", tipo: "GRUPO", grupoId: 4, grupoNombre: "Élite", eventoId: null, eventoNombre: null, activo: true },
];
const reparto = {
  entidadTipo: "FACTURA", entidadId: 7, total: 100000, sinAsignar: 0,
  lineas: [{ centroId: 2, centroNombre: "Grupo Élite", porcentaje: 100, valor: 100000 }],
};

async function abrir(page: import("@playwright/test").Page, permisos: string[]) {
  const api = await conSesion(page, { permisos });
  api.responder("GET", "/api/facturas/resumen-cartera", { facturasEnMora: 0, totalEnMora: 0 });
  api.responder("GET", "/api/facturas/pagina", pagina);
  api.responder("GET", "/api/centros-costo", centros);
  api.responder("GET", "/api/facturas/7/centros-costo", reparto);
  await page.goto("/facturas");
  await page.getByRole("button", { name: /Detalle/ }).click();
  await page.getByRole("menuitem", { name: "Centro de costo" }).click();
  return api;
}

test.describe("Centro de costo de la factura", () => {
  test("con permiso se corrige el reparto y se envía por valor", async ({ page }) => {
    const api = await abrir(page, ["ver_factura", "gestionar_centros_costo"]);
    api.responder("PUT", "/api/facturas/7/centros-costo", reparto);
    const dlg = page.getByTestId("dialogo-centros-factura");
    await expect(dlg.getByLabel("Valor del centro 1")).toHaveValue("100000");
    await dlg.getByLabel("Valor del centro 1").fill("60000");
    await expect(page.getByTestId("suma-factura")).toContainText("la factura vale");
    await dlg.getByRole("button", { name: "Guardar" }).click();
    expect(api.llamadas("PUT", "/api/facturas/7/centros-costo")).toHaveLength(0);
    await dlg.getByLabel("Valor del centro 1").fill("100000");
    await dlg.getByRole("button", { name: "Guardar" }).click();
    await expect.poll(() => api.llamadas("PUT", "/api/facturas/7/centros-costo").length).toBe(1);
    expect(api.llamadas("PUT", "/api/facturas/7/centros-costo")[0].cuerpo).toEqual([{ centroId: 2, valor: 100000 }]);
  });

  test("sin gestionar_centros_costo solo se consulta", async ({ page }) => {
    const api = await abrir(page, ["ver_factura"]);
    const dlg = page.getByTestId("dialogo-centros-factura");
    await expect(dlg.getByTestId("centros-factura-lectura")).toContainText("Grupo Élite");
    await expect(dlg.getByRole("button", { name: "Guardar" })).toHaveCount(0);
    expect(api.llamadas("GET", "/api/centros-costo")).toHaveLength(0);
  });
});
