"use client";

import type React from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RTooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CargandoPiramide } from "@/components/CargandoPiramide";
import { cn } from "@/lib/utils";

// Piezas compartidas por las pestañas del dashboard de inicio.

export const CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

/** Estado de una pestaña que se carga la primera vez que se abre. */
export interface CargaPerezosa<T> {
  data: T | null;
  cargando: boolean;
  /** La última carga falló: se muestra el mensaje con «Reintentar» en vez de dejar la pestaña vacía. */
  error?: boolean;
  reintentar?: () => void;
}

/** Pirámide de porristas + esqueleto de tarjetas: la pantalla ya muestra la forma de lo que viene. */
export function Cargando({ tarjetas = 3 }: { tarjetas?: number }) {
  return (
    <div className="space-y-4 py-4">
      <CargandoPiramide />
      <div className="grid gap-4 md:grid-cols-3" aria-hidden="true">
        {Array.from({ length: tarjetas }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-1/2" />
            </CardHeader>
            <CardContent className="space-y-2">
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-3 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

/** Fallo de carga visible, con reintento (antes solo salía un toast que desaparecía). */
export function ErrorCarga({ mensaje, onReintentar }: { mensaje: string; onReintentar?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-md border border-destructive/30 bg-destructive/5 py-6 text-center">
      <AlertTriangle className="h-5 w-5 text-destructive" />
      <p className="text-sm text-foreground">{mensaje}</p>
      {onReintentar && (
        <Button size="sm" variant="outline" onClick={onReintentar}>
          <RefreshCw className="mr-2 h-3.5 w-3.5" /> Reintentar
        </Button>
      )}
    </div>
  );
}

export function SinDatos({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground py-6 text-center">{children}</p>;
}

/** Muestra "cargando", el contenido o un mensaje de fallo según el estado de la carga. */
export function PestanaResumen<T>({
  estado,
  fallo,
  children,
}: {
  estado: CargaPerezosa<T>;
  fallo: string;
  children: (data: T) => React.ReactNode;
}) {
  if (estado.cargando) return <Cargando />;
  if (estado.data) return <>{children(estado.data)}</>;
  return estado.error ? <ErrorCarga mensaje={fallo} onReintentar={estado.reintentar} /> : <SinDatos>{fallo}</SinDatos>;
}

const KPI_TONES = {
  primary: "text-primary",
  success: "text-success",
  accent: "text-accent",
  destructive: "text-destructive",
} as const;

const KPI_BG = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  accent: "bg-accent/10 text-accent",
  destructive: "bg-destructive/10 text-destructive",
} as const;

export function KpiCard({
  title,
  value,
  description,
  icon,
  link,
  tone = "primary",
  cargando = false,
}: {
  title: string;
  value: string;
  description: string;
  icon: React.ReactNode;
  /** Sin `link` la tarjeta es solo informativa (el usuario no tiene permiso para la pantalla de destino). */
  link?: string;
  tone?: keyof typeof KPI_TONES;
  /** Muestra un esqueleto en lugar del valor mientras llega el dato. */
  cargando?: boolean;
}) {
  const tarjeta = (
      <Card className={cn("lane-accent hover:shadow-md transition-shadow", KPI_TONES[tone])}>
        <CardHeader className="flex flex-row items-center justify-between pb-2 pl-5">
          <CardTitle className="text-sm font-sans font-medium text-muted-foreground">{title}</CardTitle>
          <span className={cn("rounded-md p-1.5", KPI_BG[tone])}>{icon}</span>
        </CardHeader>
        <CardContent className="pl-5">
          {cargando ? (
            <Skeleton className="h-9 w-24" />
          ) : (
            <div className="text-3xl font-display font-bold text-foreground font-figures">{value}</div>
          )}
          <div className="flex items-center mt-1">
            <span className="text-xs text-muted-foreground">{description}</span>
          </div>
        </CardContent>
      </Card>
  );
  return link ? (
    <Link href={link} className="block">
      {tarjeta}
    </Link>
  ) : (
    <div>{tarjeta}</div>
  );
}

const ALERT_TONES = {
  warning: "bg-primary/10 text-primary",
  error: "bg-destructive/10 text-destructive",
  info: "bg-accent/10 text-accent",
} as const;

export function AlertItem({
  title,
  description,
  type,
}: {
  title: string;
  description: string;
  type: "warning" | "info" | "error";
}) {
  return (
    <div className="flex items-start space-x-4">
      <div className={cn("rounded-full p-2", ALERT_TONES[type])}>
        <AlertTriangle className="h-4 w-4" />
      </div>
      <div className="flex-1 space-y-1">
        <p className="text-sm font-medium leading-none">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

// Pie chart pequeño y genérico para los mapas Record<string, number> que devuelven varios de los
// DTOs de dashboard (por estado, por género, por nivel, por categoría...).
export function MiniPieChart({
  data,
  formatter,
}: {
  data: Record<string, number>;
  formatter?: (v: number) => string;
}) {
  const entries = Object.entries(data).filter(([, v]) => v > 0);

  if (entries.length === 0) {
    return <SinDatos>Sin datos suficientes.</SinDatos>;
  }

  const chartData = entries.map(([name, value]) => ({ name, value }));

  return (
    <div className="flex items-center gap-4">
      <ResponsiveContainer width="55%" height={180}>
        <PieChart>
          <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={35} outerRadius={70}>
            {chartData.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Pie>
          <RTooltip formatter={(v) => (formatter ? formatter(Number(v)) : v)} />
        </PieChart>
      </ResponsiveContainer>
      <div className="space-y-1.5 flex-1">
        {chartData.map((d, i) => (
          <div key={d.name} className="flex items-center justify-between text-xs gap-2">
            <span className="flex items-center gap-1.5 truncate">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
              />
              <span className="truncate">{d.name}</span>
            </span>
            <span className="font-medium shrink-0">{formatter ? formatter(d.value) : d.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}