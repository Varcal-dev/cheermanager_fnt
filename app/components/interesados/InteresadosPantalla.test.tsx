import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InteresadosPantalla from "@/app/components/interesados/InteresadosPantalla";

// El interruptor "Aparecer en Únete": el club decide, por defecto no aparece.
const h = vi.hoisted(() => ({
  permisos: [] as string[],
  listar: vi.fn(),
  obtenerVisibilidad: vi.fn(),
  configurarVisibilidad: vi.fn(),
  toastOk: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/context/UserContext", () => ({ useUser: () => ({ permissions: h.permisos }) }));
vi.mock("react-toastify", () => ({ toast: { error: h.toastError, success: h.toastOk, info: vi.fn(), warning: vi.fn() } }));
vi.mock("@/app/lib/evaluaciones", () => ({ listarGrupos: () => Promise.resolve([]) }));
vi.mock("@/app/lib/interesados", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("@/app/lib/interesados")>()),
  listarInteresados: h.listar,
  obtenerVisibilidadUnete: h.obtenerVisibilidad,
  configurarVisibilidadUnete: h.configurarVisibilidad,
}));

const resumenVacio = {
  porEstado: { NUEVO: 0, CONTACTADO: 0, PRUEBA_AGENDADA: 0, ASISTIO: 0, EN_ESPERA: 0, INSCRITO: 0, DESCARTADO: 0 },
  enEspera: 0,
  items: [],
};

beforeEach(() => {
  h.permisos = ["ver_interesados", "gestionar_interesados"];
  h.listar.mockReset().mockResolvedValue(resumenVacio);
  h.obtenerVisibilidad.mockReset().mockResolvedValue(false);
  h.configurarVisibilidad.mockReset();
  h.toastOk.mockReset();
  h.toastError.mockReset();
});

describe("InteresadosPantalla: aparecer en Únete", () => {
  it("por defecto el club no aparece (interruptor apagado)", async () => {
    render(<InteresadosPantalla />);
    const interruptor = await screen.findByRole("switch");
    await waitFor(() => expect(interruptor).not.toBeDisabled());
    expect(interruptor).toHaveAttribute("aria-checked", "false");
  });

  it("el club lo activa y se guarda lo que eligió", async () => {
    h.configurarVisibilidad.mockResolvedValue(true);
    render(<InteresadosPantalla />);
    const interruptor = await screen.findByRole("switch");
    await waitFor(() => expect(interruptor).not.toBeDisabled());

    await userEvent.click(interruptor);

    await waitFor(() => expect(h.configurarVisibilidad).toHaveBeenCalledWith(true));
    await waitFor(() => expect(interruptor).toHaveAttribute("aria-checked", "true"));
    expect(h.toastOk).toHaveBeenCalledWith("Tu club ahora aparece en Únete");
  });

  it("si ya aparece, puede retirarse", async () => {
    h.obtenerVisibilidad.mockResolvedValue(true);
    h.configurarVisibilidad.mockResolvedValue(false);
    render(<InteresadosPantalla />);
    const interruptor = await screen.findByRole("switch");
    await waitFor(() => expect(interruptor).toHaveAttribute("aria-checked", "true"));

    await userEvent.click(interruptor);

    await waitFor(() => expect(h.configurarVisibilidad).toHaveBeenCalledWith(false));
    await waitFor(() => expect(interruptor).toHaveAttribute("aria-checked", "false"));
    expect(h.toastOk).toHaveBeenCalledWith("Tu club ya no aparece en Únete");
  });

  it("si el servidor falla, el interruptor no cambia y se avisa", async () => {
    h.configurarVisibilidad.mockRejectedValue(new Error("sin red"));
    render(<InteresadosPantalla />);
    const interruptor = await screen.findByRole("switch");
    await waitFor(() => expect(interruptor).not.toBeDisabled());

    await userEvent.click(interruptor);

    await waitFor(() => expect(h.toastError).toHaveBeenCalled());
    expect(interruptor).toHaveAttribute("aria-checked", "false");
  });

  it("quien solo puede ver las pre-inscripciones no puede cambiarlo", async () => {
    h.permisos = ["ver_interesados"];
    render(<InteresadosPantalla />);
    const interruptor = await screen.findByRole("switch");
    expect(interruptor).toBeDisabled();
    expect(screen.getByText(/Solo quien gestiona las pre-inscripciones/)).toBeInTheDocument();
  });
});
