import { describe, expect, it } from "vitest";
import { errorDeAlcance, parsePrecio } from "./planesSaas";

describe("parsePrecio", () => {
  it("acepta enteros, miles con punto y decimales con coma", () => {
    expect(parsePrecio("120000")).toBe(120000);
    expect(parsePrecio("120.000")).toBe(120000);
    expect(parsePrecio("120000,5")).toBe(120000.5);
    expect(parsePrecio(" 0 ")).toBe(0);
  });

  it("rechaza vacío, negativos, texto y más de 2 decimales", () => {
    expect(parsePrecio("")).toBeNull();
    expect(parsePrecio("-5")).toBeNull();
    expect(parsePrecio("abc")).toBeNull();
    expect(parsePrecio("1,234")).toBeNull();
  });
});

describe("errorDeAlcance", () => {
  it("todos y solo nuevos no piden clubes", () => {
    expect(errorDeAlcance({ tipo: "TODOS" })).toBeNull();
    expect(errorDeAlcance({ tipo: "NUEVOS" })).toBeNull();
  });

  it("personalizado exige al menos un club", () => {
    expect(errorDeAlcance({ tipo: "PERSONALIZADO" })).not.toBeNull();
    expect(errorDeAlcance({ tipo: "PERSONALIZADO", clubIds: [] })).not.toBeNull();
    expect(errorDeAlcance({ tipo: "PERSONALIZADO", clubIds: [3] })).toBeNull();
  });
});
