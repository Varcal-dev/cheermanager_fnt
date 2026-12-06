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
import {
  descargarPaquete, entregarPeriodo, guardarCodigoContable, mensajeDeBlob, obtenerFlujo, obtenerPeriodo, reabrirPeriodo, type Flujo, type VistaPeriodo,
} from "@/app/lib/contabilidad";

// Flujo de caja mensual y entrega del mes al contador. Permisos: ver_tesoreria (ver), cerrar_periodo (entregar),
// reabrir_periodo (reabrir), editar_codigo_contable (códigos de las categorías), descargar_paquete_contable (ZIP del mes entregado).

const moneda = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

function mesActual() {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
}
function mesAnterior() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function Contenido() {
  const { permissions } = useUser();
  const puedeCerrar = permissions.includes("cerrar_periodo");
  const puedeReabrir = permissions.includes("reabrir_periodo");
  const puedeCodigos = permissions.includes("editar_codigo_contable");
  const puedePaquete = permissions.includes("descargar_paquete_contable");
  const [periodo, setPeriodo] = useState(mesAnterior());
  const [flujo, setFlujo] = useState<Flujo | null>(null);
  const [vista, setVista] = useState<VistaPeriodo | null>(null);
  const [categorias, setCategorias] = useState<CategoriaGasto[]>([]);
  const [codigos, setCodigos] = useState<Record<number, string>>({});
  const [motivo, setMotivo] = useState("");
  const [reabriendo, setReabriendo] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) return;
    try {
      const [f, v] = await Promise.all([obtenerFlujo(periodo), obtenerPeriodo(periodo)]);
      setFlujo(f);
      setVista(v);
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo cargar el mes"));
      setFlujo(null);
      setVista(null);
    }
  }, [periodo]);

  useEffect(() => { cargar(); }, [cargar]);

  useEffect(() => {
    if (!puedeCodigos) return;
    listarCategorias()
      .then((l) => {
        setCategorias(l);
        setCodigos(Object.fromEntries(l.map((c) => [c.id, c.codigoContable ?? ""])));
      })
      .catch((e) => toast.error(getErrorMessage(e, "No se pudieron cargar las categorías")));
  }, [puedeCodigos]);

  const ejecutar = async (accion: () => Promise<VistaPeriodo>, ok: string) => {
    setOcupado(true);
    try {
      setVista(await accion());
      toast.success(ok);
      setFlujo(await obtenerFlujo(periodo));
      return true;
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo completar la acción"));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const bajarPaquete = async () => {
    if (!vista) return;
    setOcupado(true);
    try {
      await descargarPaquete(periodo, vista.periodo.version);
    } catch (e) {
      toast.error(await mensajeDeBlob(e, "No se pudo descargar el paquete"));
    } finally {
      setOcupado(false);
    }
  };

  const guardarCodigo = async (id: number) => {
    setOcupado(true);
    try {
      await guardarCodigoContable(id, (codigos[id] ?? "").trim());
      setCategorias((l) => l.map((c) => (c.id === id ? { ...c, codigoContable: (codigos[id] ?? "").trim() || null } : c)));
      toast.success("Código guardado");
      setFlujo(await obtenerFlujo(periodo));
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo guardar el código"));
    } finally {
      setOcupado(false);
    }
  };

  const entregado = vista?.periodo.estado === "ENTREGADO";
  const p = vista?.pendientes;
  const hayPendientes = !!p && (p.gastosPorAprobar > 0 || p.gastosSinSoporte > 0 || p.sinConciliar > 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">Contabilidad del mes</h1>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-6">
          <div>
            <Label htmlFor="mes">Mes</Label>
            <Input id="mes" type="month" max={mesActual()} value={periodo} onChange={(e) => setPeriodo(e.target.value)} />
          </div>
          {vista && (
            <div className="flex items-center gap-2" data-testid="estado-mes">
              <Badge variant={entregado ? "default" : "outline"}>{entregado ? "Entregado al contador" : "Abierto"}</Badge>
              {vista.periodo.version > 0 && <span className="text-sm text-muted-foreground">Versión {vista.periodo.version}</span>}
            </div>
          )}
          {vista && !entregado && puedeCerrar && (
            <Button disabled={ocupado || !vista.puedeEntregar} onClick={() => ejecutar(() => entregarPeriodo(periodo), "Mes entregado al contador")}>
              Entregar mes al contador
            </Button>
          )}
          {vista && entregado && puedePaquete && (
            <Button disabled={ocupado} onClick={bajarPaquete}>Descargar paquete (ZIP)</Button>
          )}
          {vista && entregado && puedeReabrir && !reabriendo && (
            <Button variant="outline" disabled={ocupado} onClick={() => setReabriendo(true)}>Reabrir mes</Button>
          )}
        </CardContent>
        {vista && !entregado && !vista.puedeEntregar && (
          <CardContent className="pt-0 text-sm text-muted-foreground">Solo se puede entregar un mes ya terminado.</CardContent>
        )}
        {reabriendo && (
          <CardContent className="flex flex-wrap items-end gap-2 pt-0">
            <div className="min-w-64 flex-1">
              <Label htmlFor="motivo">Motivo de la reapertura</Label>
              <Input id="motivo" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </div>
            <Button disabled={ocupado} onClick={async () => { if (await ejecutar(() => reabrirPeriodo(periodo, motivo.trim()), "Mes reabierto")) { setReabriendo(false); setMotivo(""); } }}>Confirmar reapertura</Button>
            <Button variant="outline" onClick={() => setReabriendo(false)}>Cancelar</Button>
          </CardContent>
        )}
      </Card>

      {entregado && (
        <p className="rounded-md border p-3 text-sm" role="status">
          Este mes está entregado: no se pueden crear ni anular gastos, pagos a terceros, egresos ni traslados con fecha de {periodo}.
          Los cobros siguen protegidos por el cierre de caja diario.
        </p>
      )}

      {hayPendientes && p && (
        <Card data-testid="pendientes">
          <CardHeader>
            <CardTitle>Pendientes del mes</CardTitle>
            <CardDescription>Solo son avisos: no impiden entregar el mes.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {p.gastosPorAprobar > 0 && <p>{p.gastosPorAprobar} gasto(s) por aprobar</p>}
            {p.gastosSinSoporte > 0 && <p>{p.gastosSinSoporte} gasto(s) sin soporte</p>}
            {p.sinConciliar > 0 && <p>{p.sinConciliar} movimiento(s) o pago(s) sin conciliar</p>}
          </CardContent>
        </Card>
      )}

      {flujo && (
        <>
          <p className="text-sm text-muted-foreground">{flujo.aviso}</p>
          <Card>
            <CardHeader><CardTitle>Saldos por cuenta</CardTitle></CardHeader>
            <CardContent>
              <Table data-testid="flujo-cuentas">
                <TableHeader>
                  <TableRow>
                    <TableHead>Cuenta</TableHead><TableHead className="text-right">Saldo inicial</TableHead><TableHead className="text-right">Cobros</TableHead>
                    <TableHead className="text-right">Egresos</TableHead><TableHead className="text-right">Traslados +</TableHead>
                    <TableHead className="text-right">Traslados −</TableHead><TableHead className="text-right">Saldo final</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {flujo.cuentas.map((c) => (
                    <TableRow key={c.cuentaId}>
                      <TableCell>{c.nombre}</TableCell>
                      <TableCell className="text-right">{moneda.format(c.saldoInicial)}</TableCell>
                      <TableCell className="text-right">{moneda.format(c.cobros)}</TableCell>
                      <TableCell className="text-right">{moneda.format(c.egresos)}</TableCell>
                      <TableCell className="text-right">{moneda.format(c.trasladosEntrada)}</TableCell>
                      <TableCell className="text-right">{moneda.format(c.trasladosSalida)}</TableCell>
                      <TableCell className="text-right font-medium">{moneda.format(c.saldoFinal)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="font-semibold" data-testid="flujo-total">
                    <TableCell>Total</TableCell>
                    <TableCell className="text-right">{moneda.format(flujo.saldoInicial)}</TableCell>
                    <TableCell className="text-right">{moneda.format(flujo.totalCobros)}</TableCell>
                    <TableCell className="text-right">{moneda.format(flujo.totalEgresos)}</TableCell>
                    <TableCell className="text-right" colSpan={2}>Flujo neto {moneda.format(flujo.flujoNeto)}</TableCell>
                    <TableCell className="text-right">{moneda.format(flujo.saldoFinal)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              {flujo.descuadreTraslados !== 0 && (
                <p className="mt-2 text-sm text-destructive" role="alert">
                  Los traslados no cuadran: la diferencia entre lo que entra y lo que sale es {moneda.format(flujo.descuadreTraslados)}.
                </p>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Cobros por origen</CardTitle></CardHeader>
              <CardContent>
                <Table data-testid="flujo-cobros">
                  <TableBody>
                    {flujo.cobrosPorOrigen.map((o) => <TableRow key={o.origen}><TableCell>{o.origen}</TableCell><TableCell className="text-right">{moneda.format(o.total)}</TableCell></TableRow>)}
                    {flujo.cobrosPorOrigen.length === 0 && <TableRow><TableCell className="text-muted-foreground">Sin cobros en el mes.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Egresos por categoría</CardTitle></CardHeader>
              <CardContent>
                <Table data-testid="flujo-egresos">
                  <TableBody>
                    {flujo.egresosPorCategoria.map((c) => (
                      <TableRow key={`${c.categoriaId ?? "sin"}`}>
                        <TableCell>{c.nombre}{c.codigoContable && <span className="ml-2 text-xs text-muted-foreground">({c.codigoContable})</span>}</TableCell>
                        <TableCell className="text-right">{moneda.format(c.total)}</TableCell>
                      </TableRow>
                    ))}
                    {flujo.egresosPorCategoria.length === 0 && <TableRow><TableCell className="text-muted-foreground">Sin egresos en el mes.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {vista && vista.historial.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Historial del mes</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm" data-testid="historial">
              {vista.historial.map((h, i) => (
                <li key={i}>
                  {new Date(h.creadoEn).toLocaleString("es-CO")} · {h.tipo === "ENTREGA" ? `Entrega (versión ${h.version})` : "Reapertura"}
                  {h.motivo ? ` — ${h.motivo}` : ""}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {puedeCodigos && (
        <Card>
          <CardHeader>
            <CardTitle>Códigos contables</CardTitle>
            <CardDescription>El contador asigna el código de cada categoría de gasto.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableBody>
                {categorias.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.padreId ? <span className="pl-4">↳ {c.nombre}</span> : c.nombre}</TableCell>
                    <TableCell><Input className="h-8 w-32" aria-label={`Código contable de ${c.nombre}`} maxLength={20} value={codigos[c.id] ?? ""} onChange={(e) => setCodigos({ ...codigos, [c.id]: e.target.value })} /></TableCell>
                    <TableCell>
                      {(codigos[c.id] ?? "") !== (c.codigoContable ?? "") && <Button size="sm" variant="outline" disabled={ocupado} onClick={() => guardarCodigo(c.id)}>Guardar código</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function ContabilidadPage() {
  return (
    <ProtectedRoute requiredPermission="ver_tesoreria">
      <Contenido />
    </ProtectedRoute>
  );
}
