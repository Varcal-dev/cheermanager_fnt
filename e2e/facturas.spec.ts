import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const factura = (id: number) => ({
  id, numeroFactura: `FAC-${id}`, descripcion: "Mensualidad", total: 100_000, anulada: false, totalPagado: 0,
  saldoPendiente: 100_000, estadoCuenta: "PENDIENTE", fechaEmision: "2026-06-01", persona: { id, nombre: "Ana", apellidos: "Prueba" },
});
const pagina = (contenido: unknown[], total: number, paginas: number, pag = 0) =>
  ({ contenido, pagina: pag, tamano: 20, totalElementos: total, totalPaginas: paginas });

test.describe("Pantalla de Facturas", () => {
  test("pasar a la página siguiente nada más abrir no se deshace solo al vencer la espera de la búsqueda", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_factura"] });
    api.responder("GET", "/api/facturas/resumen-cartera", { facturasEnMora: 0, totalEnMora: 0 });
    api.responder("GET", "/api/facturas/pagina", (p) =>
      p.parametros.pagina === "1"
        ? pagina([factura(21)], 45, 3, 1)
        : pagina([factura(1), factura(2)], 45, 3, 0),
    );

    // Reloj controlado: el temporizador de 400 ms de la búsqueda NO corre solo, así que el clic ocurre siempre ANTES de que
    // venza (sin depender de la velocidad del equipo), y luego lo hacemos vencer. Antes de la corrección esto devolvía
    // la pantalla a la página 1.
    await page.clock.install();
    await page.goto("/facturas");
    await expect(page.getByText("FAC-1").first()).toBeVisible();

    await page.getByRole("button", { name: /Siguiente/ }).click();
    await expect(page.getByText("FAC-21").first()).toBeVisible();

    await page.clock.runFor(1_000); // vence la espera de 400 ms
    await expect(page.getByText("FAC-21").first()).toBeVisible();
    expect(api.llamadas("GET", "/api/facturas/pagina").at(-1)?.parametros.pagina).toBe("1");
  });
});
