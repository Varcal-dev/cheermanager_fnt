"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useUser } from "@/context/UserContext";
import { getErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listarCategorias, type CategoriaGasto } from "@/app/lib/gastos";
import { listarCentros, type Centro } from "@/app/lib/centros";
import {
  compararPresupuesto, copiarPresupuesto, guardarPresupuesto, listarPresupuestoAnio, type Comparacion, type LineaPresupuesto,
} from "@/app/lib/presupuesto";

// Presupuesto mensual de gastos contra lo real. Permisos: ver_presupuesto (comparar), gestionar_presupuesto (editar).
// Alerta: el real pasa del presupuesto. Real = gastos no anulados por fecha de emisión.

const moneda = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const pct = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${v.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`);

function mesActual() {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}`;
}

function Estado({ alerta, sinPresupuesto }: { alerta: boolean; sinPresupuesto: boolean }) {
  if (alerta) return <Badge variant="destructive">{sinPresupuesto ? "Sin presupuesto" : "Excede"}</Badge>;
  return <Badge variant="secondary">Dentro</Badge>;
}

function Contenido() {
  const { permissions } = useUser();
  const puedeEditar = permissions.includes("gestionar_presupuesto");
  const [desde, setDesde] = useState(mesActual());
  const [hasta, setHasta] = useState(mesActual());
  const [comparacion, setComparacion] = useState<Comparacion | null>(null);
  const [cargando, setCargando] = useState(false);

  const [mes, setMes] = useState(mesActual());
  const [lineas, setLineas] = useState<LineaPresupuesto[]>([]);
  const [categorias, setCategorias] = useState<CategoriaGasto[]>([]);
  const [centros, setCentros] = useState<Centro[]>([]);
  const [categoriaId, setCategoriaId] = useState("");
  const [centroId, setCentroId] = useState("");
  const [monto, setMonto] = useState("");
  const [sobrescribir, setSobrescribir] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const comparar = useCallback(async () => {
    setCargando(true);
    try {
      setComparacion(await compararPresupuesto(desde, hasta || desde));
    } catch (e) {
      setComparacion(null);
      toast.error(getErrorMessage(e, "No se pudo comparar el presupuesto"));
    } finally {
      setCargando(false);
    }
  }, [desde, hasta]);

  const cargarLineas = useCallback(async () => {
    try {
      setLineas(await listarPresupuestoAnio(Number(mes.slice(0, 4))));
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo cargar el presupuesto"));
    }
  }, [mes]);

  useEffect(() => { comparar(); /* solo al abrir */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { cargarLineas(); }, [cargarLineas]);
  useEffect(() => {
    if (!puedeEditar) return;
    Promise.all([listarCategorias(), listarCentros()]).then(([cs, ce]) => { setCategorias(cs); setCentros(ce.filter((c) => c.activo)); })
      .catch((e) => toast.error(getErrorMessage(e, "No se pudieron cargar categorías y centros")));
  }, [puedeEditar]);

  const nombreCategoria = (id: number) => categorias.find((c) => c.id === id)?.nombre ?? `Categoría ${id}`;
  const nombreCentro = (id: number | null) => (id === null ? "Toda la categoría" : centros.find((c) => c.id === id)?.nombre ?? `Centro ${id}`);
  const delMes = lineas.filter((l) => l.periodo === mes);

  const guardar = async (cat: number, centro: number | null, valor: number) => {
    setOcupado(true);
    try {
      await guardarPresupuesto({ periodo: mes, categoriaId: cat, centroId: centro, monto: valor });
      toast.success(valor === 0 ? "Línea quitada" : "Presupuesto guardado");
      await cargarLineas();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo guardar el presupuesto"));
    } finally {
      setOcupado(false);
    }
  };

  const agregar = async () => {
    const valor = Number(monto);
    if (!categoriaId) return void toast.error("Elige la categoría");
    if (!Number.isFinite(valor) || valor <= 0) return void toast.error("Escribe un monto mayor a cero");
    await guardar(Number(categoriaId), centroId ? Number(centroId) : null, valor);
    setMonto("");
  };

  const copiar = async () => {
    setOcupado(true);
    try {
      const r = await copiarPresupuesto(mes, sobrescribir);
      toast.success(`Copiado al resto del año: ${r.lineas} líneas`);
      await cargarLineas();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo copiar el presupuesto"));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold">Presupuesto de gastos</h1>
        <p className="text-sm text-muted-foreground">Lo presupuestado por mes contra lo real, por categoría y centro de costo.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Presupuesto contra real</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1"><Label htmlFor="desde-mes">Desde</Label>
              <Input id="desde-mes" type="month" value={desde} onChange={(e) => setDesde(e.target.value)} className="w-44" /></div>
            <div className="space-y-1"><Label htmlFor="hasta-mes">Hasta</Label>
              <Input id="hasta-mes" type="month" value={hasta} onChange={(e) => setHasta(e.target.value)} className="w-44" /></div>
            <Button onClick={comparar} disabled={cargando}>{cargando ? "Calculando…" : "Comparar"}</Button>
          </div>

          {comparacion && (
            <>
              <p className="text-xs text-muted-foreground" data-testid="aviso-presupuesto">{comparacion.aviso}</p>
              <div className="flex flex-wrap gap-6 text-sm" data-testid="totales-presupuesto">
                <div><span className="text-muted-foreground">Presupuesto </span><strong>{moneda.format(comparacion.totalPresupuesto)}</strong></div>
                <div><span className="text-muted-foreground">Real </span><strong>{moneda.format(comparacion.totalReal)}</strong></div>
                <div className={comparacion.alerta ? "text-red-600" : ""}>
                  <span className="text-muted-foreground">Desviación </span><strong>{moneda.format(comparacion.desviacion)} ({pct(comparacion.desviacionPct)})</strong>
                </div>
              </div>

              <div>
                <h3 className="mb-1 text-sm font-medium">Por categoría</h3>
                <Table data-testid="tabla-categorias">
                  <TableHeader><TableRow>
                    <TableHead>Categoría</TableHead><TableHead className="text-right">Presupuesto</TableHead><TableHead className="text-right">Real</TableHead>
                    <TableHead className="text-right">Desviación</TableHead><TableHead className="text-right">%</TableHead><TableHead>Estado</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {comparacion.categorias.map((c) => (
                      <TableRow key={c.categoriaId ?? "sin"} className={c.alerta ? "bg-red-50 dark:bg-red-950/20" : ""}>
                        <TableCell>{c.categoria}</TableCell>
                        <TableCell className="text-right">{moneda.format(c.presupuesto)}</TableCell>
                        <TableCell className="text-right">{moneda.format(c.real)}</TableCell>
                        <TableCell className={`text-right ${c.alerta ? "text-red-600" : ""}`}>{moneda.format(c.desviacion)}</TableCell>
                        <TableCell className="text-right">{pct(c.desviacionPct)}</TableCell>
                        <TableCell><Estado alerta={c.alerta} sinPresupuesto={c.sinPresupuesto} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div>
                <h3 className="mb-1 text-sm font-medium">Por categoría y centro</h3>
                <p className="mb-1 text-xs text-muted-foreground">Solo las líneas presupuestadas con centro y el gasto repartido a cada centro; lo sin reparto sale como «Sin asignar».</p>
                <Table data-testid="tabla-detalle">
                  <TableHeader><TableRow>
                    <TableHead>Categoría</TableHead><TableHead>Centro</TableHead><TableHead className="text-right">Presupuesto</TableHead>
                    <TableHead className="text-right">Real</TableHead><TableHead className="text-right">Desviación</TableHead><TableHead>Estado</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {comparacion.detalle.map((d) => (
                      <TableRow key={`${d.categoriaId}-${d.centroId}`} className={d.alerta ? "bg-red-50 dark:bg-red-950/20" : ""}>
                        <TableCell>{d.categoria}</TableCell><TableCell>{d.centro}</TableCell>
                        <TableCell className="text-right">{moneda.format(d.presupuesto)}</TableCell>
                        <TableCell className="text-right">{moneda.format(d.real)}</TableCell>
                        <TableCell className={`text-right ${d.alerta ? "text-red-600" : ""}`}>{moneda.format(d.desviacion)}</TableCell>
                        <TableCell><Estado alerta={d.alerta} sinPresupuesto={d.sinPresupuesto} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Presupuesto del mes</CardTitle>
          <CardDescription>{puedeEditar ? "Escribe una cifra por categoría (y centro si quieres) y cópiala al resto del año." : "Solo consulta."}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1"><Label htmlFor="mes-edicion">Mes</Label>
            <Input id="mes-edicion" type="month" value={mes} onChange={(e) => setMes(e.target.value)} className="w-44" /></div>

          <Table data-testid="tabla-lineas">
            <TableHeader><TableRow>
              <TableHead>Categoría</TableHead><TableHead>Centro</TableHead><TableHead className="text-right">Monto</TableHead>{puedeEditar && <TableHead />}
            </TableRow></TableHeader>
            <TableBody>
              {delMes.length === 0 && <TableRow><TableCell colSpan={4} className="text-muted-foreground">Sin presupuesto este mes.</TableCell></TableRow>}
              {delMes.map((l) => (
                <TableRow key={l.id}>
                  <TableCell>{nombreCategoria(l.categoriaId)}</TableCell><TableCell>{nombreCentro(l.centroId)}</TableCell>
                  <TableCell className="text-right">{moneda.format(l.monto)}</TableCell>
                  {puedeEditar && <TableCell className="text-right">
                    <Button size="sm" variant="outline" disabled={ocupado} onClick={() => guardar(l.categoriaId, l.centroId, 0)}>Quitar</Button></TableCell>}
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {puedeEditar && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1"><Label htmlFor="cat-pres">Categoría</Label>
                  <select id="cat-pres" className="h-9 rounded-md border bg-background px-2 text-sm" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
                    <option value="">Elige…</option>
                    {categorias.filter((c) => c.activa !== false).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select></div>
                <div className="space-y-1"><Label htmlFor="centro-pres">Centro (opcional)</Label>
                  <select id="centro-pres" className="h-9 rounded-md border bg-background px-2 text-sm" value={centroId} onChange={(e) => setCentroId(e.target.value)}>
                    <option value="">Toda la categoría</option>
                    {centros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select></div>
                <div className="space-y-1"><Label htmlFor="monto-pres">Monto</Label>
                  <Input id="monto-pres" type="number" min="0" value={monto} onChange={(e) => setMonto(e.target.value)} className="w-40" /></div>
                <Button onClick={agregar} disabled={ocupado}>Guardar línea</Button>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <Button variant="outline" onClick={copiar} disabled={ocupado || delMes.length === 0}>Copiar al resto del año</Button>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={sobrescribir} onChange={(e) => setSobrescribir(e.target.checked)} />
                  Sobrescribir lo que ya esté presupuestado en los meses siguientes
                </label>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function PresupuestoPage() {
  return (
    <ProtectedRoute requiredPermission="ver_presupuesto">
      <Contenido />
    </ProtectedRoute>
  );
}
