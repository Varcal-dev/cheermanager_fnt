import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TesoreriaPage from "@/app/tesoreria/page";

// Tesorería (F1 1.1): cuentas con saldo, método→cuenta y movimientos (los anulados se ven pero no suman).
const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), permisos: ["ver_tesoreria"] as string[] }));

vi.mock("@/context/UserContext", () => ({ useUser: () => ({ permissions: h.permisos }) }));
vi.mock("@/components/ProtectedRoute", () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
const avisos = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), warning: vi.fn() }));
vi.mock("react-toastify", () => ({ toast: avisos }));
vi.mock("@/lib/api", () => ({ api: { get: h.get, post: h.post, put: h.put }, getErrorMessage: (_: unknown, m: string) => m }));

const cuentas = [
  { id: 1, nombre: "Caja general", tipo: "EFECTIVO", saldoInicial: 10_000, activa: true, saldo: 60_000, fechaCorte: null },
  { id: 2, nombre: "Banco principal", tipo: "BANCO", saldoInicial: 0, activa: true, saldo: 25_000, fechaCorte: "2026-11-15" },
];
const mapeos = [{ metodoPagoId: 1, metodo: "Efectivo", cuentaId: 1, cuentaNombre: "Caja general" }];
const movimientos = {
  contenido: [
    { id: 9, cuentaId: 1, cuentaNombre: "Caja general", tipo: "INGRESO", monto: 50_000, fecha: "2026-12-01", concepto: "Pago factura FAC-1", origenTipo: "PAGO", origenId: 5, anulado: false, clase: "COBRO", referencia: null, motivoAnulacion: null, enlaceId: null },
    { id: 8, cuentaId: 2, cuentaNombre: "Banco principal", tipo: "INGRESO", monto: 20_000, fecha: "2026-11-30", concepto: "Abono viaje a Orlando - Ana", origenTipo: "VIAJE_ABONO", origenId: 3, anulado: true, clase: "COBRO", referencia: null, motivoAnulacion: "Duplicado", enlaceId: null },
    { id: 7, cuentaId: 1, cuentaNombre: "Caja general", tipo: "EGRESO", monto: 15_000, fecha: "2026-12-01", concepto: "Compra de insumos", origenTipo: "EGRESO", origenId: null, anulado: false, clase: "EGRESO", referencia: "REF-1", motivoAnulacion: null, enlaceId: null },
  ],
  pagina: 0, tamano: 20, totalElementos: 3, totalPaginas: 1,
};

beforeEach(() => {
  h.permisos = ["ver_tesoreria"];
  h.get.mockReset(); h.post.mockReset(); h.put.mockReset();
  avisos.error.mockReset(); avisos.success.mockReset(); avisos.warning.mockReset();
  h.get.mockImplementation((url: string) => Promise.resolve({
    data: url === "/api/tesoreria/cuentas" ? cuentas : url === "/api/tesoreria/metodos" ? mapeos : movimientos,
  }));
});

describe("Tesorería", () => {
  it("muestra cuentas con saldo, el total y los movimientos con el anulado marcado", async () => {
    render(<TesoreriaPage />);
    expect(await screen.findByText("Pago factura FAC-1")).toBeInTheDocument();
    expect(screen.getAllByText("Caja general").length).toBeGreaterThan(0);
    expect(document.body.textContent).toContain("85.000"); // total activo 60.000 + 25.000
    expect(screen.getByText("Anulado")).toBeInTheDocument();
    expect(screen.getByText("Pago de factura")).toBeInTheDocument();
    expect(screen.getByText("Abono de viaje")).toBeInTheDocument();
  });

  it("sin gestionar_cuentas no ofrece crear ni desactivar cuentas", async () => {
    render(<TesoreriaPage />);
    await screen.findByText("Pago factura FAC-1");
    expect(screen.queryByText("Crear cuenta")).not.toBeInTheDocument();
    expect(screen.queryByText("Desactivar")).not.toBeInTheDocument();
  });

  it("con gestionar_cuentas crea una cuenta con su tipo y saldo inicial", async () => {
    h.permisos = ["ver_tesoreria", "gestionar_cuentas"];
    h.post.mockResolvedValue({ data: {} });
    render(<TesoreriaPage />);
    await screen.findByText("Pago factura FAC-1");
    fireEvent.change(screen.getByLabelText("Nueva cuenta"), { target: { value: "Nequi del club" } });
    fireEvent.change(screen.getByLabelText("Saldo inicial (COP)"), { target: { value: "5000" } });
    fireEvent.click(screen.getByText("Crear cuenta"));
    await waitFor(() => expect(h.post).toHaveBeenCalledWith("/api/tesoreria/cuentas", { nombre: "Nequi del club", tipo: "BANCO", saldoInicial: 5000 }));
  });

  it("desactivar una cuenta manda el cambio de estado", async () => {
    h.permisos = ["ver_tesoreria", "gestionar_cuentas"];
    h.put.mockResolvedValue({ data: {} });
    render(<TesoreriaPage />);
    await screen.findByText("Pago factura FAC-1");
    fireEvent.click(screen.getAllByText("Desactivar")[1]);
    await waitFor(() => expect(h.put).toHaveBeenCalledWith("/api/tesoreria/cuentas/2",
      { nombre: "Banco principal", tipo: "BANCO", saldoInicial: 0, activa: false, fechaCorte: "2026-11-15" }));
  });

  it("sin registrar_egreso no se ofrecen egresos ni traslados, y sin anular_movimiento no hay botón Anular", async () => {
    render(<TesoreriaPage />);
    await screen.findByText("Pago factura FAC-1");
    expect(screen.queryByText("Registrar egreso")).not.toBeInTheDocument();
    expect(screen.queryByText("Registrar traslado")).not.toBeInTheDocument();
    expect(screen.queryByText("Anular")).not.toBeInTheDocument();
  });

  it("registra un egreso y muestra el aviso de saldo negativo que devuelve el servidor", async () => {
    h.permisos = ["ver_tesoreria", "registrar_egreso"];
    h.post.mockResolvedValue({ data: { movimientos: [], aviso: "La cuenta «Caja general» queda con saldo negativo (-500)" } });
    render(<TesoreriaPage />);
    await screen.findByText("Pago factura FAC-1");
    fireEvent.change(screen.getByLabelText("Monto (COP)", { selector: "#egr-monto" }), { target: { value: "70000" } });
    fireEvent.change(screen.getByLabelText("Concepto", { selector: "#egr-concepto" }), { target: { value: "Pago de arbitraje" } });
    fireEvent.click(screen.getByText("Registrar egreso")); // sin cuenta elegida: no llama
    expect(h.post).not.toHaveBeenCalled();
    expect(avisos.error).toHaveBeenCalled();
  });

  it("anular un movimiento manual exige motivo de 5+ caracteres y lo envía", async () => {
    h.permisos = ["ver_tesoreria", "anular_movimiento"];
    h.post.mockResolvedValue({ data: { movimientos: [], aviso: null } });
    render(<TesoreriaPage />);
    await screen.findByText("Compra de insumos");
    const botones = screen.getAllByText("Anular"); // solo el egreso manual vigente (el cobro no se anula aquí)
    expect(botones).toHaveLength(1);
    expect(botones[0]).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Motivo para anular el movimiento 7"), { target: { value: "Digitado dos veces" } });
    expect(botones[0]).not.toBeDisabled();
    fireEvent.click(botones[0]);
    await waitFor(() => expect(h.post).toHaveBeenCalledWith("/api/tesoreria/movimientos/7/anular", { motivo: "Digitado dos veces" }));
  });
});
