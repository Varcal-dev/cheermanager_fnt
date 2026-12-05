import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const gasto = {
  id: 31, terceroId: 5, terceroNombre: "Papelería Central SAS", categoriaId: 9, categoriaNombre: "Material deportivo",
  concepto: "Colchonetas", fechaEmision: "2026-11-20", fechaVencimiento: "2026-12-20", subtotal: 100000, iva: 0, retenciones: 0,
  total: 100000, tipoSoporte: "RECIBO", numeroSoporte: "R-1", cufe: null, pagado: 0, saldo: 100000, estado: "PENDIENTE",
  advertencia: null, anulada: false, motivoAnulacion: null,
};
const pagina = (contenido: unknown[]) => ({ contenido, pagina: 0, tamano: 20, totalElementos: contenido.length, totalPaginas: 1 });
const tercero = { id: 5, clase: "PROVEEDOR", tipoPersona: "JURIDICA", tipoDocumento: "NIT", numeroDocumento: "900123456", dv: "8", nombre: "Papelería Central SAS", factura: true, email: null, telefono: null, notas: null, personaId: null, activo: true };
const centros = [
  { id: 1, nombre: "Administración", tipo: "ADMINISTRACION", grupoId: null, grupoNombre: null, eventoId: null, eventoNombre: null, activo: true },
  { id: 2, nombre: "Grupo Élite", tipo: "GRUPO", grupoId: 4, grupoNombre: "Élite", eventoId: null, eventoNombre: null, activo: true },
  { id: 3, nombre: "Bodega vieja", tipo: "INSTALACION", grupoId: null, grupoNombre: null, eventoId: null, eventoNombre: null, activo: false },
];

async function preparar(page: import("@playwright/test").Page, permisos: string[]) {
  const api = await conSesion(page, { permisos });
  api.responder("GET", "/api/gastos", pagina([gasto]));
  api.responder("GET", "/api/terceros", pagina([tercero]));
  api.responder("GET", "/api/categorias-gasto", [{ id: 9, nombre: "Material deportivo", padreId: null, codigoContable: null, activa: true }]);
  api.responder("GET", "/api/tesoreria/cuentas", []);
  api.responder("GET", "/api/gastos/recurrentes", []);
  api.responder("GET", "/api/centros-costo", centros);
  return api;
}

