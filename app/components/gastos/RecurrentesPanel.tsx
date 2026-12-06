"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { getErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CategoriaGasto, Tercero } from "@/app/lib/gastos";
import { listarCentros, type Centro } from "@/app/lib/centros";
import RepartoEditor, { REPARTO_VACIO, aLineas, errorReparto, type EstadoReparto } from "@/app/components/gastos/RepartoEditor";
import {
  FRECUENCIAS, actualizarRecurrente, aSolicitud, crearRecurrente, etiquetaFrecuencia, generarRecurrentes, listarRecurrentes,
  type Recurrente, type TipoSoporteRecurrente,
} from "@/app/lib/gastos-recurrentes";

// Plantillas de gastos recurrentes: se consultan con ver_gastos y se gestionan con registrar_gasto.
// El trabajo programado las genera cada día; aquí también se puede generar al momento.

const cop = (n: number) => n.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const hoyISO = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
const num = (s: string) => (s.trim() === "" ? 0 : Number(s.replace(",", ".")));

const SOPORTES: { valor: TipoSoporteRecurrente; etiqueta: string }[] = [
  { valor: "DOCUMENTO_SOPORTE", etiqueta: "Documento soporte" },
  { valor: "CUENTA_COBRO", etiqueta: "Cuenta de cobro" },
  { valor: "RECIBO", etiqueta: "Recibo" },
  { valor: "SIN_SOPORTE", etiqueta: "Sin soporte" },
];

const vacio = () => ({
  terceroId: "", categoriaId: "ninguna", concepto: "", subtotal: "", iva: "", retenciones: "", tipoSoporte: "CUENTA_COBRO" as TipoSoporteRecurrente,
  cadaMeses: "1", diaMes: "1", diasParaPagar: "0", desde: hoyISO(), hasta: "", requiereAprobacion: false,
});

interface Props {
  puedeGestionar: boolean;
  terceros: Tercero[];
  categorias: CategoriaGasto[];
  onGenerado: () => void;
}

