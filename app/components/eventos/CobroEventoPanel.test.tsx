import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const get = vi.fn();
const post = vi.fn();
vi.mock("@/lib/api", () => ({
  api: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
  getErrorMessage: (_e: unknown, f: string) => f,
}));
vi.mock("react-toastify", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import CobroEventoPanel from "./CobroEventoPanel";

describe("CobroEventoPanel", () => {
  beforeEach(() => {
    get.mockReset().mockResolvedValue({ data: [{ grupoEntrenamientoId: 1, grupoNombre: "Senior", id: 1 }] });
    post.mockReset().mockResolvedValue({
      data: {
        simulacion: true, eventoId: 7, eventoNombre: "Nacional", montoPorDeportista: 50000, totalACobrar: 2,
        valorTotal: 90000, yaCobrados: 0,
        cobrados: [
          { personaId: 1, nombre: "Ana Prueba", grupo: "Senior", numeroFactura: null, motivo: null, monto: 40000, convenio: "Acme (20%)" },
          { personaId: 2, nombre: "Cata Prueba", grupo: "Senior", numeroFactura: null, motivo: null, monto: 50000, convenio: null },
        ],
        omitidos: [],
      },
    });
  });

  it("manda aplicarConvenio y muestra el valor con convenio de cada línea", async () => {
    render(<CobroEventoPanel eventoId={7} />);
    await waitFor(() => expect(screen.getByLabelText(/Valor por deportista/)).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/Valor por deportista/), { target: { value: "50000" } });
    fireEvent.click(screen.getByLabelText(/descuento de convenio/i));
    fireEvent.click(screen.getByRole("button", { name: /vista previa/i }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1]).toMatchObject({ aplicarConvenio: true, simular: true, monto: 50000 });
    await waitFor(() => expect(screen.getByText(/Convenio Acme/)).toBeInTheDocument());
    expect(screen.getByText(/40\.000/)).toBeInTheDocument();
  });
});
