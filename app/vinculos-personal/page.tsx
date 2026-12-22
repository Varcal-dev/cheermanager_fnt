"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import ProtectedRoute from "@/components/ProtectedRoute";
import { api, getErrorMessage } from "@/lib/api";
import { useUser } from "@/context/UserContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listarTerceros, type Tercero } from "@/app/lib/gastos";
import {
  MODALIDADES, UNIDADES, anularVinculo, crearVinculo, etiquetaModalidad, etiquetaUnidad, listarVinculos, terminarVinculo,
  type Modalidad, type UnidadValor, type Vinculo,
} from "@/app/lib/vinculos-personal";
import { hoyBogota } from "@/app/lib/formato";

// Vínculos del personal (F3 3.1): quién trabaja con el club, bajo qué modalidad, desde cuándo y a qué valor.
// Datos personales y valores pactados: se ven con ver_vinculos_personal y se cambian con gestionar_vinculos_personal.
// Un entrenador no puede tener dos vínculos vigentes a la vez; un cambio de tarifa es un vínculo nuevo.

interface EntrenadorOpcion { id: number; persona: { nombre: string; apellidos: string } }

const moneda = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const hoyISO = () => hoyBogota();
const VACIO = { entrenadorId: "", modalidad: "PRESTACION_SERVICIOS" as Modalidad, desde: hoyISO(), hasta: "", valor: "", unidad: "HORA" as UnidadValor, terceroId: "", descripcion: "", cerrarVigente: false };
const colorEstado: Record<string, "default" | "secondary" | "outline" | "destructive"> = { VIGENTE: "default", FUTURO: "outline", TERMINADO: "secondary", ANULADO: "destructive" };