export default function RecurrentesPanel({ puedeGestionar, terceros, categorias, onGenerado }: Props) {
  const [lista, setLista] = useState<Recurrente[]>([]);
  const [form, setForm] = useState(vacio());
  const [centros, setCentros] = useState<Centro[]>([]);
  const [reparto, setReparto] = useState<EstadoReparto>(REPARTO_VACIO);
  const [editando, setEditando] = useState<Recurrente | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setLista(await listarRecurrentes());
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudieron cargar los gastos recurrentes"));
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  useEffect(() => {
    if (!puedeGestionar) return;
    listarCentros().then(setCentros).catch(() => setCentros([]));
  }, [puedeGestionar]);

  const total = num(form.subtotal) + num(form.iva) - num(form.retenciones);

  const guardar = async () => {
    if (!form.terceroId) return void toast.error("Elige el tercero");
    if (form.concepto.trim().length < 3) return void toast.error("Escribe el concepto del gasto");
    if (total <= 0) return void toast.error("El total debe ser mayor a cero");
    if (!form.desde) return void toast.error("Indica desde cuándo se genera");
    const errReparto = errorReparto(reparto);
    if (errReparto) return void toast.error(errReparto);
    const cuerpo = {
      terceroId: Number(form.terceroId),
      categoriaId: form.categoriaId === "ninguna" ? undefined : Number(form.categoriaId),
      concepto: form.concepto.trim(),
      subtotal: num(form.subtotal), iva: num(form.iva), retenciones: num(form.retenciones),
      tipoSoporte: form.tipoSoporte,
      cadaMeses: Number(form.cadaMeses), diaMes: Number(form.diaMes), diasParaPagar: Number(form.diasParaPagar),
      desde: form.desde, hasta: form.hasta || undefined,
      requiereAprobacion: form.requiereAprobacion, activa: editando ? editando.activa : true,
      reparto: aLineas(reparto),
    };
    setOcupado(true);
    try {
      if (editando) await actualizarRecurrente(editando.id, cuerpo);
      else await crearRecurrente(cuerpo);
      toast.success(editando ? "Gasto recurrente actualizado" : "Gasto recurrente creado");
      setForm(vacio());
      setReparto(REPARTO_VACIO);
      setEditando(null);
      setAbierto(false);
      await cargar();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo guardar el gasto recurrente"));
    } finally {
      setOcupado(false);
    }
  };

  const editar = (r: Recurrente) => {
    setEditando(r);
    setAbierto(true);
    setForm({
      terceroId: String(r.terceroId), categoriaId: r.categoriaId ? String(r.categoriaId) : "ninguna", concepto: r.concepto,
      subtotal: String(r.subtotal), iva: String(r.iva), retenciones: String(r.retenciones), tipoSoporte: r.tipoSoporte,
      cadaMeses: String(r.cadaMeses), diaMes: String(r.diaMes), diasParaPagar: String(r.diasParaPagar),
      desde: r.desde, hasta: r.hasta ?? "", requiereAprobacion: r.requiereAprobacion,
    });
    setReparto({ modo: "porcentaje", lineas: (r.reparto ?? []).map((l) => ({ centroId: String(l.centroId), cantidad: String(l.porcentaje) })) });
  };

  const alternar = async (r: Recurrente) => {
    setOcupado(true);
    try {
      await actualizarRecurrente(r.id, aSolicitud(r, { activa: !r.activa }));
      toast.success(r.activa ? "Gasto recurrente en pausa" : "Gasto recurrente reanudado");
      await cargar();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo cambiar el estado"));
    } finally {
      setOcupado(false);
    }
  };

  const generar = async () => {
    setOcupado(true);
    try {
      const r = await generarRecurrentes();
      toast.success(r.generadas > 0 ? `Se generaron ${r.generadas} gastos` : "No había periodos pendientes por generar");
      r.errores.forEach((m) => toast.warning(m));
      await cargar();
      onGenerado();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudieron generar los gastos"));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Card data-testid="panel-recurrentes">
      <CardHeader>
        <CardTitle>Gastos recurrentes</CardTitle>
        <CardDescription>
          Arriendo, servicios o nómina de contratistas que se repiten. Cada periodo se genera solo, una única vez; si el sistema estuvo apagado, se ponen al día
          los periodos faltantes. Con «Requiere aprobación», cada gasto nace «Por aprobar».
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {puedeGestionar && (
          <div className="flex flex-wrap gap-2">
            {!abierto && <Button onClick={() => setAbierto(true)}>Nuevo gasto recurrente</Button>}
            <Button variant="outline" disabled={ocupado} onClick={generar}>Generar ahora</Button>
          </div>
        )}
        {puedeGestionar && abierto && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-56">
              <Label>Tercero</Label>
              <Select value={form.terceroId} onValueChange={(v) => setForm({ ...form, terceroId: v })}>
                <SelectTrigger aria-label="Tercero del gasto recurrente"><SelectValue placeholder="Elige…" /></SelectTrigger>
                <SelectContent>{terceros.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="w-48">
              <Label>Categoría</Label>
              <Select value={form.categoriaId} onValueChange={(v) => setForm({ ...form, categoriaId: v })}>
                <SelectTrigger aria-label="Categoría del gasto recurrente"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="ninguna">Sin categoría</SelectItem>{categorias.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="min-w-56 flex-1"><Label htmlFor="r-concepto">Concepto</Label><Input id="r-concepto" maxLength={190} value={form.concepto} onChange={(e) => setForm({ ...form, concepto: e.target.value })} /></div>
            <div className="w-32"><Label htmlFor="r-subtotal">Subtotal</Label><Input id="r-subtotal" inputMode="decimal" value={form.subtotal} onChange={(e) => setForm({ ...form, subtotal: e.target.value })} /></div>
            <div className="w-28"><Label htmlFor="r-iva">IVA</Label><Input id="r-iva" inputMode="decimal" value={form.iva} onChange={(e) => setForm({ ...form, iva: e.target.value })} /></div>
            <div className="w-28"><Label htmlFor="r-ret">Retenciones</Label><Input id="r-ret" inputMode="decimal" value={form.retenciones} onChange={(e) => setForm({ ...form, retenciones: e.target.value })} /></div>
            <div className="w-36"><Label>Total</Label><p className="flex h-9 items-center font-semibold" data-testid="total-recurrente">{cop(total)}</p></div>
            <div className="w-44">
              <Label>Soporte</Label>
              <Select value={form.tipoSoporte} onValueChange={(v) => setForm({ ...form, tipoSoporte: v as TipoSoporteRecurrente })}>
                <SelectTrigger aria-label="Soporte del gasto recurrente"><SelectValue /></SelectTrigger>
                <SelectContent>{SOPORTES.map((t) => <SelectItem key={t.valor} value={t.valor}>{t.etiqueta}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="w-40">
              <Label>Frecuencia</Label>
              <Select value={form.cadaMeses} onValueChange={(v) => setForm({ ...form, cadaMeses: v })}>
                <SelectTrigger aria-label="Frecuencia"><SelectValue /></SelectTrigger>
                <SelectContent>{FRECUENCIAS.map((f) => <SelectItem key={f.valor} value={String(f.valor)}>{f.etiqueta}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="w-24"><Label htmlFor="r-dia">Día del mes</Label><Input id="r-dia" type="number" min={1} max={31} value={form.diaMes} onChange={(e) => setForm({ ...form, diaMes: e.target.value })} /></div>
            <div className="w-28"><Label htmlFor="r-dias">Días para pagar</Label><Input id="r-dias" type="number" min={0} max={365} value={form.diasParaPagar} onChange={(e) => setForm({ ...form, diasParaPagar: e.target.value })} /></div>
            <div><Label htmlFor="r-desde">Desde</Label><Input id="r-desde" type="date" value={form.desde} onChange={(e) => setForm({ ...form, desde: e.target.value })} /></div>
            <div><Label htmlFor="r-hasta">Hasta (opcional)</Label><Input id="r-hasta" type="date" value={form.hasta} onChange={(e) => setForm({ ...form, hasta: e.target.value })} /></div>
            <RepartoEditor etiqueta="recurrente" soloPorcentaje centros={centros} value={reparto} onChange={setReparto} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.requiereAprobacion} onChange={(e) => setForm({ ...form, requiereAprobacion: e.target.checked })} />Requiere aprobación</label>
            <Button disabled={ocupado} onClick={guardar}>{editando ? "Guardar cambios" : "Crear gasto recurrente"}</Button>
            <Button variant="outline" onClick={() => { setEditando(null); setForm(vacio()); setReparto(REPARTO_VACIO); setAbierto(false); }}>Cancelar</Button>
          </div>
        )}
        <Table>
          <TableHeader>
            <TableRow><TableHead>Concepto</TableHead><TableHead>Tercero</TableHead><TableHead>Frecuencia</TableHead><TableHead className="text-right">Total</TableHead><TableHead>Último</TableHead><TableHead>Próximo</TableHead><TableHead>Estado</TableHead><TableHead /></TableRow>
          </TableHeader>
          <TableBody>
            {lista.map((r) => (
              <TableRow key={r.id} className={r.activa ? "" : "text-muted-foreground"}>
                <TableCell>{r.concepto}{r.requiereAprobacion && <span className="ml-1 text-xs text-muted-foreground">· con aprobación</span>}</TableCell>
                <TableCell>{r.terceroNombre}</TableCell>
                <TableCell>{etiquetaFrecuencia(r.cadaMeses)}, día {r.diaMes}</TableCell>
                <TableCell className="text-right">{cop(r.total)}</TableCell>
                <TableCell>{r.ultimoPeriodo ?? "—"}</TableCell>
                <TableCell>{r.proximoPeriodo ?? "—"}</TableCell>
                <TableCell><Badge variant={r.activa ? "default" : "outline"}>{r.activa ? "Activo" : "En pausa"}</Badge></TableCell>
                <TableCell className="space-x-1 whitespace-nowrap">
                  {puedeGestionar && <Button size="sm" variant="outline" onClick={() => editar(r)}>Editar</Button>}
                  {puedeGestionar && <Button size="sm" variant="outline" disabled={ocupado} onClick={() => alternar(r)}>{r.activa ? "Pausar" : "Reanudar"}</Button>}
                </TableCell>
              </TableRow>
            ))}
            {lista.length === 0 && <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground">Aún no hay gastos recurrentes.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
