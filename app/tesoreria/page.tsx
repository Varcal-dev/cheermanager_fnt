"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useUser } from "@/context/UserContext";
import { getErrorMessage } from "@/lib/api";
import SoportesPanel from "@/app/components/soportes/SoportesPanel";
import { listarCategorias, listarTerceros, type CategoriaGasto, type Tercero } from "@/app/lib/gastos";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  TIPOS_CUENTA, actualizarCuenta, anularMovimiento, asignarMapeo, crearCuenta, etiquetaOrigen, listarCuentas, listarMapeos,
  listarMovimientos, registrarEgreso, registrarTraslado, type Cuenta, type ResultadoMovimiento, type MapeoMetodo, type PaginaMovimientos, type TipoCuenta,
} from "@/app/lib/tesoreria";

// Tesorería: dónde está el dinero del club. Permisos: ver_tesoreria (consultar) y gestionar_cuentas (crear/editar).
// Es un registro de apoyo para el contador: solo entran los cobros registrados desde esta versión.

const moneda = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const pesos = (n: number) => moneda.format(n);
const TAMANO = 20;

function Contenido() {
  const { permissions } = useUser();
  const puedeGestionar = permissions.includes("gestionar_cuentas");
  const puedeEgresar = permissions.includes("registrar_egreso");
  const puedeAnular = permissions.includes("anular_movimiento");
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const [egreso, setEgreso] = useState({ cuentaId: "", monto: "", fecha: hoy, concepto: "", referencia: "", terceroId: "ninguno", categoriaId: "ninguna" });
  const [terceros, setTerceros] = useState<Tercero[]>([]);
  const [categorias, setCategorias] = useState<CategoriaGasto[]>([]);
  const [soportesDe, setSoportesDe] = useState<{ id: number; concepto: string } | null>(null);
  const [traslado, setTraslado] = useState({ origenId: "", destinoId: "", monto: "", fecha: hoy, concepto: "" });
  const [motivos, setMotivos] = useState<Record<number, string>>({});
  const [cuentas, setCuentas] = useState<Cuenta[] | null>(null);
  const [mapeos, setMapeos] = useState<MapeoMetodo[]>([]);
  const [pagina, setPagina] = useState<PaginaMovimientos | null>(null);
  const [filtroCuenta, setFiltroCuenta] = useState("todas");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [nro, setNro] = useState(0);
  const [nueva, setNueva] = useState({ nombre: "", tipo: "BANCO" as TipoCuenta, saldoInicial: "" });
  const [ocupado, setOcupado] = useState(false);

  const cargarCuentas = useCallback(async () => {
    try {
      const [c, m] = await Promise.all([listarCuentas(), listarMapeos()]);
      setCuentas(c);
      setMapeos(m);
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudieron cargar las cuentas"));
      setCuentas([]);
    }
  }, []);

  const cargarMovimientos = useCallback(async () => {
    try {
      setPagina(await listarMovimientos({
        cuentaId: filtroCuenta === "todas" ? undefined : Number(filtroCuenta),
        desde: desde || undefined, hasta: hasta || undefined, pagina: nro, tamano: TAMANO,
      }));
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudieron cargar los movimientos"));
    }
  }, [filtroCuenta, desde, hasta, nro]);

  useEffect(() => { cargarCuentas(); }, [cargarCuentas]);

  // Terceros y categorías activos para clasificar los egresos. Si el usuario no tiene ver_terceros, el egreso se registra sin tercero.
  useEffect(() => {
    if (!puedeEgresar) return;
    listarCategorias().then((c) => setCategorias(c.filter((x) => x.activa))).catch(() => setCategorias([]));
    if (permissions.includes("ver_terceros")) {
      listarTerceros({ activo: true, pagina: 0, tamano: 100 }).then((p) => setTerceros(p.contenido)).catch(() => setTerceros([]));
    }
  }, [puedeEgresar, permissions]);
  useEffect(() => { cargarMovimientos(); }, [cargarMovimientos]);

  const correr = async (fn: () => Promise<unknown>, ok: string) => {
    setOcupado(true);
    try {
      await fn();
      toast.success(ok);
      await Promise.all([cargarCuentas(), cargarMovimientos()]);
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo completar la acción"));
    } finally {
      setOcupado(false);
    }
  };

  // Egresos y traslados: el aviso (p. ej. saldo negativo) llega en la respuesta.
  const registrar = async (fn: () => Promise<ResultadoMovimiento>, ok: string) => {
    setOcupado(true);
    try {
      const r = await fn();
      toast.success(ok);
      if (r.aviso) toast.warning(r.aviso);
      await Promise.all([cargarCuentas(), cargarMovimientos()]);
      return true;
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo registrar el movimiento"));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const guardarEgreso = async () => {
    const monto = Number(egreso.monto);
    if (!egreso.cuentaId || !(monto > 0) || egreso.concepto.trim().length < 3) {
      toast.error("Elige la cuenta, un monto mayor a cero y escribe el concepto");
      return;
    }
    const ok = await registrar(() => registrarEgreso({
      cuentaId: Number(egreso.cuentaId), monto, fecha: egreso.fecha, concepto: egreso.concepto.trim(),
      referencia: egreso.referencia.trim() || undefined,
      terceroId: egreso.terceroId === "ninguno" ? undefined : Number(egreso.terceroId),
      categoriaId: egreso.categoriaId === "ninguna" ? undefined : Number(egreso.categoriaId),
    }), "Egreso registrado");
    if (ok) setEgreso({ ...egreso, monto: "", concepto: "", referencia: "", terceroId: "ninguno", categoriaId: "ninguna" });
  };

  const guardarTraslado = async () => {
    const monto = Number(traslado.monto);
    if (!traslado.origenId || !traslado.destinoId || !(monto > 0) || traslado.concepto.trim().length < 3) {
      toast.error("Elige las dos cuentas, un monto mayor a cero y escribe el concepto");
      return;
    }
    const ok = await registrar(() => registrarTraslado({
      cuentaOrigenId: Number(traslado.origenId), cuentaDestinoId: Number(traslado.destinoId), monto,
      fecha: traslado.fecha, concepto: traslado.concepto.trim(),
    }), "Traslado registrado");
    if (ok) setTraslado({ ...traslado, monto: "", concepto: "" });
  };

  const anular = async (id: number) => {
    await registrar(() => anularMovimiento(id, motivos[id] ?? ""), "Movimiento anulado");
  };

  const crear = async () => {
    if (!nueva.nombre.trim()) { toast.error("Escribe el nombre de la cuenta"); return; }
    await correr(() => crearCuenta({
      nombre: nueva.nombre.trim(), tipo: nueva.tipo, saldoInicial: nueva.saldoInicial ? Number(nueva.saldoInicial) : 0,
    }), "Cuenta creada");
    setNueva({ nombre: "", tipo: "BANCO", saldoInicial: "" });
  };

  const total = (cuentas ?? []).filter((c) => c.activa).reduce((s, c) => s + c.saldo, 0);
  const activas = (cuentas ?? []).filter((c) => c.activa);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">Tesorería</h1>
        <p className="text-muted-foreground">
          Dónde está el dinero del club: cada pago y cada abono de viaje entra a la cuenta de su método de pago.
          Es un registro de apoyo para el contador; solo incluye los cobros registrados desde que existe Tesorería.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cuentas</CardTitle>
          <CardDescription>Saldo = saldo inicial + movimientos vigentes. Total activo: <strong>{pesos(total)}</strong></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {cuentas === null ? <p className="text-sm text-muted-foreground">Cargando…</p> : (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Cuenta</TableHead><TableHead>Tipo</TableHead><TableHead>Lleva saldo desde</TableHead><TableHead className="text-right">Saldo inicial</TableHead><TableHead className="text-right">Saldo</TableHead><TableHead>Estado</TableHead><TableHead /></TableRow>
              </TableHeader>
              <TableBody>
                {cuentas.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.nombre}</TableCell>
                    <TableCell>{TIPOS_CUENTA.find((t) => t.valor === c.tipo)?.etiqueta ?? c.tipo}</TableCell>
                    <TableCell>{c.fechaCorte ?? "—"}</TableCell>
                    <TableCell className="text-right">{pesos(c.saldoInicial)}</TableCell>
                    <TableCell className={`text-right font-semibold ${c.saldo < 0 ? "text-red-600" : ""}`}>{pesos(c.saldo)}</TableCell>
                    <TableCell>{c.activa ? <Badge variant="secondary">Activa</Badge> : <Badge variant="outline">Desactivada</Badge>}</TableCell>
                    <TableCell className="text-right">
                      {puedeGestionar && (
                        <Button size="sm" variant="ghost" disabled={ocupado}
                          onClick={() => correr(() => actualizarCuenta(c.id, { nombre: c.nombre, tipo: c.tipo, saldoInicial: c.saldoInicial, activa: !c.activa, fechaCorte: c.fechaCorte }),
                            c.activa ? "Cuenta desactivada" : "Cuenta activada")}>
                          {c.activa ? "Desactivar" : "Activar"}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {cuentas.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Aún no hay cuentas.</TableCell></TableRow>}
              </TableBody>
            </Table>
          )}
          {puedeGestionar && (
            <div className="flex flex-wrap items-end gap-2 rounded-md border p-3">
              <div><Label htmlFor="cta-nombre">Nueva cuenta</Label><Input id="cta-nombre" value={nueva.nombre} maxLength={80} onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })} placeholder="Ej. Nequi del club" /></div>
              <div className="w-36">
                <Label>Tipo</Label>
                <Select value={nueva.tipo} onValueChange={(v) => setNueva({ ...nueva, tipo: v as TipoCuenta })}>
                  <SelectTrigger aria-label="Tipo de cuenta"><SelectValue /></SelectTrigger>
                  <SelectContent>{TIPOS_CUENTA.map((t) => <SelectItem key={t.valor} value={t.valor}>{t.etiqueta}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label htmlFor="cta-inicial">Saldo inicial (COP)</Label><Input id="cta-inicial" type="number" min={0} value={nueva.saldoInicial} onChange={(e) => setNueva({ ...nueva, saldoInicial: e.target.value })} /></div>
              <Button disabled={ocupado} onClick={crear}>Crear cuenta</Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Método de pago → cuenta</CardTitle>
          <CardDescription>A qué cuenta entra el dinero de cada método. Cambiarlo solo afecta los cobros nuevos.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Método de pago</TableHead><TableHead>Cuenta</TableHead></TableRow></TableHeader>
            <TableBody>
              {mapeos.map((m) => (
                <TableRow key={m.metodoPagoId}>
                  <TableCell>{m.metodo}</TableCell>
                  <TableCell>
                    {puedeGestionar ? (
                      <Select value={m.cuentaId ? String(m.cuentaId) : ""} disabled={ocupado}
                        onValueChange={(v) => correr(() => asignarMapeo(m.metodoPagoId, Number(v)), "Método actualizado")}>
                        <SelectTrigger className="w-56" aria-label={`Cuenta de ${m.metodo}`}><SelectValue placeholder="Sin cuenta asignada" /></SelectTrigger>
                        <SelectContent>{activas.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent>
                      </Select>
                    ) : (m.cuentaNombre ?? "Sin cuenta asignada")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {puedeEgresar && (
        <Card>
          <CardHeader>
            <CardTitle>Egresos y traslados</CardTitle>
            <CardDescription>
              Un egreso es dinero que sale de una cuenta; un traslado lo mueve entre dos cuentas (no es ingreso ni gasto).
              Con la caja del día cerrada no se registran ni anulan los de cuentas de efectivo. Se permite dejar saldo negativo (con aviso).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-end gap-2 rounded-md border p-3">
              <div className="w-48">
                <Label>Cuenta (egreso)</Label>
                <Select value={egreso.cuentaId} onValueChange={(v) => setEgreso({ ...egreso, cuentaId: v })}>
                  <SelectTrigger aria-label="Cuenta del egreso"><SelectValue placeholder="Elige" /></SelectTrigger>
                  <SelectContent>{activas.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label htmlFor="egr-monto">Monto (COP)</Label><Input id="egr-monto" type="number" min={1} value={egreso.monto} onChange={(e) => setEgreso({ ...egreso, monto: e.target.value })} /></div>
              <div><Label htmlFor="egr-fecha">Fecha</Label><Input id="egr-fecha" type="date" max={hoy} value={egreso.fecha} onChange={(e) => setEgreso({ ...egreso, fecha: e.target.value })} /></div>
              <div><Label htmlFor="egr-concepto">Concepto</Label><Input id="egr-concepto" maxLength={200} value={egreso.concepto} onChange={(e) => setEgreso({ ...egreso, concepto: e.target.value })} placeholder="Ej. Compra de insumos" /></div>
              <div><Label htmlFor="egr-ref">Referencia (opcional)</Label><Input id="egr-ref" maxLength={100} value={egreso.referencia} onChange={(e) => setEgreso({ ...egreso, referencia: e.target.value })} /></div>
              <div className="w-48">
                <Label>Categoría (opcional)</Label>
                <Select value={egreso.categoriaId} onValueChange={(v) => setEgreso({ ...egreso, categoriaId: v })}>
                  <SelectTrigger aria-label="Categoría del egreso"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="ninguna">Sin categoría</SelectItem>{categorias.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {terceros.length > 0 && (
                <div className="w-52">
                  <Label>Tercero (opcional)</Label>
                  <Select value={egreso.terceroId} onValueChange={(v) => setEgreso({ ...egreso, terceroId: v })}>
                    <SelectTrigger aria-label="Tercero del egreso"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="ninguno">Sin tercero</SelectItem>{terceros.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.nombre}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              )}
              <Button disabled={ocupado} onClick={guardarEgreso}>Registrar egreso</Button>
            </div>
            <div className="flex flex-wrap items-end gap-2 rounded-md border p-3">
              <div className="w-44">
                <Label>Desde la cuenta</Label>
                <Select value={traslado.origenId} onValueChange={(v) => setTraslado({ ...traslado, origenId: v })}>
                  <SelectTrigger aria-label="Cuenta de origen"><SelectValue placeholder="Elige" /></SelectTrigger>
                  <SelectContent>{activas.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="w-44">
                <Label>Hacia la cuenta</Label>
                <Select value={traslado.destinoId} onValueChange={(v) => setTraslado({ ...traslado, destinoId: v })}>
                  <SelectTrigger aria-label="Cuenta de destino"><SelectValue placeholder="Elige" /></SelectTrigger>
                  <SelectContent>{activas.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label htmlFor="tra-monto">Monto (COP)</Label><Input id="tra-monto" type="number" min={1} value={traslado.monto} onChange={(e) => setTraslado({ ...traslado, monto: e.target.value })} /></div>
              <div><Label htmlFor="tra-fecha">Fecha</Label><Input id="tra-fecha" type="date" max={hoy} value={traslado.fecha} onChange={(e) => setTraslado({ ...traslado, fecha: e.target.value })} /></div>
              <div><Label htmlFor="tra-concepto">Concepto</Label><Input id="tra-concepto" maxLength={170} value={traslado.concepto} onChange={(e) => setTraslado({ ...traslado, concepto: e.target.value })} placeholder="Ej. Consignación" /></div>
              <Button disabled={ocupado} variant="outline" onClick={guardarTraslado}>Registrar traslado</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Movimientos</CardTitle>
          <CardDescription>Los movimientos anulados quedan visibles pero no suman al saldo.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-52">
              <Label>Cuenta</Label>
              <Select value={filtroCuenta} onValueChange={(v) => { setFiltroCuenta(v); setNro(0); }}>
                <SelectTrigger aria-label="Filtrar por cuenta"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas</SelectItem>
                  {(cuentas ?? []).map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label htmlFor="mov-desde">Desde</Label><Input id="mov-desde" type="date" value={desde} onChange={(e) => { setDesde(e.target.value); setNro(0); }} /></div>
            <div><Label htmlFor="mov-hasta">Hasta</Label><Input id="mov-hasta" type="date" value={hasta} onChange={(e) => { setHasta(e.target.value); setNro(0); }} /></div>
          </div>
          <Table>
            <TableHeader>
              <TableRow><TableHead>Fecha</TableHead><TableHead>Cuenta</TableHead><TableHead>Concepto</TableHead><TableHead>Origen</TableHead><TableHead>Clasificación</TableHead><TableHead className="text-right">Monto</TableHead><TableHead /></TableRow>
            </TableHeader>
            <TableBody>
              {(pagina?.contenido ?? []).map((m) => (
                <TableRow key={m.id} className={m.anulado ? "text-muted-foreground line-through" : ""}>
                  <TableCell>{m.fecha}</TableCell>
                  <TableCell>{m.cuentaNombre}</TableCell>
                  <TableCell>{m.concepto}{m.anulado && <Badge variant="outline" className="ml-2 no-underline">Anulado</Badge>}</TableCell>
                  <TableCell>{etiquetaOrigen(m.origenTipo)}</TableCell>
                  <TableCell className="text-xs">{[m.categoriaNombre, m.terceroNombre].filter(Boolean).join(" · ")}</TableCell>
                  <TableCell className="text-right">{m.tipo === "EGRESO" ? "−" : ""}{pesos(m.monto)}</TableCell>
                  <TableCell>
                    {m.clase === "EGRESO" && (
                      <Button size="sm" variant="outline" className="mr-1 no-underline" onClick={() => setSoportesDe({ id: m.id, concepto: m.concepto })}>Soportes</Button>
                    )}
                    {m.anulado ? (m.motivoAnulacion ? <span className="text-xs no-underline">{m.motivoAnulacion}</span> : null)
                      : puedeAnular && m.clase !== "COBRO" ? (
                        <span className="inline-flex gap-1">
                          <Input className="h-8 w-40" placeholder="Motivo (mín. 5)" aria-label={`Motivo para anular el movimiento ${m.id}`}
                            value={motivos[m.id] ?? ""} onChange={(e) => setMotivos({ ...motivos, [m.id]: e.target.value })} />
                          <Button size="sm" variant="outline" disabled={ocupado || (motivos[m.id] ?? "").trim().length < 5} onClick={() => anular(m.id)}>Anular</Button>
                        </span>
                      ) : null}
                  </TableCell>
                </TableRow>
              ))}
              {pagina && pagina.contenido.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">No hay movimientos con estos filtros.</TableCell></TableRow>}
            </TableBody>
          </Table>
          {pagina && pagina.totalPaginas > 1 && (
            <div className="flex items-center justify-between text-sm">
              <span>Página {pagina.pagina + 1} de {pagina.totalPaginas} · {pagina.totalElementos} movimientos</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={nro === 0} onClick={() => setNro(nro - 1)}>Anterior</Button>
                <Button size="sm" variant="outline" disabled={nro + 1 >= pagina.totalPaginas} onClick={() => setNro(nro + 1)}>Siguiente</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {soportesDe && <SoportesPanel tipo="MOVIMIENTO" entidadId={soportesDe.id} titulo={soportesDe.concepto} />}
    </div>
  );
}

export default function TesoreriaPage() {
  return (
    <ProtectedRoute requiredPermission="ver_tesoreria">
      <Contenido />
    </ProtectedRoute>
  );
}
