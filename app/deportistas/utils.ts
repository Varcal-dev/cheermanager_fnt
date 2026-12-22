import { edadEn } from "@/app/lib/formato";

/** Edad en años cumplidos a partir de la fecha de nacimiento (yyyy-MM-dd), a la fecha de hoy en Bogotá. */
export function calcularEdad(fechaNacimiento: string): number {
  return edadEn(fechaNacimiento) ?? 0;
}
