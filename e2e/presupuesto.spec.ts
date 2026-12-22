import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const mes = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(0, 7);
const comparacion = {
  desde: mes, hasta: mes, aviso: "Informe de gestión, no contable.",
  categorias: [
    { categoriaId: 1, categoria: "Arrendamiento", presupuesto: 1000000, real: 1200000, desviacion: 200000, desviacionPct: 20, alerta: true, sinPresupuesto: false },
    { categoriaId: 2, categoria: "Transporte", presupuesto: 500000, real: 100000, desviacion: -400000, desviacionPct: -80, alerta: false, sinPresupuesto: false },
  ],
  detalle: [{ categoriaId: 1, categoria: "Arrendamiento", centroId: 1, centro: "Grupo Élite", presupuesto: 400000, real: 500000, desviacion: 100000, desviacionPct: 25, alerta: true, sinPresupuesto: false }],
  totalPresupuesto: 1500000, totalReal: 1300000, desviacion: -200000, desviacionPct: -13.3, alerta: false,
};
const categorias = [
  { id: 1, nombre: "Arrendamiento", padreId: null, codigoContable: null, activa: true },
  { id: 2, nombre: "Transporte", padreId: null, codigoContable: null, activa: true },
];
const centros = [{ id: 1, nombre: "Grupo Élite", tipo: "GRUPO", grupoId: 4, grupoNombre: "Élite", eventoId: null, eventoNombre: null, activo: true }];
const linea = { id: 5, periodo: mes, categoriaId: 1, centroId: null, monto: 1000000 };

test.describe("Presupuesto de gastos", () => {
  test("compara por categoría y centro y marca las alertas", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_presupuesto"] });
    api.responder("GET", "/api/presupuestos/comparacion", comparacion);
    api.responder("GET", "/api/presupuestos", [linea]);
    await page.goto("/presupuesto");
    const cat = page.getByTestId("tabla-categorias");
    await expect(cat.getByRole("row", { name: /Arrendamiento/ })).toContainText("Excede");
    await expect(cat.getByRole("row", { name: /Transporte/ })).toContainText("Dentro");
    await expect(page.getByTestId("tabla-detalle")).toContainText("Grupo Élite");
    await expect(page.getByTestId("totales-presupuesto")).toContainText("Desviación");
    await expect(page.getByTestId("tabla-lineas")).toContainText("Toda la categoría");
    // sin gestionar_presupuesto no hay formulario ni botón de copiar
    await expect(page.getByRole("button", { name: "Guardar línea" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copiar al resto del año" })).toHaveCount(0);
    expect(api.llamadas("GET", "/api/categorias-gasto")).toHaveLength(0);
  });

  test("con gestionar_presupuesto guarda una línea, quita otra y copia al resto del año", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_presupuesto", "gestionar_presupuesto", "ver_gastos"] });
    api.responder("GET", "/api/presupuestos/comparacion", comparacion);
    api.responder("GET", "/api/presupuestos", [linea]);
    api.responder("GET", "/api/categorias-gasto", categorias);
    api.responder("GET", "/api/centros-costo", centros);
    api.responder("PUT", "/api/presupuestos", { id: 9 });
    api.responder("POST", "/api/presupuestos/copiar", { lineas: 11 });
    await page.goto("/presupuesto");
    await expect(page.getByRole("button", { name: "Guardar línea" })).toBeVisible();

    await page.getByRole("button", { name: "Guardar línea" }).click();
    expect(api.llamadas("PUT", "/api/presupuestos")).toHaveLength(0);   // sin categoría ni monto no envía

    await page.getByLabel("Categoría", { exact: true }).selectOption("2");
    await page.getByLabel("Centro (opcional)").selectOption("1");
    await page.getByLabel("Monto").fill("250000");
    await page.getByRole("button", { name: "Guardar línea" }).click();
    await expect.poll(() => api.llamadas("PUT", "/api/presupuestos").length).toBe(1);
    expect(api.llamadas("PUT", "/api/presupuestos")[0].cuerpo).toEqual({ periodo: mes, categoriaId: 2, centroId: 1, monto: 250000 });

    await page.getByRole("button", { name: "Quitar" }).click();
    await expect.poll(() => api.llamadas("PUT", "/api/presupuestos").length).toBe(2);
    expect(api.llamadas("PUT", "/api/presupuestos")[1].cuerpo).toEqual({ periodo: mes, categoriaId: 1, centroId: null, monto: 0 });

    await page.getByLabel(/Sobrescribir/).check();
    await page.getByRole("button", { name: "Copiar al resto del año" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/presupuestos/copiar").length).toBe(1);
    expect(api.llamadas("POST", "/api/presupuestos/copiar")[0].cuerpo).toEqual({ periodo: mes, sobrescribir: true });
  });

  test("sin ver_presupuesto no se entra", async ({ page }) => {
    await conSesion(page, { permisos: ["ver_factura"] });
    await page.goto("/presupuesto");
    await expect(page.getByRole("heading", { name: "No tienes acceso a Presupuesto" })).toBeVisible();
  });
});
