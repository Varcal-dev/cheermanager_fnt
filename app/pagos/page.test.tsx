import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PagosPage from "@/app/pagos/page";

// La pantalla de Pagos pagina en el servidor (PERF-01): estas pruebas fijan lo que pide a la API y lo que muestra.
const h = vi.hoisted(() => ({
  permisos: [] as string[],
  conSaldo: vi.fn(),
  resumen: vi.fn(),
  pagosPagina: vi.fn(),
  toastError: vi.fn(),
  toastWarning: vi.fn(),
  toastSuccess: vi.fn(),
  anular: vi.fn(),
  quitar: vi.fn(),
}));

vi.mock("@/context/UserContext", () => ({ useUser: () => ({ permissions: h.permisos }) }));
vi.mock("react-toastify", () => ({
  toast: { error: h.toastError, success: h.toastSuccess, info: vi.fn(), warning: h.toastWarning },
}));
vi.mock("@/app/components/Forms/RegistrarPagoModal", () => ({ default: () => null }));
// Sustituto mínimo del diálogo de motivo: permite confirmar y ver si se abrió.
vi.mock("@/app/components/Forms/AnularDialog", () => ({
  default: ({ open, onConfirmar }: { open: boolean; onConfirmar: (m: string) => Promise<void> }) =>
    open ? (
      <button type="button" onClick={() => onConfirmar("Cobro duplicado").catch(() => {})}>
        CONFIRMAR MOTIVO
      </button>
    ) : null,
}));
vi.mock("@/app/components/pagos/RecordatoriosMoraCard", () => ({ default: () => <div>RECORDATORIOS</div> }));
vi.mock("@/app/lib/facturas-pagos", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("@/app/lib/facturas-pagos")>()),
  obtenerFacturasConSaldo: h.conSaldo,
  obtenerResumenPagos: h.resumen,
  obtenerPagosPagina: h.pagosPagina,
  anularPago: h.anular,
  quitarConciliacion: h.quitar,
}));

const factura = (id: number, nombre: string, saldo = 50_000) => ({
  id, numeroFactura: `F-${id}`, total: 100_000, anulada: false, totalPagado: 100_000 - saldo, saldoPendiente: saldo,
  estadoCuenta: "ABONO_PARCIAL", persona: { id, nombre, apellidos: "Prueba" },
});
const pago = (id: number, numero: string) => ({
  id, facturaId: id, numeroFactura: numero, totalFactura: 100_000, tipoPagoId: 1, tipoPago: "Mensualidad",
  metodoPagoId: 1, metodoPago: "Efectivo", fecha: "2026-06-10", estado: "Pagado", monto: 40_000, saldoPendienteFactura: 0,
});
const pagina = (contenido: unknown[], total: number, paginas: number, pag = 0) =>
  ({ contenido, pagina: pag, tamano: 20, totalElementos: total, totalPaginas: paginas });

const plano = (t: string | null) => (t ?? "").replace(/\s/g, " ");
// TablaResponsiva dibuja la tabla (escritorio) y las tarjetas (movil) a la vez: cada texto aparece dos veces.
const aparece = async (texto: string) => (await screen.findAllByText(texto)).length > 0;
const hay = (texto: string) => screen.queryAllByText(texto).length > 0;

beforeEach(() => {
  h.permisos = [];
  h.toastError.mockReset();
  h.toastWarning.mockReset();
  h.toastSuccess.mockReset();
  h.anular.mockReset().mockResolvedValue(undefined);
  h.quitar.mockReset().mockResolvedValue(undefined);
  h.resumen.mockReset().mockResolvedValue({ totalRecaudado: 1_500_000, totalPendiente: 275_000 });
  h.conSaldo.mockReset().mockResolvedValue(pagina([factura(1, "Ana"), factura(2, "Luis")], 2, 1));
  h.pagosPagina.mockReset().mockResolvedValue(pagina([pago(1, "F-101"), pago(2, "F-102")], 45, 3));
});