function Contenido() {
  const { permissions } = useUser();
  const puedeGestionar = permissions.includes("gestionar_vinculos_personal");
  const puedeVerTerceros = permissions.includes("ver_terceros");
  const [lista, setLista] = useState<Vinculo[]>([]);
  const [entrenadores, setEntrenadores] = useState<EntrenadorOpcion[]>([]);
  const [terceros, setTerceros] = useState<Tercero[]>([]);
  const [filtro, setFiltro] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState(VACIO);
  const [terminando, setTerminando] = useState<Vinculo | null>(null);
  const [fin, setFin] = useState(hoyISO());
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setLista(await listarVinculos(filtro ? Number(filtro) : undefined));
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudieron cargar los vínculos"));
    }
  }, [filtro]);

  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    api.get<EntrenadorOpcion[]>("/api/entrenadores").then((r) => setEntrenadores(r.data)).catch(() => setEntrenadores([]));
    if (puedeVerTerceros) {
      listarTerceros({ activo: true, pagina: 0, tamano: 100 }).then((p) => setTerceros(p.contenido)).catch(() => setTerceros([]));
    }
  }, [puedeVerTerceros]);

  // La modalidad decide a qué tipo de tercero se le paga: empleado (laboral) o contratista (prestación de servicios).
  const claseTercero = form.modalidad === "LABORAL" ? "EMPLEADO" : "CONTRATISTA";

  const guardar = async () => {
    const valor = Number(form.valor);
    if (!form.entrenadorId) return void toast.error("Elige el entrenador");
    if (!form.desde) return void toast.error("Indica desde cuándo rige");
    if (!(valor > 0)) return void toast.error("El valor pactado debe ser mayor que cero");
    setOcupado(true);
    try {
      await crearVinculo({
        entrenadorId: Number(form.entrenadorId), terceroId: form.terceroId ? Number(form.terceroId) : null, modalidad: form.modalidad,
        vigenteDesde: form.desde, vigenteHasta: form.hasta || null, valor, unidad: form.unidad,
        descripcion: form.descripcion.trim() || null, cerrarVigente: form.cerrarVigente,
      });
      toast.success("Vínculo guardado");
      setAbierto(false);
      setForm({ ...VACIO, desde: hoyISO() });
      await cargar();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo guardar el vínculo"));
    } finally {
      setOcupado(false);
    }
  };

  const terminar = async () => {
    if (!terminando) return;
    setOcupado(true);
    try {
      await terminarVinculo(terminando.id, fin);
      toast.success("Vínculo terminado");
      setTerminando(null);
      await cargar();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo terminar el vínculo"));
    } finally {
      setOcupado(false);
    }
  };

  const anular = async (v: Vinculo) => {
    if (!window.confirm(`¿Anular el vínculo de ${v.entrenador}? Úsalo solo si se registró por error.`)) return;
    try {
      await anularVinculo(v.id);
      toast.success("Vínculo anulado");
      await cargar();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo anular el vínculo"));
    }
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Vínculos del personal</h1>
          <p className="text-sm text-muted-foreground">Modalidad, vigencia y valor pactado de cada entrenador. Un cambio de tarifa es un vínculo nuevo; el anterior queda como historial.</p>
        </div>
        {puedeGestionar && <Button onClick={() => setAbierto(true)}>Nuevo vínculo</Button>}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-6">
          <div className="space-y-1">
            <Label htmlFor="filtro-entrenador">Entrenador</Label>
            <select id="filtro-entrenador" className="h-9 rounded-md border bg-background px-2 text-sm" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
              <option value="">Todos</option>
              {entrenadores.map((e) => <option key={e.id} value={e.id}>{e.persona.nombre} {e.persona.apellidos}</option>)}
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          {lista.length === 0 ? (
            <p className="py-4 text-center text-muted-foreground">Aún no hay vínculos registrados.</p>
          ) : (
            <Table data-testid="tabla-vinculos">
              <TableHeader><TableRow>
                <TableHead>Entrenador</TableHead><TableHead>Modalidad</TableHead><TableHead>Vigencia</TableHead>
                <TableHead className="text-right">Valor pactado</TableHead><TableHead>Se le paga a</TableHead><TableHead>Estado</TableHead>
                {puedeGestionar && <TableHead />}
              </TableRow></TableHeader>
              <TableBody>
                {lista.map((v) => (
                  <TableRow key={v.id} data-testid={`vinculo-${v.id}`}>
                    <TableCell>{v.entrenador}</TableCell>
                    <TableCell>{etiquetaModalidad(v.modalidad)}</TableCell>
                    <TableCell>{v.vigenteDesde} → {v.vigenteHasta ?? "sin fin"}</TableCell>
                    <TableCell className="text-right">{moneda.format(v.valor)} <span className="text-xs text-muted-foreground">{etiquetaUnidad(v.unidad)}</span></TableCell>
                    <TableCell>{v.tercero ?? <span className="text-muted-foreground">Sin tercero</span>}</TableCell>
                    <TableCell><Badge variant={colorEstado[v.estado]}>{v.estado.charAt(0) + v.estado.slice(1).toLowerCase()}</Badge></TableCell>
                    {puedeGestionar && (
                      <TableCell className="space-x-2 text-right">
                        {(v.estado === "VIGENTE" || v.estado === "FUTURO") && (
                          <Button variant="outline" size="sm" onClick={() => { setTerminando(v); setFin(hoyISO()); }}>Terminar</Button>
                        )}
                        {v.estado !== "ANULADO" && <Button variant="destructive" size="sm" onClick={() => anular(v)}>Anular</Button>}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Nuevo vínculo</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="v-entrenador">Entrenador</Label>
              <select id="v-entrenador" className="h-9 rounded-md border bg-background px-2 text-sm" value={form.entrenadorId} onChange={(e) => setForm({ ...form, entrenadorId: e.target.value })}>
                <option value="">Elige…</option>
                {entrenadores.map((e) => <option key={e.id} value={e.id}>{e.persona.nombre} {e.persona.apellidos}</option>)}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="v-modalidad">Modalidad</Label>
              <select id="v-modalidad" className="h-9 rounded-md border bg-background px-2 text-sm" value={form.modalidad}
                onChange={(e) => setForm({ ...form, modalidad: e.target.value as Modalidad, terceroId: "" })}>
                {MODALIDADES.map((m) => <option key={m.valor} value={m.valor}>{m.etiqueta}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label htmlFor="v-desde">Desde</Label><Input id="v-desde" type="date" value={form.desde} onChange={(e) => setForm({ ...form, desde: e.target.value })} /></div>
              <div className="grid gap-1.5"><Label htmlFor="v-hasta">Hasta (opcional)</Label><Input id="v-hasta" type="date" value={form.hasta} onChange={(e) => setForm({ ...form, hasta: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label htmlFor="v-valor">Valor pactado</Label><Input id="v-valor" type="number" min="0" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} /></div>
              <div className="grid gap-1.5">
                <Label htmlFor="v-unidad">Unidad</Label>
                <select id="v-unidad" className="h-9 rounded-md border bg-background px-2 text-sm" value={form.unidad} onChange={(e) => setForm({ ...form, unidad: e.target.value as UnidadValor })}>
                  {UNIDADES.map((u) => <option key={u.valor} value={u.valor}>{u.etiqueta}</option>)}
                </select>
              </div>
            </div>
            {puedeVerTerceros && (
              <div className="grid gap-1.5">
                <Label htmlFor="v-tercero">Se le paga a (tercero {claseTercero === "EMPLEADO" ? "empleado" : "contratista"})</Label>
                <select id="v-tercero" className="h-9 rounded-md border bg-background px-2 text-sm" value={form.terceroId} onChange={(e) => setForm({ ...form, terceroId: e.target.value })}>
                  <option value="">Sin tercero por ahora</option>
                  {terceros.filter((t) => t.clase === claseTercero).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                </select>
              </div>
            )}
            <div className="grid gap-1.5"><Label htmlFor="v-descripcion">Descripción (opcional)</Label><Input id="v-descripcion" maxLength={200} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={form.cerrarVigente} onChange={(e) => setForm({ ...form, cerrarVigente: e.target.checked })} />
              <span>Es un cambio de tarifa: terminar el vínculo vigente del entrenador el día anterior al inicio.</span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAbierto(false)} disabled={ocupado}>Cancelar</Button>
            <Button onClick={guardar} disabled={ocupado}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!terminando} onOpenChange={(o) => !o && setTerminando(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Terminar vínculo</DialogTitle></DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="v-fin">Último día del vínculo</Label>
            <Input id="v-fin" type="date" value={fin} onChange={(e) => setFin(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTerminando(null)} disabled={ocupado}>Cancelar</Button>
            <Button onClick={terminar} disabled={ocupado}>Terminar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function VinculosPersonalPage() {
  return (
    <ProtectedRoute requiredPermission="ver_vinculos_personal">
      <Contenido />
    </ProtectedRoute>
  );
}
