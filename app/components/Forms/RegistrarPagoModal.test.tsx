import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RegistrarPagoModal from "@/app/components/Forms/RegistrarPagoModal";
import type { FacturaConSaldo } from "@/app/lib/facturas-pagos";

// Registrar un pago es el flujo de dinero más delicado de la app. Estas pruebas cubren sus reglas (campos obligatorios,
// saldo, pago parcial) y que cada solicitud lleve una clave de idempotencia: reintentar tras un error NO debe crear un
// segundo pago (la clave se reutiliza), y un pago nuevo o un modal reabierto usan una clave nueva.
const h = vi.hoisted(() => ({
  registrarPago: vi.fn(),
  tipos: vi.fn(),
  metodos: vi.fn(),
  toastOk: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("react-toastify", () => ({ toast: { error: h.toastError, success: h.toastOk, info: vi.fn(), warning: vi.fn() } }));
vi.mock("@/app/lib/facturas-pagos", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("@/app/lib/facturas-pagos")>()),
  registrarPago: h.registrarPago,
  obtenerTiposPago: h.tipos,
  obtenerMetodosPago: h.metodos,
}));

// Select de Radix no se puede manejar bien en jsdom: se sustituye por botones "option" que llaman a onValueChange.
vi.mock("@/components/ui/select", async () => {
  const React = await import("react");
  type Contexto = { value?: string; onValueChange?: (v: string) => void; disabled?: boolean };
  const Ctx = React.createContext<Contexto>({});
  return {
    Select: ({ value, onValueChange, disabled, children }: Contexto & { children: React.ReactNode }) => (
      <Ctx.Provider value={{ value, onValueChange, disabled }}>
        <div>{children}</div>
      </Ctx.Provider>
    ),
    SelectTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    SelectValue: ({ placeholder }: { placeholder?: string }) => <span>{placeholder}</span>,
    SelectContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => {
      const c = React.useContext(Ctx);
      return (
        <button type="button" role="option" aria-selected={c.value === value} disabled={c.disabled} onClick={() => c.onValueChange?.(value)}>
          {children}
        </button>
      );
    },
  };
});

const factura = (id: number, saldo: number, extra: object = {}) =>
  ({
    id,
    numeroFactura: `F-000${id}`,
    persona: { nombre: "Ana", apellidos: "Pérez" },
    total: saldo,
    saldoPendiente: saldo,
    totalPagado: 0,
    estadoCuenta: "PENDIENTE",
    periodo: "2026-12",
    ...extra,
  }) as unknown as FacturaConSaldo;

const MENSUAL = factura(5, 100_000);
const TIPOS = [{ id: 1, tipo: "Mensualidad" }, { id: 2, tipo: "Inscripción" }, { id: 3, tipo: "Producto de tienda" }];
const METODOS = [{ id: 10, metodo: "Efectivo" }, { id: 11, metodo: "Transferencia" }];

type Props = Partial<React.ComponentProps<typeof RegistrarPagoModal>>;
const ui = (p: Props = {}) => (
  <RegistrarPagoModal open onOpenChange={p.onOpenChange ?? vi.fn()} facturas={p.facturas ?? [MENSUAL]}
    facturaPreseleccionada={"facturaPreseleccionada" in p ? p.facturaPreseleccionada : MENSUAL}
    onPagoRegistrado={p.onPagoRegistrado ?? vi.fn()} />
);

/** Espera a que carguen los catálogos y elige el método de pago. */
async function elegirMetodo(nombre: RegExp = /Efectivo/) {
  await userEvent.click(await screen.findByRole("option", { name: nombre }));
}
const guardar = () => screen.getByRole("button", { name: /Guardar pago|Guardando/ });
const campoMonto = () => screen.getByRole("spinbutton") as HTMLInputElement;

beforeEach(() => {
  [h.registrarPago, h.tipos, h.metodos, h.toastOk, h.toastError].forEach((f) => f.mockReset());
  // Cada llamada devuelve listas NUEVAS, como una respuesta HTTP real (no la misma referencia).
  h.tipos.mockImplementation(async () => TIPOS.map((t) => ({ ...t })));
  h.metodos.mockImplementation(async () => METODOS.map((m) => ({ ...m })));
  h.registrarPago.mockResolvedValue({ id: 99 });
});

