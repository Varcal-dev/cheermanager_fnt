"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { moneda } from "@/app/lib/paquetes";
import type { Alcance, TipoAlcance } from "@/app/lib/planesSaas";

export interface ClubDelPlan {
  clubId: number;
  nombre: string;
  precioPactado: number | null;
}

/**
 * Elige a quién llega un cambio de precio: a todos los clubes del plan, solo a los nuevos (los actuales conservan el
 * precio anterior) o a los clubes que se marquen.
 */
export default function AlcancePrecio({
  valor,
  onChange,
  clubes,
  permitirPersonalizado = true,
}: {
  valor: Alcance;
  onChange: (a: Alcance) => void;
  clubes: ClubDelPlan[];
  permitirPersonalizado?: boolean;
}) {
  const elegidos = valor.clubIds ?? [];
  const opciones: { tipo: TipoAlcance; titulo: string; detalle: string }[] = [
    {
      tipo: "TODOS",
      titulo: "A todos los clubes del plan",
      detalle: "Pagan el precio nuevo en su próximo cobro. Los que tienen un precio pactado lo conservan.",
    },
    {
      tipo: "NUEVOS",
      titulo: "Solo a clubes nuevos",
      detalle: "Los clubes actuales conservan el precio anterior (queda como precio pactado de cada uno).",
    },
  ];
  if (permitirPersonalizado) {
    opciones.push({
      tipo: "PERSONALIZADO",
      titulo: "Personalizado",
      detalle: "Solo los clubes que marques pasan al precio nuevo; los demás conservan el anterior.",
    });
  }

  return (
    <div className="space-y-3 rounded-md border p-3">
      <Label className="font-semibold">¿A quién aplica el cambio de precio?</Label>
      <RadioGroup value={valor.tipo} onValueChange={(v) => onChange({ tipo: v as TipoAlcance, clubIds: elegidos })}>
        {opciones.map((o) => (
          <label key={o.tipo} className="flex cursor-pointer items-start gap-2 text-sm">
            <RadioGroupItem value={o.tipo} className="mt-1" />
            <span>
              <span className="font-medium">{o.titulo}</span>
              <span className="block text-xs text-muted-foreground">{o.detalle}</span>
            </span>
          </label>
        ))}
      </RadioGroup>

      {valor.tipo === "PERSONALIZADO" && (
        <div className="max-h-48 space-y-1 overflow-auto rounded-md bg-muted/40 p-2">
          {clubes.length === 0 && <p className="text-xs text-muted-foreground">Este plan no tiene clubes.</p>}
          {clubes.map((c) => (
            <label key={c.clubId} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={elegidos.includes(c.clubId)}
                onCheckedChange={(on) =>
                  onChange({
                    tipo: "PERSONALIZADO",
                    clubIds: on === true ? [...elegidos, c.clubId] : elegidos.filter((id) => id !== c.clubId),
                  })
                }
              />
              {c.nombre}
              {c.precioPactado !== null && (
                <span className="text-xs text-muted-foreground">(pactado {moneda(c.precioPactado)}: pasará al precio de lista)</span>
              )}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
