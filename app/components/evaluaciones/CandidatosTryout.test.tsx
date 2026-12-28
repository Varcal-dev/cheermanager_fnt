import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CandidatosTryout from "@/app/components/evaluaciones/CandidatosTryout";
import type { Plantilla } from "@/app/lib/plantillas";

const h = vi.hoisted(() => ({
  listar: vi.fn(), interesados: vi.fn(), guardar: vi.fn(), decidir: vi.fn(), ok: vi.fn(), error: vi.fn(),
}));
vi.mock("@/context/UserContext", () => ({
  useUser: () => ({ permissions: ["ver_evaluacion", "crear_evaluacion", "modificar_evaluacion", "eliminar_evaluacion"] }),
}));
vi.mock("react-toastify", () => ({ toast: { error: h.error, success: h.ok, info: vi.fn(), warning: vi.fn() } }));
vi.mock("@/app/lib/interesados", async (orig) => ({ ...(await orig<typeof import("@/app/lib/interesados")>()), listarInteresados: h.interesados }));
vi.mock("@/app/lib/tryout-candidatos", async (orig) => ({
  ...(await orig<typeof import("@/app/lib/tryout-candidatos")>()),
  listarCandidatosTryout: h.listar, guardarPuntajesTryout: h.guardar, decidirCandidatoTryout: h.decidir,
}));

const plantilla: Plantilla = {
  id: 9, nombre: "Tryout Elite", tipo: "TRYOUT", modalidad: "Elite", descripcion: null,
  criterios: [{ criterioId: 100, nombre: "Salto", categoria: "Habilidades", orden: 0 }, { criterioId: 101, nombre: "Flexibilidad", categoria: "Habilidades", orden: 1 }],
};
const base = { interesadoId: 5, contacto: "Rosa · 300", nota: null, deportistaId: null };

beforeEach(() => {
  h.interesados.mockReset().mockResolvedValue({ items: [] });
  h.guardar.mockReset().mockResolvedValue({});
  h.decidir.mockReset().mockResolvedValue({});
  h.ok.mockReset();
  h.error.mockReset();
});

describe("CandidatosTryout", () => {
  it("un candidato incompleto no se puede aprobar ni rechazar", async () => {
    h.listar.mockReset().mockResolvedValue([{ ...base, id: 1, nombre: "Ana Gomez", decision: "PENDIENTE", puntajes: { "100": 9 }, promedio: 9, evaluados: 1, totalCriterios: 2, completo: false }]);
    render(<CandidatosTryout plantilla={plantilla} />);
    expect(await screen.findByText("Ana Gomez")).toBeInTheDocument();
    expect(screen.getByText("Incompleto")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aprobar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Rechazar" })).toBeDisabled();
  });

  it("completo: aprueba con la nota y avisa", async () => {
    h.listar.mockReset().mockResolvedValue([{ ...base, id: 1, nombre: "Bea Ruiz", decision: "PENDIENTE", puntajes: { "100": 6, "101": 8 }, promedio: 7, evaluados: 2, totalCriterios: 2, completo: true }]);
    render(<CandidatosTryout plantilla={plantilla} />);
    await userEvent.type(await screen.findByLabelText("Nota de Bea Ruiz"), "Buena base");
    await userEvent.click(screen.getByRole("button", { name: "Aprobar" }));
    await waitFor(() => expect(h.decidir).toHaveBeenCalledWith(1, "APROBADO", "Buena base"));
  });

  it("guarda los puntajes escritos y rechaza valores fuera de rango", async () => {
    h.listar.mockReset().mockResolvedValue([{ ...base, id: 1, nombre: "Ana Gomez", decision: "PENDIENTE", puntajes: {}, promedio: null, evaluados: 0, totalCriterios: 2, completo: false }]);
    render(<CandidatosTryout plantilla={plantilla} />);
    const salto = await screen.findByLabelText("Salto de Ana Gomez");
    await userEvent.type(salto, "11");
    await userEvent.click(screen.getByRole("button", { name: "Guardar puntajes" }));
    expect(h.guardar).not.toHaveBeenCalled();
    expect(h.error).toHaveBeenCalled();
    await userEvent.clear(salto);
    await userEvent.type(salto, "8");
    await userEvent.click(screen.getByRole("button", { name: "Guardar puntajes" }));
    await waitFor(() => expect(h.guardar).toHaveBeenCalledWith(1, [{ criterioId: 100, puntaje: 8 }]));
  });
});
