import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const producto = {
  id: 1, sku: "LIC-001", nombre: "Licra", categoriaNombre: "Ropa", requiereControlStock: true, stockTotal: 10, activo: true,
  categoriaId: 1, precioMinReferencia: null, precioMaxReferencia: null, origen: null, notasProveedor: null, descripcion: null,
};
const variante = (costoPromedio: number | null) => ({
  id: 5, productoId: 1, nombreProducto: "Licra", talla: "M", color: "Negro", skuVariante: "LIC-001-M", precioVenta: 50000, stockActual: 10, activo: true, costoPromedio,
});

async function abrir(page: Parameters<typeof conSesion>[0], permisos: string[], costo: number | null) {
  const api = await conSesion(page, { permisos: ["ver_producto", ...permisos] });
  api.responder("GET", "/api/productos", [producto]);
  api.responder("GET", "/api/categorias-producto", []);
  api.responder("GET", "/api/producto-variantes/producto/1", [variante(costo)]);
  api.responder("GET", "/api/movimientos-inventario/variante/5", []);
  api.responder("GET", "/api/terceros", { contenido: [{ id: 7, nombre: "Textiles SAS", clase: "PROVEEDOR" }], pagina: 0, tamano: 100, totalElementos: 1, totalPaginas: 1 });
  await page.goto("/inventario");
  await page.getByRole("row", { name: /Licra/ }).getByRole("button").first().click();
  return api;
}

test.describe("Inventario: costo de compra", () => {
  test("la variante muestra su costo promedio o «Sin costo»", async ({ page }) => {
    await abrir(page, [], null);
    await expect(page.getByTestId("costo-5")).toContainText("Sin costo");
  });

  test("una entrada envía costo, proveedor y factura de compra", async ({ page }) => {
    const api = await abrir(page, ["registrar_movimiento_inventario", "ver_terceros"], 12000);
    await expect(page.getByTestId("costo-5")).toContainText("12.000");
    api.responder("POST", "/api/movimientos-inventario", { id: 1 }, 201);
    await page.getByRole("button", { name: "Movimientos" }).click();
    await page.getByLabel("Cantidad").fill("5");
    await page.getByLabel("Costo unitario").fill("15000");
    await page.getByLabel("Proveedor").selectOption("7");
    await page.getByLabel("Factura de compra").fill("FC-123");
    await page.getByRole("button", { name: "Registrar" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/movimientos-inventario").length).toBe(1);
    expect(api.llamadas("POST", "/api/movimientos-inventario")[0].cuerpo).toMatchObject({
      productoVarianteId: 5, tipo: "entrada", cantidad: 5, costoUnitario: 15000, proveedorId: 7, referencia: "FC-123",
    });
  });

  test("una salida no envía datos de compra", async ({ page }) => {
    const api = await abrir(page, ["registrar_movimiento_inventario"], 12000);
    api.responder("POST", "/api/movimientos-inventario", { id: 1 }, 201);
    await page.getByRole("button", { name: "Movimientos" }).click();
    await page.getByRole("combobox").first().click();
    await page.getByRole("option", { name: "Salida" }).click();
    await expect(page.getByTestId("datos-compra")).toHaveCount(0);
    await page.getByLabel("Cantidad").fill("2");
    await page.getByRole("button", { name: "Registrar" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/movimientos-inventario").length).toBe(1);
    const cuerpo = api.llamadas("POST", "/api/movimientos-inventario")[0].cuerpo as Record<string, unknown>;
    expect(cuerpo).not.toHaveProperty("costoUnitario");
    expect(cuerpo).not.toHaveProperty("proveedorId");
  });

  test("con modificar_producto se ajusta el costo a mano", async ({ page }) => {
    const api = await abrir(page, ["modificar_producto"], null);
    api.responder("PUT", "/api/producto-variantes/5/costo", variante(9000));
    await page.getByRole("button", { name: "Costo", exact: true }).click();
    await page.getByLabel("Costo promedio por unidad").fill("9000");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect.poll(() => api.llamadas("PUT", "/api/producto-variantes/5/costo").length).toBe(1);
    expect(api.llamadas("PUT", "/api/producto-variantes/5/costo")[0].cuerpo).toEqual({ costoPromedio: 9000 });
  });

  test("sin modificar_producto no aparece el ajuste de costo", async ({ page }) => {
    await abrir(page, [], 12000);
    await expect(page.getByRole("button", { name: "Costo", exact: true })).toHaveCount(0);
  });
});
