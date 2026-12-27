"use client";

import { cn } from "@/lib/utils";

/**
 * Indicador de carga con tema de cheerleading: una pirámide de porristas que se arma de abajo hacia
 * arriba (base de 3, piso de 2, flyer arriba) y se repite. Solo CSS/SVG; con "reducir movimiento"
 * queda la pirámide completa y quieta (ver `.cm-fig` en globals.css).
 */
const FIGURAS: { x: number; y: number; i: number; flyer?: boolean }[] = [
  { x: 16, y: 56, i: 0 },
  { x: 40, y: 56, i: 1 },
  { x: 64, y: 56, i: 2 },
  { x: 28, y: 34, i: 3 },
  { x: 52, y: 34, i: 4 },
  { x: 40, y: 10, i: 5, flyer: true },
];

export function CargandoPiramide({
  mensaje = "Armando la pirámide…",
  className,
}: {
  mensaje?: string;
  className?: string;
}) {
  return (
    <div role="status" aria-live="polite" className={cn("flex flex-col items-center gap-2 text-primary", className)}>
      <svg viewBox="0 0 80 80" className="h-20 w-20" aria-hidden="true">
        {FIGURAS.map((f) => (
          <g
            key={f.i}
            className={cn("cm-fig", f.flyer && "cm-fig-flyer")}
            style={{ ["--i" as string]: f.i } as React.CSSProperties}
          >
            {/* moño */}
            <path d={`M${f.x + 3} ${f.y + 1} l-3.5 -2.6 v5.2 z M${f.x + 3} ${f.y + 1} l3.5 -2.6 v5.2 z`} fill="currentColor" opacity="0.6" />
            {/* cabeza */}
            <circle cx={f.x} cy={f.y + 4} r="3.6" fill="currentColor" />
            {/* cuerpo */}
            <path d={`M${f.x - 5} ${f.y + 20} L${f.x - 3} ${f.y + 9} h6 L${f.x + 5} ${f.y + 20} z`} fill="currentColor" opacity="0.85" />
            {/* brazos en "V" de la porrista */}
            <path
              d={`M${f.x - 3} ${f.y + 10} L${f.x - 8} ${f.y + 3} M${f.x + 3} ${f.y + 10} L${f.x + 8} ${f.y + 3}`}
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        ))}
      </svg>
      <span className="text-sm text-muted-foreground">{mensaje}</span>
    </div>
  );
}
