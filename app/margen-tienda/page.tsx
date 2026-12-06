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
import { obtenerMargenTienda, type InformeMargenTienda } from "@/app/lib/margen-tienda";

// Margen de la tienda por producto y valor del inventario. Permiso: ver_costos_margen.
// Cada venta lleva congelado el costo de la unidad al venderse; lo vendido antes de registrar costos sale «sin costo» y no entra al margen.

const moneda = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const pct = (v: number | null) => (v === null ? "—" : `${v.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`);
const colorMargen = (v: number) => (v < 0 ? "text-red-600" : "");

function inicioDeMes() {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-01`;
}
function hoyISO() {
  return new Date().toISOString().slice(0, 10);
}

function Contenido() {
  const [desde, setDesde] = useState(inicioDeMes());
  const [hasta, setHasta] = useState(hoyISO());
  const [informe, setInforme] = useState<InformeMargenTienda | null>(null);
  const [cargando, setCargando] = useState(false);

  const consultar = useCallback(async () => {
    setCargando(true);
    try {
      setInforme(await obtenerMargenTienda(desde, hasta));
    } catch (e) {
      setInforme(null);
      toast.error(getErrorMessage(e, "No se pudo calcular el margen de la tienda"));
    } finally {
      setCargando(false);
    }
  }, [desde, hasta]);

  useEffect(() => {
    consultar();
    // Solo al abrir; después el botón «Calcular» decide cuándo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold">Margen de tienda</h1>
        <p className="text-sm text-muted-foreground">Lo vendido contra el costo de cada unidad, por producto, y cuánto vale el inventario.</p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-6">
          <div className="space-y-1">
            <Label htmlFor="desde">Desde</Label>
            <Input id="desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="w-40" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="hasta">Hasta</Label>
            <Input id="hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="w-40" />
          </div>
          <Button onClick={consultar} disabled={cargando}>{cargando ? "Calculando…" : "Calcular"}</Button>
        </CardContent>
      </Card>

      {informe && (
        <>
          <p className="text-xs text-muted-foreground" data-testid="aviso-tienda">
            {informe.aviso} Periodo: {informe.desde} a {informe.hasta}.
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="totales-tienda">
            <Card><CardHeader className="pb-1"><CardDescription>Vendido</CardDescription><CardTitle>{moneda.format(informe.totalIngreso)}</CardTitle></CardHeader>
              <CardContent className="text-xs text-muted-foreground">Sin costo: {moneda.format(informe.totalIngresoSinCosto)}</CardContent></Card>
            <Card><CardHeader className="pb-1"><CardDescription>Costo</CardDescription><CardTitle>{moneda.format(informe.totalCosto)}</CardTitle></CardHeader>
              <CardContent className="text-xs text-muted-foreground">De lo vendido con costo</CardContent></Card>
            <Card><CardHeader className="pb-1"><CardDescription>Margen</CardDescription>
              <CardTitle className={colorMargen(informe.margenTotal)}>{moneda.format(informe.margenTotal)}</CardTitle></CardHeader>
              <CardContent className="text-xs text-muted-foreground">{pct(informe.margenTotalPct)} de lo vendido con costo</CardContent></Card>
            <Card><CardHeader className="pb-1"><CardDescription>Valor del inventario</CardDescription>
              <CardTitle>{moneda.format(informe.inventario.valor)}</CardTitle></CardHeader>
              <CardContent className="text-xs text-muted-foreground">{informe.inventario.unidades} unidades en bodega</CardContent></Card>
          </div>

          {(informe.unidadesSinCosto > 0 || informe.inventario.unidadesSinCosto > 0) && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" data-testid="alerta-sin-costo">
              {informe.unidadesSinCosto > 0 && (
                <p>{informe.unidadesSinCosto} unidades vendidas en el periodo no tienen costo y no entran al margen.</p>
              )}
              {informe.inventario.unidadesSinCosto > 0 && (
                <p>
                  {informe.inventario.unidadesSinCosto} unidades en bodega ({informe.inventario.variantesSinCosto} variantes) no tienen costo y no suman al valor del inventario.
                  Regístralo en Inventario, con una entrada con costo o con «Costo» en la variante.
                </p>
              )}
            </div>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base">Por producto</CardTitle></CardHeader>
            <CardContent>
              {informe.productos.length === 0 ? (
                <p className="py-4 text-center text-muted-foreground">No hay ventas en el periodo.</p>
              ) : (
                <Table data-testid="tabla-productos">
                  <TableHeader><TableRow>
                    <TableHead>Producto</TableHead><TableHead className="text-right">Unidades</TableHead><TableHead className="text-right">Vendido</TableHead>
                    <TableHead className="text-right">Costo</TableHead><TableHead className="text-right">Margen</TableHead><TableHead className="text-right">%</TableHead>
                    <TableHead>Sin costo</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {informe.productos.map((p) => (
                      <TableRow key={p.productoId}>
                        <TableCell>{p.nombre}</TableCell>
                        <TableCell className="text-right">{p.unidades}</TableCell>
                        <TableCell className="text-right">{moneda.format(p.ingreso)}</TableCell>
                        <TableCell className="text-right">{moneda.format(p.costo)}</TableCell>
                        <TableCell className={`text-right ${colorMargen(p.margen)}`}>{moneda.format(p.margen)}</TableCell>
                        <TableCell className="text-right">{pct(p.margenPct)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {p.unidadesSinCosto > 0 ? `${p.unidadesSinCosto} u. · ${moneda.format(p.ingresoSinCosto)}` : "—"}
                        </TableCell>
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

export default function MargenTiendaPage() {
  return (
    <ProtectedRoute requiredPermission="ver_costos_margen">
      <Contenido />
    </ProtectedRoute>
  );
}
