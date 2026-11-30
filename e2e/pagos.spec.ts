import { expect, test } from "@playwright/test";
import { conSesion, type ApiSimulada } from "./helpers/api";

const pago = (id: number, numero: string) => ({
  id, facturaId: id, numeroFactura: numero, totalFactura: 100_000, tipoPagoId: 1, tipoPago: "Mensualidad",
  metodoPagoId: 1, metodoPago: "Efectivo", fecha: "2026-06-10", estado: "Pagado", monto: 40_000, saldoPendienteFactura: 0,
});
const pagina = (contenido: unknown[], total: number, paginas: number, pag = 0) =>
  ({ contenido, pagina: pag, tamano: 20, totalElementos: total, totalPaginas: paginas });
const factura = (id: number, nombre: string) => ({
  id, numeroFactura: `F-${id}`, total: 100_000, anulada: false, totalPagado: 50_000, saldoPendiente: 50_000,
  estadoCuenta: "ABONO_PARCIAL", persona: { id, nombre, apellidos: "Prueba" },
});

async function prepararPagos(page: Parameters<typeof conSesion>[0]): Promise<ApiSimulada> {
  const api = await conSesion(page, { permisos: ["ver_pago"] });
  api.responder("GET", "/api/pagos/resumen", { totalRecaudado: 1_500_000, totalPendiente: 275_000 });
  api.responder("GET", "/api/facturas/con-saldo", pagina([factura(1, "Ana"), factura(2, "Luis")], 2, 1));
  api.responder("GET", "/api/pagos/pagina", (p) =>
    p.parametros.pagina === "1"
      ? pagina([pago(21, "F-121")], 45, 3, 1)
      : pagina([pago(1, "F-101"), pago(2, "F-102")], 45, 3, 0),
  );
  return api;
}

test.describe("Pantalla de Pagos", () => {
  test("pide la primera página de 20 y los totales al servidor, no las listas completas", async ({ page }) => {
    const api = await prepararPagos(page);
    await page.goto("/pagos");

    await expect(page.getByText("F-101").first()).toBeVisible();
    expect(api.llamadas("GET", "/api/pagos/pagina")[0].parametros).toMatchObject({ pagina: "0", tamano: "20" });
    // Las rutas viejas que descargaban TODO el historial ya no se usan.
    expect(api.llamadas("GET", "/api/pagos")).toHaveLength(0);
    expect(api.llamadas("GET", "/api/facturas")).toHaveLength(0);
  });

  test("las tarjetas muestran los totales del servidor y el rango de la página", async ({ page }) => {
    await prepararPagos(page);
    await page.goto("/pagos");

    await expect(page.getByText(/1\.500\.000/)).toBeVisible();
    await expect(page.getByText(/275\.000/).first()).toBeVisible();
    await expect(page.getByText(/Mostrando 1–20 de 45 pagos/)).toBeVisible();
    await expect(page.getByText("Página 1 de 3")).toBeVisible();
  });

  test("'Siguiente' pide la página 1 al servidor y 'Anterior' vuelve", async ({ page }) => {
    const api = await prepararPagos(page);
    await page.goto("/pagos");
    await expect(page.getByText("F-101").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Anterior/ })).toBeDisabled();

    await page.getByRole("button", { name: /Siguiente/ }).click();

    await expect(page.getByText("F-121").first()).toBeVisible();
    expect(api.llamadas("GET", "/api/pagos/pagina").at(-1)?.parametros.pagina).toBe("1");
    await expect(page.getByText(/Mostrando 21–40 de 45 pagos/)).toBeVisible();

    await page.getByRole("button", { name: /Anterior/ }).click();
    await expect(page.getByText("F-101").first()).toBeVisible();
    expect(api.llamadas("GET", "/api/pagos/pagina").at(-1)?.parametros.pagina).toBe("0");
  });

  test("pasar a la página siguiente nada más abrir no se deshace solo al vencer la espera de la búsqueda", async ({ page }) => {
    const api = await prepararPagos(page);
    // Reloj controlado: el clic ocurre siempre antes de que venza el temporizador de 400 ms (ver e2e/facturas.spec.ts).
    await page.clock.install();
    await page.goto("/pagos");
    await expect(page.getByText("F-101").first()).toBeVisible();

    await page.getByRole("button", { name: /Siguiente/ }).click();
    await expect(page.getByText("F-121").first()).toBeVisible();

    await page.clock.runFor(1_000);
    await expect(page.getByText("F-121").first()).toBeVisible();
    expect(api.llamadas("GET", "/api/pagos/pagina").at(-1)?.parametros.pagina).toBe("1");
  });

  test("buscar espera a que dejes de escribir y hace UNA consulta con el texto completo", async ({ page }) => {
    const api = await prepararPagos(page);
    await page.goto("/pagos");
    await expect(page.getByText("F-101").first()).toBeVisible();
    const antes = api.llamadas("GET", "/api/pagos/pagina").length;

    await page.getByPlaceholder(/Buscar por número de factura/).pressSequentially("ana", { delay: 40 });

    await expect.poll(() => api.llamadas("GET", "/api/pagos/pagina").length).toBeGreaterThan(antes);
    const busquedas = api.llamadas("GET", "/api/pagos/pagina").map((p) => p.parametros.q).filter(Boolean);
    expect(busquedas).toEqual(["ana"]); // nada de "a" ni "an"
  });

  test("la búsqueda también filtra al instante las facturas con saldo", async ({ page }) => {
    await prepararPagos(page);
    await page.goto("/pagos");
    await expect(page.getByText("Ana Prueba").first()).toBeVisible();
    await expect(page.getByText("Luis Prueba").first()).toBeVisible();

    await page.getByPlaceholder(/Buscar por número de factura/).fill("luis");

    await expect(page.getByText("Ana Prueba")).toHaveCount(0);
    await expect(page.getByText("Luis Prueba").first()).toBeVisible();
  });

  test("si el servidor falla al cargar los totales, la pantalla sigue funcionando", async ({ page }) => {
    const api = await prepararPagos(page);
    api.responder("GET", "/api/pagos/resumen", { message: "Error interno" }, 500);
    await page.goto("/pagos");

    await expect(page.getByText("F-101").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pagos", exact: true })).toBeVisible();
  });
});