describe("Pantalla de Pagos", () => {
  it("al abrir pide la primera página (20 por página) y los totales al servidor, no las listas completas", async () => {
    render(<PagosPage />);
    expect(await aparece("F-101")).toBe(true);

    expect(h.pagosPagina).toHaveBeenCalledWith({ q: "", pagina: 0, tamano: 20 });
    expect(h.resumen).toHaveBeenCalledTimes(1);
    expect(h.conSaldo).toHaveBeenCalledTimes(1);
  });

  it("las tarjetas salen del resumen del servidor", async () => {
    render(<PagosPage />);
    await aparece("F-101");
    const cuerpo = plano(document.body.textContent);
    expect(cuerpo).toContain("1.500.000");
    expect(cuerpo).toContain("275.000");
  });

  it("el título de la cartera usa el total real que informa el servidor", async () => {
    h.conSaldo.mockResolvedValue(pagina([factura(1, "Ana")], 37, 1));
    render(<PagosPage />);
    expect(await screen.findByText(/Cartera pendiente \(37 facturas\)/)).toBeInTheDocument();
  });

  it("avisa cuando la lista de facturas con saldo se truncó por el tope del servidor", async () => {
    h.conSaldo.mockResolvedValue(pagina([factura(1, "Ana")], 600, 1));
    render(<PagosPage />);
    expect(await screen.findByText(/Se muestran las 1 facturas con saldo más recientes de 600/)).toBeInTheDocument();
  });

  it("muestra el rango y la página actual", async () => {
    render(<PagosPage />);
    expect(await screen.findByText(/Mostrando 1–20 de 45 pagos/)).toBeInTheDocument();
    expect(screen.getByText("Página 1 de 3")).toBeInTheDocument();
  });

  it("'Siguiente' pide la página siguiente; 'Anterior' vuelve y está desactivado en la primera", async () => {
    const usuario = userEvent.setup();
    render(<PagosPage />);
    await aparece("F-101");

    expect(screen.getByRole("button", { name: /Anterior/ })).toBeDisabled();
    h.pagosPagina.mockResolvedValue(pagina([pago(21, "F-121")], 45, 3, 1));
    await usuario.click(screen.getByRole("button", { name: /Siguiente/ }));

    expect(await aparece("F-121")).toBe(true);
    expect(h.pagosPagina).toHaveBeenLastCalledWith({ q: "", pagina: 1, tamano: 20 });
    expect(screen.getByText(/Mostrando 21–40 de 45 pagos/)).toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: /Anterior/ }));
    await waitFor(() => expect(h.pagosPagina).toHaveBeenLastCalledWith({ q: "", pagina: 0, tamano: 20 }));
  });

  it("pasar a la página siguiente nada más abrir NO se deshace solo cuando vence la espera de la búsqueda", async () => {
    const usuario = userEvent.setup();
    render(<PagosPage />);
    await aparece("F-101");

    h.pagosPagina.mockResolvedValue(pagina([pago(21, "F-121")], 45, 3, 1));
    await usuario.click(screen.getByRole("button", { name: /Siguiente/ }));
    expect(await aparece("F-121")).toBe(true);

    await new Promise((r) => setTimeout(r, 700)); // vence la espera de 400 ms de la búsqueda
    expect(h.pagosPagina).toHaveBeenLastCalledWith({ q: "", pagina: 1, tamano: 20 });
    expect(screen.getByText(/Mostrando 21–40 de 45 pagos/)).toBeInTheDocument();
  });

  it("en la última página 'Siguiente' está desactivado", async () => {
    h.pagosPagina.mockResolvedValue(pagina([pago(1, "F-101")], 1, 1));
    render(<PagosPage />);
    await aparece("F-101");
    expect(screen.getByRole("button", { name: /Siguiente/ })).toBeDisabled();
  });

  it("buscar espera a que dejes de escribir y consulta UNA vez al servidor, volviendo a la página 1", async () => {
    const usuario = userEvent.setup();
    render(<PagosPage />);
    await aparece("F-101");
    h.pagosPagina.mockClear();

    await usuario.type(screen.getByPlaceholderText(/Buscar por número de factura/), "ana");

    await waitFor(() => expect(h.pagosPagina).toHaveBeenCalledWith({ q: "ana", pagina: 0, tamano: 20 }));
    const busquedas = h.pagosPagina.mock.calls.map((c) => c[0].q).filter((q: string) => q !== "");
    expect(busquedas).toEqual(["ana"]); // nada de "a" ni "an"
  });

  it("la búsqueda también filtra al instante las facturas con saldo (lista acotada, en el navegador)", async () => {
    const usuario = userEvent.setup();
    render(<PagosPage />);
    await aparece("Ana Prueba");
    expect(hay("Luis Prueba")).toBe(true);

    await usuario.type(screen.getByPlaceholderText(/Buscar por número de factura/), "luis");

    await waitFor(() => expect(hay("Ana Prueba")).toBe(false));
    expect(hay("Luis Prueba")).toBe(true);
  });

  it("sin pagos: mensaje distinto si hubo búsqueda o no", async () => {
    h.pagosPagina.mockResolvedValue(pagina([], 0, 0));
    const usuario = userEvent.setup();
    render(<PagosPage />);
    expect(await screen.findByText("No hay pagos registrados todavía")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Siguiente/ })).not.toBeInTheDocument();

    await usuario.type(screen.getByPlaceholderText(/Buscar por número de factura/), "zzz");
    expect(await screen.findByText("Ningún pago coincide con la búsqueda")).toBeInTheDocument();
  });

  it("si falla el resumen avisa y muestra $ 0 en las tarjetas, sin romper la pantalla", async () => {
    h.resumen.mockRejectedValue(new Error("falló"));
    render(<PagosPage />);
    await aparece("F-101");
    expect(h.toastError).toHaveBeenCalledWith("No se pudieron cargar los totales de pagos");
    expect(plano(document.body.textContent)).toMatch(/\$ ?0/);
  });

  it("si falla el historial avisa con el mensaje del servidor", async () => {
    h.pagosPagina.mockRejectedValue({ response: { data: { message: "Sin permiso para ver pagos" } } });
    render(<PagosPage />);
    await waitFor(() => expect(h.toastError).toHaveBeenCalledWith("Sin permiso para ver pagos"));
  });

  it("el acceso a recordatorios de mora depende del permiso", async () => {
    const { unmount } = render(<PagosPage />);
    await aparece("F-101");
    expect(screen.queryByText("RECORDATORIOS")).not.toBeInTheDocument();
    unmount();

    h.permisos = ["gestionar_recordatorios_mora"];
    render(<PagosPage />);
    expect(await screen.findByText("RECORDATORIOS")).toBeInTheDocument();
  });

  it("'Marcar pagado' aparece en pagos Pendiente y Vencido, no en Pagado ni en Anulado", async () => {
    for (const [estado, visible] of [["Pendiente", true], ["Vencido", true], ["Pagado", false], ["Anulado", false]] as const) {
      h.pagosPagina.mockResolvedValue(pagina([{ ...pago(1, "F-101"), estado }], 1, 1));
      const { unmount } = render(<PagosPage />);
      await aparece("F-101");
      expect(screen.queryAllByRole("button", { name: /Marcar pagado/ }).length > 0, estado).toBe(visible);
      unmount();
    }
  });

  it("solo quien tiene 'anular_pago' ve el botón Anular en el historial", async () => {
    const { unmount } = render(<PagosPage />);
    await aparece("F-101");
    expect(screen.queryAllByRole("button", { name: /Anular/ })).toHaveLength(0);
    unmount();

    h.permisos = ["anular_pago"];
    render(<PagosPage />);
    await aparece("F-101");
    expect(screen.queryAllByRole("button", { name: /Anular/ }).length).toBeGreaterThan(0);
  });
});