describe("RegistrarPagoModal: datos y reglas", () => {
  it("con la factura preseleccionada muestra el saldo, prellena el monto y fija el tipo según el motivo", async () => {
    render(ui());
    expect(await screen.findByText(/Saldo pendiente de esta factura/)).toBeInTheDocument();
    await waitFor(() => expect(campoMonto().value).toBe("100000"));
    const mensualidad = await screen.findByRole("option", { name: "Mensualidad" });
    await waitFor(() => expect(mensualidad).toHaveAttribute("aria-selected", "true"));
    expect(mensualidad).toBeDisabled(); // el tipo lo fija la factura (periodo → mensualidad)
    expect(screen.getByText(/Según el motivo de la factura/)).toBeInTheDocument();
  });

  it("no guarda si falta un campo obligatorio (el método de pago)", async () => {
    render(ui());
    await screen.findByRole("option", { name: /Efectivo/ });
    await userEvent.click(guardar());
    expect(h.toastError).toHaveBeenCalledWith("Completa todos los campos antes de guardar");
    expect(h.registrarPago).not.toHaveBeenCalled();
  });

  it("un monto de cero o negativo se rechaza", async () => {
    render(ui());
    await elegirMetodo();
    await userEvent.clear(campoMonto());
    await userEvent.type(campoMonto(), "0");
    await userEvent.click(guardar());
    expect(h.toastError).toHaveBeenCalledWith("El monto debe ser mayor a cero");
    expect(h.registrarPago).not.toHaveBeenCalled();
  });

  it("un monto mayor al saldo avisa y bloquea el botón", async () => {
    render(ui());
    await elegirMetodo();
    await userEvent.clear(campoMonto());
    await userEvent.type(campoMonto(), "150000");
    expect(screen.getByText(/El monto supera el saldo pendiente/)).toBeInTheDocument();
    expect(guardar()).toBeDisabled();
    expect(h.registrarPago).not.toHaveBeenCalled();
  });

  it("un pago parcial indica el saldo que quedará y se registra con ese monto", async () => {
    render(ui());
    await elegirMetodo();
    await userEvent.clear(campoMonto());
    await userEvent.type(campoMonto(), "40000");
    expect(screen.getByText(/Pago parcial: quedará un saldo de/)).toBeInTheDocument();
    await userEvent.click(guardar());
    await waitFor(() => expect(h.registrarPago).toHaveBeenCalledTimes(1));
    expect(h.registrarPago.mock.calls[0][0]).toMatchObject({ facturaId: 5, monto: 40_000 });
  });

  it("'Pagar saldo completo' devuelve el monto al saldo", async () => {
    render(ui());
    await elegirMetodo();
    await userEvent.clear(campoMonto());
    await userEvent.type(campoMonto(), "1000");
    await userEvent.click(screen.getByRole("button", { name: "Pagar saldo completo" }));
    expect(campoMonto().value).toBe("100000");
  });

  it("sin factura preseleccionada, elegirla de la lista prellena monto y tipo", async () => {
    const otra = factura(7, 30_000, { periodo: null, concepto: "INSCRIPCION" });
    render(ui({ facturas: [MENSUAL, otra], facturaPreseleccionada: null }));
    await userEvent.click(await screen.findByRole("option", { name: /F-0007/ }));
    expect(campoMonto().value).toBe("30000");
    const inscripcion = screen.getByRole("option", { name: "Inscripción" });
    await waitFor(() => expect(inscripcion).toHaveAttribute("aria-selected", "true"));
  });

  it("avisa si no se pudieron cargar los catálogos", async () => {
    h.tipos.mockRejectedValue(new Error("sin red"));
    h.metodos.mockRejectedValue(new Error("sin red"));
    render(ui());
    await waitFor(() => expect(h.toastError).toHaveBeenCalledWith("No se pudieron cargar los tipos de pago"));
    expect(h.toastError).toHaveBeenCalledWith("No se pudieron cargar los métodos de pago");
  });

  it("Cancelar cierra el modal sin registrar nada", async () => {
    const onOpenChange = vi.fn();
    render(ui({ onOpenChange }));
    await userEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(h.registrarPago).not.toHaveBeenCalled();
  });
});

