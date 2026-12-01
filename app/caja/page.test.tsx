import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CajaPage from "@/app/caja/page";

// Caja diaria: desde F0-3 suma las ventas a externos; un cierre antiguo las informa aparte.
const h = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("@/context/UserContext", () => ({ useUser: () => ({ permissions: ["ver_caja", "cerrar_caja"] }) }));
vi.mock("@/components/ProtectedRoute", () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/lib/api", () => ({ api: { get: h.get, post: vi.fn() }, getErrorMessage: (_: unknown, m: string) => m }));

const resumen = (extra: object = {}) => ({
  fecha: "2026-11-20", estado: "ABIERTA", revision: null, totalPagado: 130_000, efectivoEsperado: 90_000,
  porMetodo: [{ nombre: "Efectivo", cantidad: 3, total: 90_000 }, { nombre: "PSE", cantidad: 1, total: 40_000 }],
  porTipo: [{ nombre: "Ventas a externos", cantidad: 1, total: 30_000 }],
  pendientes: 0, totalPendiente: 0, anulados: 0, totalAnulado: 0, efectivoContado: null, diferencia: null, nota: null,
  cerradoPor: null, cerradoEn: null, reabiertoPor: null, reabiertoEn: null, motivoReapertura: null,
  desfaseConCierre: false, externasFueraDelCierre: 0, efectivoFueraDelCierre: 0,
  ...extra,
});

function responder(r: object) {
  h.get.mockImplementation((url: string) => Promise.resolve({ data: url === "/api/caja/resumen" ? r : [] }));
}

const textoPlano = () => (document.body.textContent ?? "").replace(/\s/g, " ");

beforeEach(() => h.get.mockReset());

describe("Caja", () => {
  it("muestra las ventas a externos dentro de los cobros del día", async () => {
    responder(resumen());
    render(<CajaPage />);
    expect(await screen.findByText("Ventas a externos")).toBeInTheDocument();
    expect(screen.getAllByText("Cobros")).toHaveLength(2);
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it("en un cierre anterior avisa cuánto quedó fuera, sin marcar desfase", async () => {
    responder(resumen({
      estado: "CERRADA", revision: 1, totalPagado: 100_000, efectivoEsperado: 60_000, porTipo: [],
      externasFueraDelCierre: 55_000, efectivoFueraDelCierre: 35_000,
    }));
    render(<CajaPage />);
    await screen.findByRole("note");
    expect(textoPlano()).toContain("55.000 de ventas a externos de este día");
    expect(textoPlano()).toContain("35.000 en efectivo");
    expect(textoPlano()).not.toContain("cambiaron después del cierre");
  });

  it("funciona con un servidor que aún no envía los campos nuevos", async () => {
    responder(resumen({ externasFueraDelCierre: undefined, efectivoFueraDelCierre: undefined, porMetodo: [], porTipo: [] }));
    render(<CajaPage />);
    expect(await screen.findAllByText("Sin cobros este día.")).toHaveLength(2);
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });
});