describe("Pagos conciliados (F0-2)", () => {
  const conciliado = { ...pago(1, "F-101"), metodoPago: "Transferencia", conciliado: true };
  const boton = (nombre: RegExp) => screen.queryAllByRole("button", { name: nombre });

  beforeEach(() => h.pagosPagina.mockResolvedValue(pagina([conciliado], 1, 1)));

  it("muestra la etiqueta 'Conciliado' solo en los pagos conciliados", async () => {
    const { unmount } = render(<PagosPage />);
    expect(await aparece("Conciliado")).toBe(true);
    unmount();

    h.pagosPagina.mockResolvedValue(pagina([pago(2, "F-102")], 1, 1));
    render(<PagosPage />);
    await aparece("F-102");
    expect(hay("Conciliado")).toBe(false);
  });

  it("'Quitar conciliación' depende del permiso conciliar_pagos, no del de anular", async () => {
    h.permisos = ["anular_pago"];
    const { unmount } = render(<PagosPage />);
    await aparece("F-101");
    expect(boton(/Quitar conciliación/)).toHaveLength(0);
    unmount();

    h.permisos = ["conciliar_pagos"];
    render(<PagosPage />);
    await aparece("F-101");
    expect(boton(/Quitar conciliación/).length).toBeGreaterThan(0);
  });

  it("no aparece en un pago sin conciliar", async () => {
    h.permisos = ["conciliar_pagos"];
    h.pagosPagina.mockResolvedValue(pagina([pago(2, "F-102")], 1, 1));
    render(<PagosPage />);
    await aparece("F-102");
    expect(boton(/Quitar conciliación/)).toHaveLength(0);
  });

  it("'Anular' sobre un conciliado avisa qué hacer y no pide el motivo", async () => {
    const usuario = userEvent.setup();
    h.permisos = ["anular_pago", "conciliar_pagos"];
    render(<PagosPage />);
    await aparece("F-101");

    await usuario.click(boton(/^Anular/)[0]);

    expect(h.toastWarning).toHaveBeenCalledWith(expect.stringContaining("Primero usa «Quitar conciliación»"));
    expect(screen.queryByText("CONFIRMAR MOTIVO")).not.toBeInTheDocument();
    expect(h.anular).not.toHaveBeenCalled();
  });

  it("sin permiso para conciliar, el aviso dice a quién pedírselo", async () => {
    const usuario = userEvent.setup();
    h.permisos = ["anular_pago"];
    render(<PagosPage />);
    await aparece("F-101");

    await usuario.click(boton(/^Anular/)[0]);

    expect(h.toastWarning).toHaveBeenCalledWith(expect.stringContaining("Pide a quien tenga el permiso «conciliar pagos»"));
  });

  it("pide confirmación; al confirmar quita la conciliación, avisa y recarga el historial", async () => {
    const usuario = userEvent.setup();
    h.permisos = ["conciliar_pagos"];
    render(<PagosPage />);
    await aparece("F-101");

    await usuario.click(boton(/Quitar conciliación/)[0]);
    const dialogo = await screen.findByRole("alertdialog");
    expect(h.quitar).not.toHaveBeenCalled();
    h.pagosPagina.mockClear().mockResolvedValue(pagina([{ ...conciliado, conciliado: false }], 1, 1));

    await usuario.click(within(dialogo).getByRole("button", { name: "Quitar conciliación" }));

    await waitFor(() => expect(h.quitar).toHaveBeenCalledWith(1));
    expect(h.toastSuccess).toHaveBeenCalledWith(expect.stringContaining("F-101"));
    await waitFor(() => expect(hay("Conciliado")).toBe(false));
    expect(h.pagosPagina).toHaveBeenCalledTimes(1);
  });

  it("cancelar no quita nada", async () => {
    const usuario = userEvent.setup();
    h.permisos = ["conciliar_pagos"];
    render(<PagosPage />);
    await aparece("F-101");

    await usuario.click(boton(/Quitar conciliación/)[0]);
    await usuario.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(h.quitar).not.toHaveBeenCalled();
  });

  it("si el servidor rechaza la anulación (se concilió en otra sesión) muestra su mensaje y recarga", async () => {
    const usuario = userEvent.setup();
    h.permisos = ["anular_pago"];
    h.pagosPagina.mockResolvedValue(pagina([pago(1, "F-101")], 1, 1));
    h.anular.mockRejectedValue({ response: { data: { message: "El pago #1 está conciliado con el banco" } } });
    render(<PagosPage />);
    await aparece("F-101");

    await usuario.click(boton(/^Anular/)[0]);
    h.pagosPagina.mockClear().mockResolvedValue(pagina([conciliado], 1, 1));
    await usuario.click(await screen.findByRole("button", { name: "CONFIRMAR MOTIVO" }));

    await waitFor(() => expect(h.toastError).toHaveBeenCalledWith("El pago #1 está conciliado con el banco"));
    expect(await aparece("Conciliado")).toBe(true);
  });
});
