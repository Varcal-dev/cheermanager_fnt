import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ReportesPantalla from "@/app/components/reportes/ReportesPantalla";

// Reportes: lo cobrado incluye las ventas a externos, pero el % sobre lo facturado no.
const h = vi.hoisted(() => ({ permisos: [] as string[], reporte: vi.fn(), descargar: vi.fn() }));

vi.mock("@/context/UserContext", () => ({ useUser: () => ({ permissions: h.permisos }) }));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn() } }));
vi.mock("recharts", () => {
  const Nada = () => null;
  return { Bar: Nada, BarChart: Nada, CartesianGrid: Nada, Legend: Nada, ResponsiveContainer: Nada, Tooltip: Nada, XAxis: Nada, YAxis: Nada };
});
vi.mock("@/app/lib/reportes", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("@/app/lib/reportes")>()),
  obtenerReporteFinanciero: h.reporte,
  descargarExporte: h.descargar,
}));

const reporte = (totales: object) => ({
  desde: "2026-01-01", hasta: "2026-11-30", totales: { facturado: 200_000, facturas: 2, pagos: 1, ...totales },
  meses: [], porMetodo: [],
  porConcepto: [{ nombre: "TIENDA", monto: 50_000, cantidad: 1 }, { nombre: "OTRO", monto: 10_000, cantidad: 1 }],
  cartera: { facturasConSaldo: 0, saldoPendiente: 0, facturasEnMora: 0, saldoEnMora: 0, antiguedad: [] },
});

const textoPlano = () => (document.body.textContent ?? "").replace(/\s/g, " ");

beforeEach(() => {
  h.permisos = ["generar_reporte_financiero"];
  h.reporte.mockReset();
  h.descargar.mockReset().mockResolvedValue(undefined);
});

describe("Reportes", () => {
  it("calcula el porcentaje sin las ventas a externos y dice cuánto suman", async () => {
    h.reporte.mockResolvedValue(reporte({ cobrado: 150_000, ventasExternas: 50_000, numeroVentasExternas: 2 }));
    render(<ReportesPantalla />);
    expect(await screen.findByText(/50% de lo facturado \(1 pagos\)/)).toBeInTheDocument();
    expect(textoPlano()).toMatch(/incluye \$ ?50\.000 en 2 ventas a externos/);
    expect(screen.getByText("Tienda")).toBeInTheDocument();
    expect(screen.getByText("Otros")).toBeInTheDocument();
  });

  it("sin ventas a externos la nota queda como antes", async () => {
    h.reporte.mockResolvedValue(reporte({ cobrado: 150_000 }));
    render(<ReportesPantalla />);
    expect(await screen.findByText("75% de lo facturado (1 pagos)")).toBeInTheDocument();
    expect(textoPlano()).not.toContain("ventas a externos de");
    expect(textoPlano()).not.toContain("incluye $");
  });

  it("permite descargar el CSV de ventas", async () => {
    h.reporte.mockResolvedValue(reporte({ cobrado: 0 }));
    render(<ReportesPantalla />);
    const titulo = await screen.findByText("Ventas de tienda");
    await userEvent.click(titulo.closest("div.rounded-md")!.querySelector("button")!);
    await waitFor(() => expect(h.descargar).toHaveBeenCalledWith("ventas", expect.any(String), expect.any(String)));
  });

  it("sin permiso financiero no ofrece ese CSV", async () => {
    h.permisos = ["exportar_listados"];
    h.reporte.mockResolvedValue(reporte({ cobrado: 0 }));
    render(<ReportesPantalla />);
    await screen.findByText("Asistencia");
    expect(screen.queryByText("Ventas de tienda")).not.toBeInTheDocument();
  });
});