describe("RegistrarPagoModal: registro e idempotencia", () => {
  it("registra con los datos elegidos, avisa y cierra", async () => {
    const onPagoRegistrado = vi.fn();
    const onOpenChange = vi.fn();
    render(ui({ onPagoRegistrado, onOpenChange }));
    await elegirMetodo(/Transferencia/);
    await userEvent.click(guardar());

    await waitFor(() => expect(h.registrarPago).toHaveBeenCalledTimes(1));
    expect(h.registrarPago.mock.calls[0][0]).toMatchObject({
      facturaId: 5, tipoPagoId: 1, metodoPagoId: 11, estado: "Pagado", monto: 100_000,
    });
    expect(h.registrarPago.mock.calls[0][0].fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await waitFor(() => expect(h.toastOk).toHaveBeenCalledWith("Pago registrado correctamente"));
    expect(onPagoRegistrado).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("cada solicitud lleva una clave de idempotencia con el formato que acepta el servidor", async () => {
    render(ui());
    await elegirMetodo();
    await userEvent.click(guardar());
    await waitFor(() => expect(h.registrarPago).toHaveBeenCalledTimes(1));
    expect(h.registrarPago.mock.calls[0][0].claveIdempotencia).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });

  it("si el envío falla, el reintento REUTILIZA la misma clave (así un pago que sí se guardó no se duplica)", async () => {
    const sinRed = Object.assign(new Error("x"), { response: { data: { message: "El servidor no respondió" } } });
    h.registrarPago.mockRejectedValueOnce(sinRed).mockResolvedValueOnce({ id: 99 });
    render(ui());
    await elegirMetodo();

    await userEvent.click(guardar());
    await waitFor(() => expect(h.toastError).toHaveBeenCalledWith("El servidor no respondió"));
    await waitFor(() => expect(guardar()).not.toBeDisabled());
    await userEvent.click(guardar());
    await waitFor(() => expect(h.registrarPago).toHaveBeenCalledTimes(2));

    const [primera, segunda] = h.registrarPago.mock.calls.map((c) => c[0].claveIdempotencia);
    expect(primera).toBeTruthy();
    expect(segunda).toBe(primera);
  });

  it("tras un registro exitoso, el siguiente pago usa una clave NUEVA", async () => {
    render(ui());
    await elegirMetodo();
    await userEvent.click(guardar());
    await waitFor(() => expect(h.registrarPago).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(guardar()).not.toBeDisabled());
    await userEvent.click(guardar());
    await waitFor(() => expect(h.registrarPago).toHaveBeenCalledTimes(2));

    const [primera, segunda] = h.registrarPago.mock.calls.map((c) => c[0].claveIdempotencia);
    expect(segunda).not.toBe(primera);
  });

  it("al cerrar y volver a abrir el modal, la clave se renueva", async () => {
    h.registrarPago.mockRejectedValueOnce(new Error("fallo")).mockResolvedValueOnce({ id: 99 });
    const { rerender } = render(ui());
    await elegirMetodo();
    await userEvent.click(guardar());
    await waitFor(() => expect(h.registrarPago).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(guardar()).not.toBeDisabled());

    rerender(<RegistrarPagoModal open={false} onOpenChange={vi.fn()} facturas={[MENSUAL]} facturaPreseleccionada={MENSUAL} onPagoRegistrado={vi.fn()} />);
    rerender(ui());
    // Al reabrir se vuelven a cargar los catálogos y el tipo de pago se rellena cuando llegan: se espera a eso.
    await waitFor(() => expect(screen.getByRole("option", { name: "Mensualidad" })).toHaveAttribute("aria-selected", "true"));
    await elegirMetodo();
    await userEvent.click(guardar());
    await waitFor(() => expect(h.registrarPago).toHaveBeenCalledTimes(2));

    const [primera, segunda] = h.registrarPago.mock.calls.map((c) => c[0].claveIdempotencia);
    expect(segunda).not.toBe(primera);
  });

  it("mientras guarda, el botón se bloquea y un segundo clic no envía otro pago", async () => {
    let terminar: (v: unknown) => void = () => {};
    h.registrarPago.mockReturnValue(new Promise((resolver) => { terminar = resolver; }));
    render(ui());
    await elegirMetodo();

    await userEvent.click(guardar());
    await waitFor(() => expect(screen.getByRole("button", { name: /Guardando/ })).toBeDisabled());
    await userEvent.click(screen.getByRole("button", { name: /Guardando/ }));
    expect(h.registrarPago).toHaveBeenCalledTimes(1);

    terminar({ id: 99 });
    await waitFor(() => expect(h.toastOk).toHaveBeenCalled());
  });
});
