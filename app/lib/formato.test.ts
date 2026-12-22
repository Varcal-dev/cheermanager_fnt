import { afterEach, describe, expect, it, vi } from "vitest";
import { anioActualBogota, edadEn, fechaDia, fechaDiaALocal, fechaHora, formatCOP, hoyBogota, mesActualBogota, primerDiaMesBogota } from "./formato";

// 2026-12-21 02:30 UTC = 20 dic 21:30 en Bogotá: en UTC ya es "mañana", en Colombia todavía es hoy.
const NOCHE_EN_BOGOTA = new Date("2026-12-21T02:30:00Z");
// 2027-01-01 03:00 UTC = 31 dic 22:00 en Bogotá: el año y el mes de Colombia aún son los anteriores.
const FIN_DE_ANIO = new Date("2027-01-01T03:00:00Z");

describe("hoyBogota y compañía", () => {
  afterEach(() => vi.useRealTimers());

  it("de noche en Colombia sigue siendo el mismo día (no el de UTC)", () => {
    // eslint-disable-next-line no-restricted-syntax -- demuestra el error que tenía el código viejo
    expect(NOCHE_EN_BOGOTA.toISOString().slice(0, 10)).toBe("2026-12-21"); // lo que hacía el código viejo
    expect(hoyBogota(NOCHE_EN_BOGOTA)).toBe("2026-12-20");
  });

  it("mes, primer día y año siguen a Bogotá al cambiar de año", () => {
    expect(mesActualBogota(FIN_DE_ANIO)).toBe("2026-12");
    expect(primerDiaMesBogota(FIN_DE_ANIO)).toBe("2026-12-01");
    expect(anioActualBogota(FIN_DE_ANIO)).toBe(2026);
  });

  it("usa el reloj actual si no se le pasa fecha", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOCHE_EN_BOGOTA);
    expect(hoyBogota()).toBe("2026-12-20");
  });
});

describe("fechaDia", () => {
  it("muestra el mismo día que se guardó, sin correrlo", () => {
    expect(fechaDia("2026-03-05")).toBe("05/03/2026");
    expect(fechaDia("2026-03-05T00:00:00")).toBe("05/03/2026");
  });
  it("vacío o inválido da guion", () => {
    expect(fechaDia(null)).toBe("—");
    expect(fechaDia("")).toBe("—");
    expect(fechaDia("no es fecha")).toBe("—");
  });
});

describe("fechaHora", () => {
  it("convierte el instante a hora de Bogotá", () => {
    expect(fechaHora("2026-12-21T02:30:00Z")).toContain("20/12/2026");
  });
  it("inválido da guion", () => {
    expect(fechaHora("x")).toBe("—");
  });
});

describe("formatCOP", () => {
  it("sin decimales y con puntos de miles", () => {
    expect(formatCOP(1500).replace(/\s/g, " ")).toMatch(/^\$\s?1\.500$/);
  });
  it("NaN no se muestra como $0", () => {
    expect(formatCOP(NaN)).toBe("—");
    expect(formatCOP(null)).toBe("—");
  });
});

describe("edadEn", () => {
  it("cumple años el día exacto, no un día antes ni después", () => {
    expect(edadEn("2008-12-20", "2026-12-19")).toBe(17);
    expect(edadEn("2008-12-20", "2026-12-20")).toBe(18);
    expect(edadEn("2008-12-20", "2027-01-05")).toBe(18);
  });
  it("de noche en Colombia usa el día de Bogotá (el que cumple 18 mañana aún es menor)", () => {
    expect(edadEn("2008-12-21", hoyBogota(NOCHE_EN_BOGOTA))).toBe(17);
  });
  it("sin fecha o inválida da null", () => {
    expect(edadEn(null)).toBeNull();
    expect(edadEn("x")).toBeNull();
  });
});

describe("fechaDiaALocal", () => {
  it("conserva el mismo día en el calendario local", () => {
    const d = fechaDiaALocal("2026-03-05")!;
    expect([d.getFullYear(), d.getMonth() + 1, d.getDate()]).toEqual([2026, 3, 5]);
  });
  it("vacío da undefined", () => {
    expect(fechaDiaALocal(undefined)).toBeUndefined();
  });
});
