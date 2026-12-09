import { describe, expect, it } from "vitest";
import { construirCsp, nombreCabeceraCsp } from "./csp";

const prod = { apiUrl: "https://api.ejemplo.co", esDev: false };

describe("construirCsp", () => {
  it("los scripts solo corren con el nonce de la peticion (sin 'unsafe-inline')", () => {
    const csp = construirCsp("abc123", prod);
    const scripts = csp.split("; ").find((d) => d.startsWith("script-src"))!;
    expect(scripts).toContain("'nonce-abc123'");
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
  });

  it("cada nonce produce una politica distinta", () => {
    expect(construirCsp("uno", prod)).not.toBe(construirCsp("dos", prod));
  });

  it("solo permite conectar al mismo origen y a la API", () => {
    expect(construirCsp("n", prod)).toContain("connect-src 'self' https://api.ejemplo.co;");
  });

  it("cierra iframes, objetos, base y formularios hacia afuera", () => {
    const csp = construirCsp("n", prod);
    for (const d of ["object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"]) {
      expect(csp).toContain(d);
    }
  });

  it("en produccion fuerza https y no permite eval; en desarrollo permite eval y el websocket local", () => {
    expect(construirCsp("n", prod)).toContain("upgrade-insecure-requests");
    const dev = construirCsp("n", { apiUrl: "http://localhost:8081", esDev: true });
    expect(dev).toContain("'unsafe-eval'");
    expect(dev).toContain("ws://localhost:3000");
    expect(dev).not.toContain("upgrade-insecure-requests");
  });
});

describe("nombreCabeceraCsp", () => {
  it("bloquea por defecto y solo informa con CSP_ENFORCE=false", () => {
    expect(nombreCabeceraCsp(undefined)).toBe("Content-Security-Policy");
    expect(nombreCabeceraCsp("true")).toBe("Content-Security-Policy");
    expect(nombreCabeceraCsp("false")).toBe("Content-Security-Policy-Report-Only");
  });
});
