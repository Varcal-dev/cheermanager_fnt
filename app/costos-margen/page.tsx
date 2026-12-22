"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import ProtectedRoute from "@/components/ProtectedRoute";
import { getErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listarTemporadas, obtenerMargen, type InformeMargen, type TemporadaOpcion } from "@/app/lib/costos-margen";
import { anioActualBogota, hoyBogota } from "@/app/lib/formato";

// Costo y margen por centro (grupo, evento, administración…), por deportista y por temporada. Permiso: ver_costos_margen.
// Ingreso = facturado no anulado; costo = gastos no anulados por fecha de emisión. Lo no repartido sale «sin asignar».

const moneda = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const pct = (v: number | null) => (v === null ? "—" : `${v.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`);
const colorMargen = (v: number) => (v < 0 ? "text-red-600" : "");

function inicioDeAnio() {
  return `${anioActualBogota()}-01-01`;
}
function hoyISO() {
  return hoyBogota();
}

function Contenido() {
  const [temporadas, setTemporadas] = useState<TemporadaOpcion[]>([]);
  const [temporadaId, setTemporadaId] = useState("");
  const [desde, setDesde] = useState(inicioDeAnio());
  const [hasta, setHasta] = useState(hoyISO());
  const [informe, setInforme] = useState<InformeMargen | null>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    // Sin permiso para ver temporadas se puede trabajar igual con fechas.
    listarTemporadas().then(setTemporadas).catch(() => setTemporadas([]));
  }, []);

  const consultar = useCallback(async () => {
    setCargando(true);
    try {
      setInforme(await obtenerMargen(temporadaId ? { temporadaId: Number(temporadaId) } : { desde, hasta }));
    } catch (e) {
      setInforme(null);
      toast.error(getErrorMessage(e, "No se pudo calcular el costo y margen"));
    } finally {
      setCargando(false);
    }
  }, [temporadaId, desde, hasta]);

  useEffect(() => {
    consultar();
    // Solo al abrir; después el botón «Calcular» decide cuándo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold">Costos y margen</h1>
        <p className="text-sm text-muted-foreground">
          Ingreso facturado contra costo de los gastos, por centro de costo, deportista y temporada.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-6">
          {temporadas.length > 0 && (
            <div className="space-y-1">
              <Label htmlFor="temporada">Temporada</Label>
              <select
                id="temporada"
                className="h-9 rounded-md border bg-background px-2 text-sm"
                value={temporadaId}
                onChange={(e) => setTemporadaId(e.target.value)}
              >
                <option value="">Rango de fechas</option>
                {temporadas.map((t) => (
                  <option key={t.id} value={t.id}>{t.nombre}</option>
                ))}
              </select>
            </div>
          )}
          {!temporadaId && (
            <>
              <div className="space-y-1">
                <Label htmlFor="desde">Desde</Label>
                <Input id="desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="w-40" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hasta">Hasta</Label>
                <Input id="hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="w-40" />
              </div>
            </>
          )}
          <Button onClick={consultar} disabled={cargando}>{cargando ? "Calculando…" : "Calcular"}</Button>
        </CardContent>
      </Card>

      {informe && (
        <>
          <p className="text-xs text-muted-foreground" data-testid="aviso-margen">
            {informe.aviso} Periodo: {informe.desde} a {informe.hasta}
            {informe.temporadaNombre ? ` (temporada ${informe.temporadaNombre})` : ""}.
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="totales-margen">
            <Card><CardHeader className="pb-1"><CardDescription>Facturado</CardDescription><CardTitle>{moneda.format(informe.totalIngreso)}</CardTitle></CardHeader>
              <CardContent className="text-xs text-muted-foreground">Recaudado: {moneda.format(informe.recaudado)}</CardContent></Card>
            <Card><CardHeader className="pb-1"><CardDescription>Costo (gastos)</CardDescription><CardTitle>{moneda.format(informe.totalCosto)}</CardTitle></CardHeader></Card>
            <Card><CardHeader className="pb-1"><CardDescription>Margen</CardDescription>
              <CardTitle className={colorMargen(informe.margenTotal)}>{moneda.format(informe.margenTotal)}</CardTitle></CardHeader>
              <CardContent className="text-xs text-muted-foreground">{pct(informe.margenTotalPct)} del facturado</CardContent></Card>
            <Card><CardHeader className="pb-1"><CardDescription>Sin asignar</CardDescription>
              <CardTitle className="text-lg">{moneda.format(informe.ingresoSinAsignar)} / {moneda.format(informe.costoSinAsignar)}</CardTitle></CardHeader>
              <CardContent className="text-xs text-muted-foreground">Ingreso / costo sin centro</CardContent></Card>
          </div>

          <Card>
            <CardHeader><CardTitle className="text-base">Por centro de costo</CardTitle>
              <CardDescription>La suma de los centros más lo sin asignar da el total.</CardDescription></CardHeader>
            <CardContent>
              <Table data-testid="tabla-centros">
                <TableHeader><TableRow>
                  <TableHead>Centro</TableHead><TableHead className="text-right">Ingreso</TableHead><TableHead className="text-right">Costo</TableHead>
                  <TableHead className="text-right">Margen</TableHead><TableHead className="text-right">%</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {informe.centros.map((c) => (
                    <TableRow key={c.centroId}>
                      <TableCell>{c.nombre}</TableCell>
                      <TableCell className="text-right">{moneda.format(c.ingreso)}</TableCell>
                      <TableCell className="text-right">{moneda.format(c.costo)}</TableCell>
                      <TableCell className={`text-right ${colorMargen(c.margen)}`}>{moneda.format(c.margen)}</TableCell>
                      <TableCell className="text-right">{pct(c.margenPct)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="text-muted-foreground">
                    <TableCell>Sin asignar</TableCell>
                    <TableCell className="text-right">{moneda.format(informe.ingresoSinAsignar)}</TableCell>
                    <TableCell className="text-right">{moneda.format(informe.costoSinAsignar)}</TableCell>
                    <TableCell className="text-right">{moneda.format(informe.ingresoSinAsignar - informe.costoSinAsignar)}</TableCell>
                    <TableCell />
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Por deportista (estimación)</CardTitle>
              <CardDescription>
                Ingreso: sus facturas. Costo: el de cada uno de sus grupos en partes iguales entre quienes estuvieron en él.
                El costo de administración, eventos y lo sin asignar no se reparte a deportistas: {moneda.format(informe.costoNoAtribuidoADeportistas)}.
              </CardDescription></CardHeader>
            <CardContent>
              {informe.deportistas.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin datos de deportistas en este periodo.</p>
              ) : (
                <Table data-testid="tabla-deportistas">
                  <TableHeader><TableRow>
                    <TableHead>Deportista</TableHead><TableHead>Grupos</TableHead><TableHead className="text-right">Ingreso</TableHead>
                    <TableHead className="text-right">Costo estimado</TableHead><TableHead className="text-right">Margen estimado</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {informe.deportistas.map((d) => (
                      <TableRow key={d.deportistaId}>
                        <TableCell>{d.nombre}</TableCell>
                        <TableCell>{d.grupos.join(", ") || "—"}</TableCell>
                        <TableCell className="text-right">{moneda.format(d.ingreso)}</TableCell>
                        <TableCell className="text-right">{moneda.format(d.costoEstimado)}</TableCell>
                        <TableCell className={`text-right ${colorMargen(d.margenEstimado)}`}>{moneda.format(d.margenEstimado)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

export default function CostosMargenPage() {
  return (
    <ProtectedRoute requiredPermission="ver_costos_margen">
      <Contenido />
    </ProtectedRoute>
  );
}
