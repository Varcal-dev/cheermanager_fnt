import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import TabFinanciero from "@/app/components/inicio/TabFinanciero";
import type { MorosidadPorPlan, ResumenFinanzas } from "@/app/lib/dashboard";

// Morosidad por plan (F0-4): facturas vencidas con saldo, sobre las ya vencidas y sobre todas.
vi.mock("recharts", () => {
  const Nada = () => null;
  return { Bar: Nada, BarChart: Nada, CartesianGrid: Nada, ResponsiveContainer: Nada, Tooltip: Nada, XAxis: Nada, YAxis: Nada };
});

function mostrar(morosidadPorPlan: object[]) {
  const data: ResumenFinanzas = {
    recaudoMesActual: 0, facturadoMesActual: 0, carteraPendienteTotal: 0, facturasConSaldoPendiente: 0,
    ingresoTiendaMesActual: 0, ingresoConDescuentoMesActual: 0, tendenciaUltimos6Meses: [],
    morosidadPorPlan: morosidadPorPlan as MorosidadPorPlan[],
  };
  render(<TabFinanciero estado={{ data, cargando: false }} />);
}

const textoPlano = () => (document.body.textContent ?? "").replace(/\s+/g, " ");

describe("Morosidad por plan", () => {
  it("muestra el porcentaje sobre las ya vencidas y sobre todas", () => {
    mostrar([{
      nombrePlan: "Mensual", totalFacturas: 20, facturasVencidas: 14, facturasEnMora: 6,
      porcentajeSobreTotal: 30, porcentajeSobreVencidas: 42.86,
    }]);
    expect(screen.getByText("Mensual")).toBeInTheDocument();
    expect(textoPlano()).toContain("De las ya vencidas · 6 de 1443%");
    expect(textoPlano()).toContain("De todas · 6 de 2030%");
  });

  it("si nada ha vencido lo dice, sin inventar un porcentaje", () => {
    mostrar([{
      nombrePlan: "Nuevo", totalFacturas: 3, facturasVencidas: 0, facturasEnMora: 0,
      porcentajeSobreTotal: 0, porcentajeSobreVencidas: null,
    }]);
    expect(textoPlano()).toContain("De las ya vencidas · ninguna ha vencido—");
    expect(textoPlano()).toContain("De todas · 0 de 30%");
  });

  it("con un servidor anterior muestra guiones y no textos vacíos", () => {
    mostrar([{ nombrePlan: "Mensual", totalFacturas: 20, facturasConSaldoPendiente: 10, porcentajeMorosidad: 50 }]);
    expect(textoPlano()).toContain("De las ya vencidas—De todas—");
    expect(textoPlano()).not.toMatch(/undefined|50%/);
  });
});
