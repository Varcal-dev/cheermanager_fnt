"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Centro, LineaReparto } from "@/app/lib/centros";

// Editor del reparto de un gasto entre centros de costo. Por porcentaje (debe sumar 100 %) o por valor (debe sumar el
// total del gasto). Una plantilla recurrente solo admite porcentaje. Sin líneas, el gasto queda «sin asignar».

export type ModoReparto = "porcentaje" | "valor";
export interface EstadoReparto { modo: ModoReparto; lineas: { centroId: string; cantidad: string }[] }
export const REPARTO_VACIO: EstadoReparto = { modo: "porcentaje", lineas: [] };

const cop = (n: number) => n.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const aNumero = (s: string) => (s.trim() === "" ? 0 : Number(s.replace(",", ".")));

export const sumaReparto = (e: EstadoReparto) => e.lineas.reduce((a, l) => a + aNumero(l.cantidad), 0);

/** Líneas listas para enviar; sin líneas devuelve [] (quitar el reparto). */
export function aLineas(e: EstadoReparto): LineaReparto[] {
  return e.lineas.map((l) => ({
    centroId: Number(l.centroId),
    ...(e.modo === "porcentaje" ? { porcentaje: aNumero(l.cantidad) } : { valor: aNumero(l.cantidad) }),
  }));
}

/** Mensaje si el reparto no cierra; null si está listo para enviar. */
export function errorReparto(e: EstadoReparto, total?: number, cosa: "gasto" | "factura" = "gasto"): string | null {
  if (e.lineas.length === 0) return null;
  if (e.lineas.some((l) => !l.centroId)) return "Elige el centro en cada línea del reparto";
  if (new Set(e.lineas.map((l) => l.centroId)).size !== e.lineas.length) return "Un centro no puede repetirse en el reparto";
  const s = Math.round(sumaReparto(e) * 10000) / 10000;
  if (e.modo === "porcentaje") return s === 100 ? null : `El reparto suma ${s} % y debe sumar 100 %`;
  if (total === undefined) return null;
  return Math.round(s * 100) === Math.round(total * 100) ? null : `El reparto suma ${cop(s)} y ${cosa === "factura" ? "la factura" : "el gasto"} vale ${cop(total)}`;
}

interface Props {
  centros: Centro[];
  value: EstadoReparto;
  onChange: (v: EstadoReparto) => void;
  total?: number;
  soloPorcentaje?: boolean;
  etiqueta?: string;
}

export default function RepartoEditor({ centros, value, onChange, total, soloPorcentaje, etiqueta = "reparto" }: Props) {
  const activos = centros.filter((c) => c.activo);
  const cosa = etiqueta === "factura" ? "factura" : "gasto";
  const error = errorReparto(value, total, cosa);
  const suma = sumaReparto(value);
  const poner = (i: number, cambios: Partial<{ centroId: string; cantidad: string }>) =>
    onChange({ ...value, lineas: value.lineas.map((l, j) => (j === i ? { ...l, ...cambios } : l)) });

  return (
    <div className="w-full space-y-2 rounded-md border p-3" data-testid={`editor-${etiqueta}`}>
      <div className="flex flex-wrap items-end gap-2">
        <p className="text-sm font-medium">Centros de costo</p>
        {!soloPorcentaje && value.lineas.length > 0 && (
          <div className="w-40">
            <Select value={value.modo} onValueChange={(v) => onChange({ modo: v as ModoReparto, lineas: value.lineas.map((l) => ({ ...l, cantidad: "" })) })}>
              <SelectTrigger aria-label="Modo del reparto"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="porcentaje">Por porcentaje</SelectItem>
                <SelectItem value="valor">Por valor</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        <Button type="button" size="sm" variant="outline" onClick={() => onChange({ ...value, lineas: [...value.lineas, { centroId: "", cantidad: "" }] })}>
          Agregar centro
        </Button>
      </div>
      {value.lineas.length === 0 && <p className="text-xs text-muted-foreground">Sin reparto: {cosa === "factura" ? "la factura" : "el gasto"} queda «sin asignar».</p>}
      {value.lineas.map((l, i) => (
        <div key={i} className="flex flex-wrap items-end gap-2">
          <div className="w-52">
            <Label className="sr-only">Centro</Label>
            <Select value={l.centroId} onValueChange={(v) => poner(i, { centroId: v })}>
              <SelectTrigger aria-label={`Centro de costo ${i + 1}`}><SelectValue placeholder="Elige el centro…" /></SelectTrigger>
              <SelectContent>{activos.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="w-32">
            <Input aria-label={`${value.modo === "porcentaje" ? "Porcentaje" : "Valor"} del centro ${i + 1}`} inputMode="decimal"
              placeholder={value.modo === "porcentaje" ? "%" : "$"} value={l.cantidad} onChange={(e) => poner(i, { cantidad: e.target.value })} />
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => onChange({ ...value, lineas: value.lineas.filter((_, j) => j !== i) })}>Quitar</Button>
        </div>
      ))}
      {value.lineas.length > 0 && (
        <p className={`text-xs ${error ? "text-destructive" : "text-muted-foreground"}`} role={error ? "alert" : undefined} data-testid={`suma-${etiqueta}`}>
          {error ?? (value.modo === "porcentaje" ? "Suma 100 %" : `Suma ${cop(suma)}`)}
        </p>
      )}
    </div>
  );
}
