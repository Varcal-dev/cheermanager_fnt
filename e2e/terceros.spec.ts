import { expect, test } from "@playwright/test";
import { conSesion } from "./helpers/api";

const tercero = {
  id: 5, clase: "PROVEEDOR", tipoPersona: "JURIDICA", tipoDocumento: "NIT", numeroDocumento: "900123456", dv: "8",
  nombre: "Papelería Central SAS", factura: true, email: "ventas@papeleria.co", telefono: null, notas: null, personaId: null, activo: true,
};
const pagina = { contenido: [tercero], pagina: 0, tamano: 20, totalElementos: 1, totalPaginas: 1 };

test.describe("Terceros y soportes", () => {
  test("solo con ver_terceros se ve el listado, y sin gestionar_terceros no hay formulario", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_terceros"] });
    api.responder("GET", "/api/terceros", pagina);
    await page.goto("/terceros");
    await expect(page.getByText("Papelería Central SAS")).toBeVisible();
    await expect(page.getByText("NIT 900123456-8")).toBeVisible();
    await expect(page.getByRole("button", { name: "Crear tercero" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Desactivar" })).toHaveCount(0);
    expect(api.llamadas("GET", "/api/terceros")[0].parametros).toMatchObject({ activo: "true", pagina: "0", tamano: "20" });
  });

  test("crea un tercero con NIT y su dígito de verificación", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_terceros", "gestionar_terceros"] });
    api.responder("GET", "/api/terceros", { ...pagina, contenido: [] });
    api.responder("POST", "/api/terceros", tercero);
    await page.goto("/terceros");
    await page.getByLabel("Tipo de persona").click();
    await page.getByRole("option", { name: "Jurídica" }).click();
    await page.getByLabel("Número").fill("900123456");
    await page.getByLabel("DV").fill("8");
    await page.getByLabel("Nombre o razón social").fill("Papelería Central SAS");
    await page.getByRole("button", { name: "Crear tercero" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/terceros").length).toBe(1);
    expect(api.llamadas("POST", "/api/terceros")[0].cuerpo).toMatchObject({
      clase: "PROVEEDOR", tipoPersona: "JURIDICA", tipoDocumento: "NIT", numeroDocumento: "900123456", dv: "8", nombre: "Papelería Central SAS",
    });
  });

  test("soportes: lista, descarga con la sesión y retira con motivo; sin permisos no se ofrece subir ni retirar", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_terceros", "ver_soportes", "retirar_soportes"] });
    api.responder("GET", "/api/terceros", pagina);
    api.responder("GET", "/api/soportes", [
      { id: 11, entidadTipo: "TERCERO", entidadId: 5, nombreOriginal: "rut.pdf", tipoMime: "application/pdf", tamano: 2048, subidoEn: "2026-12-02T10:00:00", retirado: false, motivoRetiro: null },
      { id: 12, entidadTipo: "TERCERO", entidadId: 5, nombreOriginal: "viejo.png", tipoMime: "image/png", tamano: 1024, subidoEn: "2026-11-01T10:00:00", retirado: true, motivoRetiro: "Ilegible" },
    ]);
    api.responder("GET", "/api/soportes/11/descargar", { ok: true });
    api.responder("POST", "/api/soportes/11/retirar", { id: 11 });
    await page.goto("/terceros");
    await page.getByRole("button", { name: "Soportes" }).click();
    await expect(page.getByTestId("panel-soportes")).toContainText("rut.pdf");
    await expect(page.getByTestId("panel-soportes")).toContainText("Retirado: Ilegible");
    await expect(page.getByLabel("Archivo del soporte")).toHaveCount(0);

    const descarga = page.waitForEvent("download");
    await page.getByRole("button", { name: "Descargar" }).click();
    expect((await descarga).suggestedFilename()).toBe("rut.pdf");
    expect(api.llamadas("GET", "/api/soportes/11/descargar")).toHaveLength(1);

    const retirar = page.getByRole("button", { name: "Retirar" });
    await expect(retirar).toBeDisabled();
    await page.getByLabel("Motivo para retirar rut.pdf").fill("Documento equivocado");
    await retirar.click();
    await expect.poll(() => api.llamadas("POST", "/api/soportes/11/retirar").length).toBe(1);
    expect(api.llamadas("POST", "/api/soportes/11/retirar")[0].cuerpo).toEqual({ motivo: "Documento equivocado" });
  });

  test("el egreso envía tercero y categoría elegidos", async ({ page }) => {
    const api = await conSesion(page, { permisos: ["ver_tesoreria", "registrar_egreso", "ver_terceros"] });
    api.responder("GET", "/api/tesoreria/cuentas", [{ id: 1, nombre: "Caja general", tipo: "EFECTIVO", saldoInicial: 0, activa: true, saldo: 50_000 }]);
    api.responder("GET", "/api/tesoreria/metodos", []);
    api.responder("GET", "/api/tesoreria/movimientos", { contenido: [], pagina: 0, tamano: 20, totalElementos: 0, totalPaginas: 0 });
    api.responder("GET", "/api/categorias-gasto", [{ id: 9, nombre: "Material deportivo", padreId: null, codigoContable: null, activa: true }]);
    api.responder("GET", "/api/terceros", pagina);
    api.responder("POST", "/api/tesoreria/egresos", { movimientos: [], aviso: null });
    await page.goto("/tesoreria");
    await page.getByLabel("Cuenta del egreso").click();
    await page.getByRole("option", { name: "Caja general" }).click();
    await page.getByLabel("Monto (COP)").first().fill("30000");
    await page.getByLabel("Concepto").first().fill("Compra de cuerdas");
    await page.getByLabel("Categoría del egreso").click();
    await page.getByRole("option", { name: "Material deportivo" }).click();
    await page.getByLabel("Tercero del egreso").click();
    await page.getByRole("option", { name: "Papelería Central SAS" }).click();
    await page.getByRole("button", { name: "Registrar egreso" }).click();
    await expect.poll(() => api.llamadas("POST", "/api/tesoreria/egresos").length).toBe(1);
    expect(api.llamadas("POST", "/api/tesoreria/egresos")[0].cuerpo).toMatchObject({ cuentaId: 1, monto: 30000, terceroId: 5, categoriaId: 9 });
  });
});
