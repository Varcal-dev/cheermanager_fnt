import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ConvertirInteresadoDialog from "@/app/components/interesados/ConvertirInteresadoDialog";
import { partirNombre, type Interesado } from "@/app/lib/interesados";

const h = vi.hoisted(() => ({ convertir: vi.fn(), get: vi.fn(), ok: vi.fn(), error: vi.fn() }));
vi.mock("react-toastify", () => ({ toast: { error: h.error, success: h.ok, info: vi.fn(), warning: vi.fn() } }));
vi.mock("@/lib/api", async (orig) => ({ ...(await orig<typeof import("@/lib/api")>()), api: { get: h.get } }));
vi.mock("@/app/lib/interesados", async (orig) => ({
  ...(await orig<typeof import("@/app/lib/interesados")>()),
  convertirInteresado: h.convertir,
}));

const menor: Interesado = {
  id: 4, tipo: "INSCRIPCION", estado: "ASISTIO", contactoNombre: "Maria Lopez Perez", contactoCorreo: "m@x.com",
  contactoTelefono: "3001234567", deportistaNombre: "Sofia Camila Rojas Diaz", deportistaNacimiento: "2014-05-20", edad: 12,
  experiencia: null, mensaje: null, grupoId: null, fechaPrueba: null, notas: null, fechaCreacion: "2026-12-01T10:00:00",
  posicionEspera: null, deportistaId: null,
};

beforeEach(() => {
  // Radix Select en jsdom necesita estas APIs del puntero.
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  h.convertir.mockReset().mockResolvedValue({ interesadoId: 4, deportistaId: 9, acudienteVinculado: true });
  h.get.mockReset().mockResolvedValue({ data: [{ id: 2, genero: "Femenino" }] });
  h.ok.mockReset();
  h.error.mockReset();
});

describe("partirNombre", () => {
  it("parte el nombre completo a la mitad como el back", () => {
    expect(partirNombre("Sofia Camila Rojas Diaz")).toEqual({ nombre: "Sofia Camila", apellidos: "Rojas Diaz" });
    expect(partirNombre("Ana")).toEqual({ nombre: "Ana", apellidos: "" });
  });
});

describe("ConvertirInteresadoDialog", () => {
  it("precarga nombres, pide documento y género, y no deja crear hasta completar", async () => {
    render(<ConvertirInteresadoDialog interesado={menor} onClose={vi.fn()} onConvertido={vi.fn()} />);
    expect(await screen.findByDisplayValue("Sofia Camila")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Rojas Diaz")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Perez")).toBeInTheDocument(); // apellidos del acudiente (es menor)
    expect(screen.getByRole("button", { name: /crear deportista/i })).toBeDisabled();
  });

  it("con documento y género crea al deportista y avisa", async () => {
    const onConvertido = vi.fn();
    render(<ConvertirInteresadoDialog interesado={menor} onClose={vi.fn()} onConvertido={onConvertido} />);
    await userEvent.type(await screen.findByLabelText("Número de documento"), "1117500");
    await userEvent.click(screen.getByRole("combobox", { name: /género/i }));
    await userEvent.click(await screen.findByRole("option", { name: "Femenino" }));
    await userEvent.click(screen.getByRole("button", { name: /crear deportista/i }));
    await waitFor(() => expect(h.convertir).toHaveBeenCalledTimes(1));
    expect(h.convertir.mock.calls[0][0]).toBe(4);
    expect(h.convertir.mock.calls[0][1]).toMatchObject({ numeroDocumento: "1117500", generoId: 2, parentesco: "Madre", acudienteApellidos: "Perez" });
    await waitFor(() => expect(onConvertido).toHaveBeenCalled());
  });
});
