import { describe, expect, it } from "vitest";
import { TIPOS_FOTO_PERMITIDOS, esTipoDeFotoPermitido } from "@/app/lib/carnet";

// La foto del deportista solo admite JPEG y PNG: el servidor la recodifica para quitarle el EXIF (GPS, modelo, fecha).
describe("tipos permitidos para la foto del deportista", () => {
  it("acepta JPEG y PNG", () => {
    expect(esTipoDeFotoPermitido("image/jpeg")).toBe(true);
    expect(esTipoDeFotoPermitido("image/png")).toBe(true);
  });

  it("ya no acepta GIF ni WebP, ni otros tipos", () => {
    for (const tipo of ["image/gif", "image/webp", "image/svg+xml", "image/heic", "application/pdf", "text/html", ""]) {
      expect(esTipoDeFotoPermitido(tipo), tipo).toBe(false);
    }
  });

  it("el atributo accept del selector lista exactamente los tipos permitidos", () => {
    expect(TIPOS_FOTO_PERMITIDOS.join(",")).toBe("image/jpeg,image/png");
  });
});
