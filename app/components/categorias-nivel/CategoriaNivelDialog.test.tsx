import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const post = vi.fn();
const put = vi.fn();
vi.mock("@/lib/api", () => ({
  api: { post: (...a: unknown[]) => post(...a), put: (...a: unknown[]) => put(...a) },
  getErrorMessage: (_e: unknown, f: string) => f,
}));
vi.mock("react-toastify", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import CategoriaNivelDialog from "./CategoriaNivelDialog";

const niveles = [{ id: 1, nombre: "Elite 1" }];
const divisiones = [{ id: 2, nombre: "Open" }];

describe("CategoriaNivelDialog", () => {
  beforeEach(() => {
    post.mockReset().mockResolvedValue({});
    put.mockReset().mockResolvedValue({});
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.setPointerCapture = () => {};
    Element.prototype.releasePointerCapture = () => {};
    Element.prototype.scrollIntoView = () => {};
  });

  it("no deja guardar sin nombre, nivel y división", () => {
    render(<CategoriaNivelDialog abierto categoria={null} niveles={niveles} divisiones={divisiones} onClose={() => {}} onGuardada={() => {}} />);
    expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
  });

  it("al editar manda PUT con los datos de la categoría", async () => {
    const onGuardada = vi.fn();
    const cat = {
      id: 7, nombre: "Open Small", nivel: niveles[0], division: divisiones[0], estadoCategoriaNivel: { id: 1, nombre: "Activa" },
      añoNacimientoMin: 2008, añoNacimientoMax: null, cantidadMin: 5, cantidadMax: 20,
    };
    render(<CategoriaNivelDialog abierto categoria={cat} niveles={niveles} divisiones={divisiones} onClose={() => {}} onGuardada={onGuardada} />);
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Open Medium" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    const [url, body] = put.mock.calls[0];
    expect(url).toBe("/api/categorias-nivel/7");
    expect(body).toMatchObject({ nombre: "Open Medium", nivelId: 1, divisionId: 2, añoNacimientoMin: 2008, añoNacimientoMax: null, cantidadMin: 5, cantidadMax: 20, activa: true });
    await waitFor(() => expect(onGuardada).toHaveBeenCalled());
  });
});