test.describe("Centros de costo", () => {
  test("el catálogo se lista y se crea un centro", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["gestionar_centros_costo"] });
    api.responder("GET", "/api/centros-costo", centros);
    api.responder("POST", "/api/centros-costo", { ...centros[1], id: 9, nombre: "Bodega" });
    await page.goto("/centros-costo");
    await expect(page.getByTestId("lista-centros")).toContainText("Administración");
    await expect(page.getByTestId("lista-centros")).toContainText("Élite");
    await expect(page.getByTestId("lista-centros")).toContainText("Inactivo");
    await page.getByLabel("Nombre").fill("Bodega");
    await page.getByRole("button", { name: "Crear centro" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/centros-costo").length).toBe(1);
    expect(api.llamadas("POST", "/api/centros-costo")[0].cuerpo).toMatchObject({ nombre: "Bodega", tipo: "OTRO" });
  });

  test("al crear un gasto se reparte por porcentaje y no deja enviar si no suma 100", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "registrar_gasto", "ver_terceros"]);
    api.responder("POST", "/api/gastos", { obligacion: gasto, pago: null, aviso: null });
    await page.goto("/gastos");
    await page.getByLabel("Tercero del gasto").click();
    await page.getByRole("option", { name: "Papelería Central SAS" }).click();
    await page.getByLabel("Concepto").fill("Colchonetas");
    await page.getByLabel("Vencimiento").fill("2026-12-20");
    await page.getByLabel("Subtotal").fill("100000");
    const editor = page.getByTestId("editor-nuevo");
    await editor.getByRole("button", { name: "Agregar centro" }).click();
    await editor.getByLabel("Centro de costo 1").click();
    await page.getByRole("option", { name: "Grupo Élite" }).click();
    await editor.getByLabel("Porcentaje del centro 1").fill("60");
    await expect(page.getByTestId("suma-nuevo")).toContainText("suma 60 % y debe sumar 100 %");
    await page.getByRole("button", { name: "Registrar gasto" }).click();
    expect(api.llamadas("POST", "/api/gastos")).toHaveLength(0);
    await editor.getByRole("button", { name: "Agregar centro" }).click();
    await editor.getByLabel("Centro de costo 2").click();
    await page.getByRole("option", { name: "Administración" }).click();
    await editor.getByLabel("Porcentaje del centro 2").fill("40");
    await expect(page.getByTestId("suma-nuevo")).toContainText("Suma 100 %");
    await page.getByRole("button", { name: "Registrar gasto" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/gastos").length).toBe(1);
    expect((api.llamadas("POST", "/api/gastos")[0].cuerpo as { reparto: unknown }).reparto).toEqual([{ centroId: 2, porcentaje: 60 }, { centroId: 1, porcentaje: 40 }]);
  });

  test("un centro inactivo no se ofrece para repartir", async ({ page }) => {
    await preparar(page, ["ver_gastos", "registrar_gasto", "ver_terceros"]);
    await page.goto("/gastos");
    const editor = page.getByTestId("editor-nuevo");
    await editor.getByRole("button", { name: "Agregar centro" }).click();
    await editor.getByLabel("Centro de costo 1").click();
    await expect(page.getByRole("option", { name: "Grupo Élite" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Bodega vieja" })).toHaveCount(0);
  });

  test("un gasto existente se reparte por valor y puede quitarse el reparto", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "registrar_gasto"]);
    api.responder("GET", "/api/gastos/31/reparto", {
      entidadTipo: "OBLIGACION", entidadId: 31, total: 100000, sinAsignar: 0,
      lineas: [{ centroId: 2, centroNombre: "Grupo Élite", porcentaje: 70, valor: 70000 }, { centroId: 1, centroNombre: "Administración", porcentaje: 30, valor: 30000 }],
    });
    api.responder("PUT", "/api/gastos/31/reparto", { entidadTipo: "OBLIGACION", entidadId: 31, total: 100000, sinAsignar: 100000, lineas: [] });
    await page.goto("/gastos");
    await page.getByRole("button", { name: "Centros", exact: true }).click();
    const panel = page.getByTestId("panel-reparto");
    await expect(panel.getByLabel("Valor del centro 1")).toHaveValue("70000");
    await expect(page.getByTestId("suma-gasto")).toContainText("Suma");
    await panel.getByLabel("Valor del centro 2").fill("20000");
    await expect(page.getByTestId("suma-gasto")).toContainText("el gasto vale");
    await panel.getByLabel("Valor del centro 2").fill("30000");
    await panel.getByRole("button", { name: "Quitar" }).first().click();
    await panel.getByRole("button", { name: "Quitar" }).first().click();
    await panel.getByRole("button", { name: "Guardar reparto" }).click();
    await expect.poll(() => api.llamadas("PUT", "/api/gastos/31/reparto").length).toBe(1);
    expect(api.llamadas("PUT", "/api/gastos/31/reparto")[0].cuerpo).toEqual([]);
  });

  test("sin registrar_gasto no hay botón de centros en los gastos", async ({ page }) => {
    await preparar(page, ["ver_gastos"]);
    await page.goto("/gastos");
    await expect(page.getByText("Colchonetas")).toBeVisible();
    await expect(page.getByRole("button", { name: "Centros", exact: true })).toHaveCount(0);
  });

  test("la plantilla recurrente guarda su reparto por porcentaje", async ({ page }) => {
    const api = await preparar(page, ["ver_gastos", "registrar_gasto", "ver_terceros"]);
    api.responder("POST", "/api/gastos/recurrentes", { id: 3 });
    await page.goto("/gastos");
    await page.getByRole("button", { name: "Nuevo gasto recurrente" }).click();
    await page.getByLabel("Tercero del gasto recurrente").click();
    await page.getByRole("option", { name: "Papelería Central SAS" }).click();
    await page.locator("#r-concepto").fill("Arriendo sede");
    await page.locator("#r-subtotal").fill("1000");
    await page.locator("#r-desde").fill("2026-12-01");
    const editor = page.getByTestId("editor-recurrente");
    await editor.getByRole("button", { name: "Agregar centro" }).click();
    await editor.getByLabel("Centro de costo 1").click();
    await page.getByRole("option", { name: "Administración" }).click();
    await editor.getByLabel("Porcentaje del centro 1").fill("100");
    await expect(editor.getByLabel("Modo del reparto")).toHaveCount(0);
    await page.getByRole("button", { name: "Crear gasto recurrente" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/gastos/recurrentes").length).toBe(1);
    expect((api.llamadas("POST", "/api/gastos/recurrentes")[0].cuerpo as { reparto: unknown }).reparto).toEqual([{ centroId: 1, porcentaje: 100 }]);
  });
});
