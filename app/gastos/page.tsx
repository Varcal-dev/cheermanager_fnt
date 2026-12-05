"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useUser } from "@/context/UserContext";
import { getErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import RepartoEditor, { REPARTO_VACIO, aLineas, errorReparto, type EstadoReparto } from "@/app/components/gastos/RepartoEditor";
import { guardarReparto, listarCentros, obtenerReparto, type Centro } from "@/app/lib/centros";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import SoportesPanel from "@/app/components/soportes/SoportesPanel";
import RecurrentesPanel from "@/app/components/gastos/RecurrentesPanel";
import { listarCategorias, listarTerceros, type CategoriaGasto, type Tercero } from "@/app/lib/gastos";
import { listarCuentas, type Cuenta } from "@/app/lib/tesoreria";
import {
  ESTADOS_GASTO, TIPOS_SOPORTE_GASTO, anularGasto, anularPagoTercero, aplicarPago, aprobarGasto, rechazarGasto, crearGasto, etiquetaEstadoGasto,
  listarGastos, listarPagosTercero, pagarGasto, saldoTercero,
  type Gasto, type PagoTercero, type PaginaGastos, type SaldoTercero, type TipoSoporteGasto,
} from "@/app/lib/gastos-pagos";

// Gastos y cuentas por pagar: ver_gastos (consultar), registrar_gasto, pagar_gasto, anular_gasto y aprobar_gasto.
// El saldo y el estado los calcula el servidor; aquí no se digitan. Nada se borra: se anula con motivo.

const TAMANO = 20;
const cop = (n: number) => n.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const hoyISO = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
const num = (s: string) => (s.trim() === "" ? 0 : Number(s.replace(",", ".")));

const NUEVO = {
  terceroId: "", categoriaId: "ninguna", concepto: "", fechaEmision: "", fechaVencimiento: "", subtotal: "", iva: "", retenciones: "",
  tipoSoporte: "RECIBO" as TipoSoporteGasto, numeroSoporte: "", cufe: "", pagarAhora: false, cuentaId: "", fechaPago: "", referencia: "",
};

type Accion = { tipo: "pagar" | "anular" | "soportes" | "aprobar" | "rechazar" | "reparto"; gasto: Gasto } | null;

function colorEstado(e: string): "default" | "secondary" | "destructive" | "outline" {
  return e === "VENCIDA" ? "destructive" : e === "PAGADA" ? "secondary" : e === "ANULADA" || e === "RECHAZADA" ? "outline" : e === "POR_APROBAR" ? "secondary" : "default";
}

function Contenido() {
  const { permissions } = useUser();
  const puedeRegistrar = permissions.includes("registrar_gasto");
  const puedePagar = permissions.includes("pagar_gasto");
  const puedeAnular = permissions.includes("anular_gasto");
  const puedeAprobar = permissions.includes("aprobar_gasto");
  const [pagina, setPagina] = useState<PaginaGastos | null>(null);
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState("todos");
  const [nro, setNro] = useState(0);
  const [terceros, setTerceros] = useState<Tercero[]>([]);
  const [categorias, setCategorias] = useState<CategoriaGasto[]>([]);
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [form, setForm] = useState({ ...NUEVO, fechaEmision: hoyISO(), fechaPago: hoyISO() });
  const [accion, setAccion] = useState<Accion>(null);
  const [pago, setPago] = useState({ cuentaId: "", fecha: hoyISO(), monto: "", referencia: "", motivo: "" });
  const [saldo, setSaldo] = useState<SaldoTercero | null>(null);
  const [aFavor, setAFavor] = useState<PagoTercero[]>([]);
  const [pagosTercero, setPagosTercero] = useState<PagoTercero[]>([]);
  const [motivoPago, setMotivoPago] = useState<Record<number, string>>({});
  const [anticipo, setAnticipo] = useState({ terceroId: "", cuentaId: "", fecha: hoyISO(), monto: "", referencia: "" });
  const [ajuste, setAjuste] = useState({ subtotal: "", iva: "", retenciones: "" });
  const [ocupado, setOcupado] = useState(false);
  const [centros, setCentros] = useState<Centro[]>([]);
  const [repartoNuevo, setRepartoNuevo] = useState<EstadoReparto>(REPARTO_VACIO);
  const [repartoGasto, setRepartoGasto] = useState<EstadoReparto>(REPARTO_VACIO);

  const cargar = useCallback(async () => {
    try {
      setPagina(await listarGastos({ q: q.trim() || undefined, estado: estado === "todos" ? undefined : estado, pagina: nro, tamano: TAMANO }));
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudieron cargar los gastos"));
      setPagina({ contenido: [], pagina: 0, tamano: TAMANO, totalElementos: 0, totalPaginas: 0 });
    }
  }, [q, estado, nro]);

  useEffect(() => { cargar(); }, [cargar]);

  // Catálogos para los formularios. Cada uno es opcional: si falta el permiso, el formulario avisa.
  useEffect(() => {
    if (!puedeRegistrar && !puedePagar) return;
    if (permissions.includes("ver_terceros")) listarTerceros({ activo: true, pagina: 0, tamano: 100 }).then((p) => setTerceros(p.contenido)).catch(() => setTerceros([]));
    listarCategorias().then((c) => setCategorias(c.filter((x) => x.activa))).catch(() => setCategorias([]));
    listarCuentas().then((c) => setCuentas(c.filter((x) => x.activa))).catch(() => setCuentas([]));
    listarCentros().then(setCentros).catch(() => setCentros([]));
  }, [puedeRegistrar, puedePagar, permissions]);

  const totalNuevo = useMemo(() => num(form.subtotal) + num(form.iva) - num(form.retenciones), [form.subtotal, form.iva, form.retenciones]);

  const ejecutar = async (fn: () => Promise<{ aviso?: string | null } | unknown>, ok: string) => {
    setOcupado(true);
    try {
      const r = (await fn()) as { aviso?: string | null } | undefined;
      toast.success(ok);
      if (r && typeof r === "object" && "aviso" in r && r.aviso) toast.warning(r.aviso);
      await cargar();
      return true;
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo completar la acción"));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const registrar = async () => {
    if (!form.terceroId) return void toast.error("Elige el tercero");
    if (form.concepto.trim().length < 3) return void toast.error("Escribe el concepto del gasto");
    if (!form.fechaVencimiento) return void toast.error("Indica la fecha de vencimiento");
    if (totalNuevo <= 0) return void toast.error("El total debe ser mayor a cero");
    if (form.pagarAhora && !form.cuentaId) return void toast.error("Elige la cuenta desde la que se paga");
    const errReparto = errorReparto(repartoNuevo, totalNuevo);
    if (errReparto) return void toast.error(errReparto);
    const ok = await ejecutar(() => crearGasto({
      terceroId: Number(form.terceroId),
      categoriaId: form.categoriaId === "ninguna" ? undefined : Number(form.categoriaId),
      concepto: form.concepto.trim(),
      fechaEmision: form.fechaEmision,
      fechaVencimiento: form.fechaVencimiento,
      subtotal: num(form.subtotal),
      iva: num(form.iva),
      retenciones: num(form.retenciones),
      tipoSoporte: form.tipoSoporte,
      numeroSoporte: form.numeroSoporte.trim() || undefined,
      cufe: form.tipoSoporte === "FACTURA_ELECTRONICA" ? form.cufe.trim() || undefined : undefined,
      pagarAhora: form.pagarAhora ? { cuentaId: Number(form.cuentaId), fecha: form.fechaPago, referencia: form.referencia.trim() || undefined } : undefined,
      reparto: repartoNuevo.lineas.length > 0 ? aLineas(repartoNuevo) : undefined,
    }), form.pagarAhora ? "Gasto registrado y pagado" : "Gasto registrado");
    if (ok) {
      setForm({ ...NUEVO, fechaEmision: hoyISO(), fechaPago: hoyISO(), tipoSoporte: form.tipoSoporte });
      setRepartoNuevo(REPARTO_VACIO);
    }
  };

  const abrir = async (tipo: "pagar" | "anular" | "soportes" | "aprobar" | "rechazar" | "reparto", g: Gasto) => {
    setAccion({ tipo, gasto: g });
    setAjuste({ subtotal: String(g.subtotal), iva: String(g.iva), retenciones: String(g.retenciones) });
    setPago({ cuentaId: "", fecha: hoyISO(), monto: String(g.saldo), referencia: "", motivo: "" });
    setSaldo(null);
    setAFavor([]);
    setPagosTercero([]);
    if (tipo === "reparto") {
      setRepartoGasto(REPARTO_VACIO);
      try {
        const r = await obtenerReparto(g.id);
        // Se carga por valor: es lo que suma exactamente el total del gasto.
        setRepartoGasto({ modo: "valor", lineas: r.lineas.map((l) => ({ centroId: String(l.centroId), cantidad: String(l.valor ?? "") })) });
      } catch (e) {
        toast.error(getErrorMessage(e, "No se pudo cargar el reparto"));
      }
    }
    if (tipo === "pagar") {
      try {
        const [s, ps] = await Promise.all([saldoTercero(g.terceroId), listarPagosTercero(g.terceroId)]);
        setSaldo(s);
        setAFavor(ps.filter((p) => !p.anulado && p.disponible > 0));
        setPagosTercero(ps.filter((p) => !p.anulado));
      } catch {
        // el saldo a favor es informativo: si falla, se puede pagar igual
      }
    }
  };

  const guardarRepartoGasto = async () => {
    if (accion?.tipo !== "reparto") return;
    const err = errorReparto(repartoGasto, accion.gasto.total);
    if (err) return void toast.error(err);
    if (await ejecutar(() => guardarReparto(accion.gasto.id, aLineas(repartoGasto)), repartoGasto.lineas.length ? "Reparto guardado" : "Reparto quitado: el gasto queda sin asignar")) setAccion(null);
  };

  const pagar = async () => {
    if (!accion) return;
    const monto = num(pago.monto);
    if (!pago.cuentaId) return void toast.error("Elige la cuenta desde la que se paga");
    if (monto <= 0 || monto > accion.gasto.saldo) return void toast.error(`El valor debe ser mayor a cero y no superar el saldo (${cop(accion.gasto.saldo)})`);
    const ok = await ejecutar(() => pagarGasto({
      terceroId: accion.gasto.terceroId, cuentaId: Number(pago.cuentaId), fecha: pago.fecha, monto,
      referencia: pago.referencia.trim() || undefined, aplicaciones: [{ obligacionId: accion.gasto.id, monto }],
    }), "Pago registrado");
    if (ok) setAccion(null);
  };

  const usarAFavor = async (p: PagoTercero) => {
    if (!accion) return;
    const monto = Math.min(p.disponible, accion.gasto.saldo);
    const ok = await ejecutar(() => aplicarPago(p.id, [{ obligacionId: accion.gasto.id, monto }]), "Saldo a favor aplicado");
    if (ok) setAccion(null);
  };

  const anularPago = async (p: PagoTercero) => {
    if (!accion) return;
    const ok = await ejecutar(() => anularPagoTercero(p.id, (motivoPago[p.id] ?? "").trim()), "Pago anulado");
    if (ok) setAccion(null);
  };

  const anular = async () => {
    if (!accion) return;
    const ok = await ejecutar(() => anularGasto(accion.gasto.id, pago.motivo.trim()), "Gasto anulado");
    if (ok) setAccion(null);
  };

  const totalAjuste = num(ajuste.subtotal) + num(ajuste.iva) - num(ajuste.retenciones);

  const aprobar = async () => {
    if (!accion) return;
    if (totalAjuste <= 0) return void toast.error("El total debe ser mayor a cero");
    const g = accion.gasto;
    const cambio = num(ajuste.subtotal) !== g.subtotal || num(ajuste.iva) !== g.iva || num(ajuste.retenciones) !== g.retenciones;
    const ok = await ejecutar(
      () => aprobarGasto(g.id, cambio ? { subtotal: num(ajuste.subtotal), iva: num(ajuste.iva), retenciones: num(ajuste.retenciones) } : undefined),
      "Gasto aprobado",
    );
    if (ok) setAccion(null);
  };

  const rechazar = async () => {
    if (!accion) return;
    const ok = await ejecutar(() => rechazarGasto(accion.gasto.id, pago.motivo.trim()), "Gasto rechazado");
    if (ok) setAccion(null);
  };

  const registrarAnticipo = async () => {
    if (!anticipo.terceroId || !anticipo.cuentaId) return void toast.error("Elige el tercero y la cuenta");
    const monto = num(anticipo.monto);
    if (monto <= 0) return void toast.error("El monto debe ser mayor a cero");
    const ok = await ejecutar(() => pagarGasto({
      terceroId: Number(anticipo.terceroId), cuentaId: Number(anticipo.cuentaId), fecha: anticipo.fecha, monto,
      referencia: anticipo.referencia.trim() || undefined, aplicaciones: [],
    }), "Anticipo registrado");
    if (ok) setAnticipo({ ...anticipo, monto: "", referencia: "" });
  };

  const sinTerceros = (puedeRegistrar || puedePagar) && terceros.length === 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">Gastos y cuentas por pagar</h1>

      {puedeRegistrar && (
        <Card>
          <CardHeader>
            <CardTitle>Nuevo gasto</CardTitle>
            <CardDescription>
              Subtotal, IVA y retenciones se copian del soporte. El total (subtotal + IVA − retenciones) es lo que se le paga al tercero.
              {sinTerceros && " Para elegir un tercero necesitas el permiso de ver terceros y tener al menos uno activo."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-2">
            <div className="w-56">
              <Label>Tercero</Label>
              <Select value={form.terceroId} onValueChange={(v) => setForm({ ...form, terceroId: v })}>
                <SelectTrigger aria-label="Tercero del gasto"><SelectValue placeholder="Elige…" /></SelectTrigger>
                <SelectContent>{terceros.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="w-48">
              <Label>Categoría</Label>
              <Select value={form.categoriaId} onValueChange={(v) => setForm({ ...form, categoriaId: v })}>
                <SelectTrigger aria-label="Categoría del gasto"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="ninguna">Sin categoría</SelectItem>{categorias.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="min-w-56 flex-1"><Label htmlFor="g-concepto">Concepto</Label><Input id="g-concepto" maxLength={200} value={form.concepto} onChange={(e) => setForm({ ...form, concepto: e.target.value })} /></div>
            <div><Label htmlFor="g-emision">Emisión</Label><Input id="g-emision" type="date" value={form.fechaEmision} onChange={(e) => setForm({ ...form, fechaEmision: e.target.value })} /></div>
            <div><Label htmlFor="g-vence">Vencimiento</Label><Input id="g-vence" type="date" value={form.fechaVencimiento} onChange={(e) => setForm({ ...form, fechaVencimiento: e.target.value })} /></div>
            <div className="w-32"><Label htmlFor="g-subtotal">Subtotal</Label><Input id="g-subtotal" inputMode="decimal" value={form.subtotal} onChange={(e) => setForm({ ...form, subtotal: e.target.value })} /></div>
            <div className="w-28"><Label htmlFor="g-iva">IVA</Label><Input id="g-iva" inputMode="decimal" value={form.iva} onChange={(e) => setForm({ ...form, iva: e.target.value })} /></div>
            <div className="w-28"><Label htmlFor="g-ret">Retenciones</Label><Input id="g-ret" inputMode="decimal" value={form.retenciones} onChange={(e) => setForm({ ...form, retenciones: e.target.value })} /></div>
            <div className="w-36"><Label>Total</Label><p className="flex h-9 items-center font-semibold" data-testid="total-nuevo">{cop(totalNuevo)}</p></div>
            <div className="w-48">
              <Label>Soporte</Label>
              <Select value={form.tipoSoporte} onValueChange={(v) => setForm({ ...form, tipoSoporte: v as TipoSoporteGasto })}>
                <SelectTrigger aria-label="Tipo de soporte"><SelectValue /></SelectTrigger>
                <SelectContent>{TIPOS_SOPORTE_GASTO.map((t) => <SelectItem key={t.valor} value={t.valor}>{t.etiqueta}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {form.tipoSoporte !== "SIN_SOPORTE" && (
              <div className="w-40"><Label htmlFor="g-numero">Número del soporte</Label><Input id="g-numero" maxLength={60} value={form.numeroSoporte} onChange={(e) => setForm({ ...form, numeroSoporte: e.target.value })} /></div>
            )}
            {form.tipoSoporte === "FACTURA_ELECTRONICA" && (
              <div className="min-w-64 flex-1"><Label htmlFor="g-cufe">CUFE</Label><Input id="g-cufe" maxLength={100} value={form.cufe} onChange={(e) => setForm({ ...form, cufe: e.target.value })} /></div>
            )}
            <RepartoEditor etiqueta="nuevo" centros={centros} value={repartoNuevo} onChange={setRepartoNuevo} total={totalNuevo} />
            {puedePagar && (
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.pagarAhora} onChange={(e) => setForm({ ...form, pagarAhora: e.target.checked })} />Pagar ahora</label>
            )}
            {form.pagarAhora && (
              <>
                <div className="w-48">
                  <Label>Cuenta de pago</Label>
                  <Select value={form.cuentaId} onValueChange={(v) => setForm({ ...form, cuentaId: v })}>
                    <SelectTrigger aria-label="Cuenta desde la que se paga"><SelectValue placeholder="Elige…" /></SelectTrigger>
                    <SelectContent>{cuentas.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label htmlFor="g-fpago">Fecha de pago</Label><Input id="g-fpago" type="date" value={form.fechaPago} onChange={(e) => setForm({ ...form, fechaPago: e.target.value })} /></div>
                <div className="w-40"><Label htmlFor="g-ref">Referencia</Label><Input id="g-ref" maxLength={100} value={form.referencia} onChange={(e) => setForm({ ...form, referencia: e.target.value })} /></div>
              </>
            )}
            <Button disabled={ocupado} onClick={registrar}>{form.pagarAhora ? "Registrar y pagar" : "Registrar gasto"}</Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Cuentas por pagar</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <div><Label htmlFor="g-q">Buscar</Label><Input id="g-q" placeholder="Concepto" value={q} onChange={(e) => { setQ(e.target.value); setNro(0); }} /></div>
            <div className="w-44">
              <Label>Estado</Label>
              <Select value={estado} onValueChange={(v) => { setEstado(v); setNro(0); }}>
                <SelectTrigger aria-label="Filtrar por estado"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="todos">Todos</SelectItem>{ESTADOS_GASTO.map((e) => <SelectItem key={e.valor} value={e.valor}>{e.etiqueta}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow><TableHead>Vence</TableHead><TableHead>Tercero</TableHead><TableHead>Concepto</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="text-right">Saldo</TableHead><TableHead>Estado</TableHead><TableHead /></TableRow>
            </TableHeader>
            <TableBody>
              {(pagina?.contenido ?? []).map((g) => (
                <TableRow key={g.id} className={g.anulada ? "text-muted-foreground" : ""}>
                  <TableCell>{g.fechaVencimiento}</TableCell>
                  <TableCell>{g.terceroNombre}</TableCell>
                  <TableCell>
                    {g.concepto}
                    {g.recurrenteId && <span className="ml-1 text-xs text-muted-foreground">· recurrente {g.periodo}</span>}
                    {g.categoriaNombre && <span className="ml-1 text-xs text-muted-foreground">· {g.categoriaNombre}</span>}
                    {g.advertencia && <span className="block text-xs text-amber-600">{g.advertencia}</span>}
                  </TableCell>
                  <TableCell className="text-right">{cop(g.total)}</TableCell>
                  <TableCell className="text-right">{cop(g.saldo)}</TableCell>
                  <TableCell><Badge variant={colorEstado(g.estado)}>{etiquetaEstadoGasto(g.estado)}</Badge></TableCell>
                  <TableCell className="space-x-1 whitespace-nowrap">
                    {g.estado === "POR_APROBAR" && puedeAprobar && <Button size="sm" onClick={() => abrir("aprobar", g)}>Aprobar</Button>}
                    {g.estado === "POR_APROBAR" && puedeAprobar && <Button size="sm" variant="outline" onClick={() => abrir("rechazar", g)}>Rechazar</Button>}
                    {(puedePagar || puedeAnular) && !g.anulada && g.estado !== "POR_APROBAR" && <Button size="sm" variant={g.saldo > 0 && puedePagar ? "default" : "outline"} onClick={() => abrir("pagar", g)}>{g.saldo > 0 && puedePagar ? "Pagar" : "Pagos"}</Button>}
                    {puedeRegistrar && !g.anulada && <Button size="sm" variant="outline" onClick={() => abrir("reparto", g)}>Centros</Button>}
                    <Button size="sm" variant="outline" onClick={() => abrir("soportes", g)}>Soportes</Button>
                    {puedeAnular && !g.anulada && g.estado !== "POR_APROBAR" && <Button size="sm" variant="outline" onClick={() => abrir("anular", g)}>Anular</Button>}
                  </TableCell>
                </TableRow>
              ))}
              {pagina && pagina.contenido.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">No hay gastos con estos filtros.</TableCell></TableRow>}
            </TableBody>
          </Table>
          {pagina && pagina.totalPaginas > 1 && (
            <div className="flex items-center justify-between text-sm">
              <span>Página {pagina.pagina + 1} de {pagina.totalPaginas} · {pagina.totalElementos} gastos</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={nro === 0} onClick={() => setNro(nro - 1)}>Anterior</Button>
                <Button size="sm" variant="outline" disabled={nro + 1 >= pagina.totalPaginas} onClick={() => setNro(nro + 1)}>Siguiente</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {accion?.tipo === "reparto" && (
        <Card data-testid="panel-reparto">
          <CardHeader>
            <CardTitle>Centros de costo de «{accion.gasto.concepto}»</CardTitle>
            <CardDescription>Total {cop(accion.gasto.total)}. El reparto debe sumar el total del gasto; sin reparto queda «sin asignar».</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <RepartoEditor etiqueta="gasto" centros={centros} value={repartoGasto} onChange={setRepartoGasto} total={accion.gasto.total} />
            <div className="flex gap-2">
              <Button disabled={ocupado} onClick={guardarRepartoGasto}>Guardar reparto</Button>
              <Button variant="outline" onClick={() => setAccion(null)}>Cancelar</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {accion?.tipo === "pagar" && (
        <Card data-testid="panel-pagar">
          <CardHeader>
            <CardTitle>Pagos de «{accion.gasto.concepto}»</CardTitle>
            <CardDescription>Saldo {cop(accion.gasto.saldo)}. Un abono parcial deja el resto por pagar.{saldo && saldo.saldoAFavor > 0 && ` Este tercero tiene ${cop(saldo.saldoAFavor)} a favor.`}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {puedePagar && accion.gasto.saldo > 0 && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-48">
                <Label>Cuenta</Label>
                <Select value={pago.cuentaId} onValueChange={(v) => setPago({ ...pago, cuentaId: v })}>
                  <SelectTrigger aria-label="Cuenta del pago"><SelectValue placeholder="Elige…" /></SelectTrigger>
                  <SelectContent>{cuentas.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label htmlFor="p-fecha">Fecha</Label><Input id="p-fecha" type="date" value={pago.fecha} onChange={(e) => setPago({ ...pago, fecha: e.target.value })} /></div>
              <div className="w-36"><Label htmlFor="p-monto">Valor a pagar</Label><Input id="p-monto" inputMode="decimal" value={pago.monto} onChange={(e) => setPago({ ...pago, monto: e.target.value })} /></div>
              <div className="w-40"><Label htmlFor="p-ref">Referencia</Label><Input id="p-ref" maxLength={100} value={pago.referencia} onChange={(e) => setPago({ ...pago, referencia: e.target.value })} /></div>
              <Button disabled={ocupado} onClick={pagar}>Registrar pago</Button>
              <Button variant="outline" onClick={() => setAccion(null)}>Cancelar</Button>
            </div>
            )}
            {puedeAnular && pagosTercero.length > 0 && (
              <div className="space-y-2 text-sm">
                <p className="font-medium">Pagos vigentes a este tercero</p>
                {pagosTercero.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-2">
                    <span>{p.fecha} · {cop(p.monto)} · {p.tipo === "ANTICIPO" ? "Anticipo" : "Pago"}{p.referencia ? ` · ${p.referencia}` : ""}</span>
                    <Input className="h-8 w-44" placeholder="Motivo (mín. 5)" aria-label={`Motivo para anular el pago del ${p.fecha}`}
                      value={motivoPago[p.id] ?? ""} onChange={(e) => setMotivoPago({ ...motivoPago, [p.id]: e.target.value })} />
                    <Button size="sm" variant="outline" disabled={ocupado || (motivoPago[p.id] ?? "").trim().length < 5} onClick={() => anularPago(p)}>Anular pago</Button>
                  </div>
                ))}
              </div>
            )}
            {aFavor.length > 0 && puedePagar && accion.gasto.saldo > 0 && (
              <div className="space-y-1 text-sm">
                <p className="font-medium">Saldo a favor de este tercero</p>
                {aFavor.map((p) => (
                  <div key={p.id} className="flex items-center gap-2">
                    <span>{p.fecha} · {cop(p.disponible)} disponibles{p.referencia ? ` · ${p.referencia}` : ""}</span>
                    {puedePagar && <Button size="sm" variant="outline" disabled={ocupado} onClick={() => usarAFavor(p)}>Aplicar a este gasto</Button>}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {accion?.tipo === "anular" && (
        <Card data-testid="panel-anular">
          <CardHeader>
            <CardTitle>Anular «{accion.gasto.concepto}»</CardTitle>
            <CardDescription>El gasto queda en el historial. Si tiene pagos aplicados, anula primero esos pagos.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-2">
            <div className="min-w-64 flex-1"><Label htmlFor="a-motivo">Motivo</Label><Input id="a-motivo" maxLength={300} value={pago.motivo} onChange={(e) => setPago({ ...pago, motivo: e.target.value })} /></div>
            <Button disabled={ocupado || pago.motivo.trim().length < 5} onClick={anular}>Anular gasto</Button>
            <Button variant="outline" onClick={() => setAccion(null)}>Cancelar</Button>
          </CardContent>
        </Card>
      )}

      {accion?.tipo === "aprobar" && (
        <Card data-testid="panel-aprobar">
          <CardHeader>
            <CardTitle>Aprobar «{accion.gasto.concepto}»</CardTitle>
            <CardDescription>Mientras está pendiente puedes corregir los valores. Una vez aprobado, el valor queda fijo y el gasto se puede pagar.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-2">
            <div className="w-32"><Label htmlFor="ap-subtotal">Subtotal</Label><Input id="ap-subtotal" inputMode="decimal" value={ajuste.subtotal} onChange={(e) => setAjuste({ ...ajuste, subtotal: e.target.value })} /></div>
            <div className="w-28"><Label htmlFor="ap-iva">IVA</Label><Input id="ap-iva" inputMode="decimal" value={ajuste.iva} onChange={(e) => setAjuste({ ...ajuste, iva: e.target.value })} /></div>
            <div className="w-28"><Label htmlFor="ap-ret">Retenciones</Label><Input id="ap-ret" inputMode="decimal" value={ajuste.retenciones} onChange={(e) => setAjuste({ ...ajuste, retenciones: e.target.value })} /></div>
            <div className="w-36"><Label>Total</Label><p className="flex h-9 items-center font-semibold" data-testid="total-aprobar">{cop(totalAjuste)}</p></div>
            <Button disabled={ocupado} onClick={aprobar}>Confirmar aprobación</Button>
            <Button variant="outline" onClick={() => setAccion(null)}>Cancelar</Button>
          </CardContent>
        </Card>
      )}

      {accion?.tipo === "rechazar" && (
        <Card data-testid="panel-rechazar">
          <CardHeader>
            <CardTitle>Rechazar «{accion.gasto.concepto}»</CardTitle>
            <CardDescription>El gasto queda en el historial como rechazado y ese periodo no se vuelve a generar.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-2">
            <div className="min-w-64 flex-1"><Label htmlFor="r-motivo">Motivo</Label><Input id="r-motivo" maxLength={300} value={pago.motivo} onChange={(e) => setPago({ ...pago, motivo: e.target.value })} /></div>
            <Button disabled={ocupado || pago.motivo.trim().length < 5} onClick={rechazar}>Rechazar gasto</Button>
            <Button variant="outline" onClick={() => setAccion(null)}>Cancelar</Button>
          </CardContent>
        </Card>
      )}

      {accion?.tipo === "soportes" && <SoportesPanel tipo="OBLIGACION" entidadId={accion.gasto.id} titulo={accion.gasto.concepto} />}

      <RecurrentesPanel puedeGestionar={puedeRegistrar} terceros={terceros} categorias={categorias} onGenerado={cargar} />

      {puedePagar && (
        <Card>
          <CardHeader>
            <CardTitle>Anticipo a un tercero</CardTitle>
            <CardDescription>Dinero que se entrega antes de tener la factura. Queda como saldo a favor y se aplica después a sus gastos.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-2">
            <div className="w-56">
              <Label>Tercero</Label>
              <Select value={anticipo.terceroId} onValueChange={(v) => setAnticipo({ ...anticipo, terceroId: v })}>
                <SelectTrigger aria-label="Tercero del anticipo"><SelectValue placeholder="Elige…" /></SelectTrigger>
                <SelectContent>{terceros.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="w-48">
              <Label>Cuenta</Label>
              <Select value={anticipo.cuentaId} onValueChange={(v) => setAnticipo({ ...anticipo, cuentaId: v })}>
                <SelectTrigger aria-label="Cuenta del anticipo"><SelectValue placeholder="Elige…" /></SelectTrigger>
                <SelectContent>{cuentas.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label htmlFor="an-fecha">Fecha</Label><Input id="an-fecha" type="date" value={anticipo.fecha} onChange={(e) => setAnticipo({ ...anticipo, fecha: e.target.value })} /></div>
            <div className="w-36"><Label htmlFor="an-monto">Monto</Label><Input id="an-monto" inputMode="decimal" value={anticipo.monto} onChange={(e) => setAnticipo({ ...anticipo, monto: e.target.value })} /></div>
            <div className="w-40"><Label htmlFor="an-ref">Referencia</Label><Input id="an-ref" maxLength={100} value={anticipo.referencia} onChange={(e) => setAnticipo({ ...anticipo, referencia: e.target.value })} /></div>
            <Button disabled={ocupado} onClick={registrarAnticipo}>Registrar anticipo</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function GastosPage() {
  return (
    <ProtectedRoute requiredPermission="ver_gastos">
      <Contenido />
    </ProtectedRoute>
  );
}