test.describe("Pagos conciliados", () => {
  test("anular exige quitar antes la conciliación, y después sí se puede", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_pago", "anular_pago", "conciliar_pagos"] });
    let conciliado = true;
    api.responder("GET", "/api/pagos/resumen", { totalRecaudado: 40_000, totalPendiente: 0 });
    api.responder("GET", "/api/facturas/con-saldo", pagina([], 0, 0));
    api.responder("GET", "/api/pagos/pagina", () =>
      pagina([{ ...pago(1, "F-101"), metodoPago: "Transferencia", conciliado }], 1, 1));
    api.responder("PATCH", "/api/pagos/1/quitar-conciliacion", () => {
      conciliado = false;
      return null;
    });
    await page.goto("/pagos");
    const tabla = page.getByRole("table");
    await expect(tabla.getByText("Conciliado")).toBeVisible();

    await tabla.getByRole("button", { name: "Anular" }).click();
    await expect(page.getByText(/Primero usa «Quitar conciliación»/)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await tabla.getByRole("button", { name: "Quitar conciliación" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Quitar conciliación" }).click();

    await expect(tabla.getByText("Conciliado")).toHaveCount(0);
    expect(api.llamadas("PATCH", "/api/pagos/1/quitar-conciliacion")).toHaveLength(1);
    await tabla.getByRole("button", { name: "Anular" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});

test.describe("Móvil", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("Pagos muestra tarjetas (no la tabla) y la barra de navegación inferior", async ({ page }) => {
    await prepararPagos(page);
    await page.goto("/pagos");

    // TablaResponsiva dibuja la tabla (oculta en móvil) y luego las tarjetas: la visible es la última aparición.
    await expect(page.getByText("F-101").last()).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);                                  // la tabla de escritorio está oculta
    await expect(page.getByRole("navigation", { name: "Navegación principal" })).toBeVisible();
  });
});

test.describe("Escritorio", () => {
  test.use({ viewport: { width: 1366, height: 800 } });

  test("Pagos muestra la tabla de escritorio", async ({ page }) => {
    await prepararPagos(page);
    await page.goto("/pagos");
    await expect(page.getByRole("table").first()).toBeVisible();
  });
});
