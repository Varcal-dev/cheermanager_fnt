"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getErrorMessage } from "@/lib/api";
import { moneda } from "@/app/lib/paquetes";
import {
  errorDeAlcance,
  parsePrecio,
  planesSaasApi,
  type Alcance,
  type PaqueteAdmin,
  type PlanAdmin,
} from "@/app/lib/planesSaas";
import { suscripcionApi, type ResumenSuscripcion } from "@/app/lib/suscripcion";
import AlcancePrecio, { type ClubDelPlan } from "./AlcancePrecio";
import { EntradasHistorial, ExcepcionesClub, MatrizFuncionesTabla } from "./PlanesSaasSecciones";

// Administración de planes comerciales. Solo el superadmin de la plataforma (gestionar_clubes).

const ALCANCE_INICIAL: Alcance = { tipo: "TODOS", clubIds: [] };

interface FormPlan {
  codigo: string;
  nombre: string;
  maxDeportistas: string;
  sinLimite: boolean;
  precio: string;
  maxPaquetes: string;
  diasSoloLectura: string;
  activo: boolean;
  copiarDe: string;
}

const FORM_VACIO: FormPlan = {
  codigo: "",
  nombre: "",
  maxDeportistas: "",
  sinLimite: false,
  precio: "",
  maxPaquetes: "0",
  diasSoloLectura: "30",
  activo: true,
  copiarDe: "",
};

export default function PlanesSaasPantalla() {
  const [planes, setPlanes] = useState<PlanAdmin[]>([]);
  const [clubes, setClubes] = useState<ResumenSuscripcion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [editando, setEditando] = useState<PlanAdmin | "nuevo" | null>(null);
  const [form, setForm] = useState<FormPlan>(FORM_VACIO);
  const [alcance, setAlcance] = useState<Alcance>(ALCANCE_INICIAL);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([planesSaasApi.planes(), suscripcionApi.todas()]);
      setPlanes(p);
      setClubes(c.filter((x) => x.clubId !== 1));
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudieron cargar los planes"));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const abrir = (p: PlanAdmin | "nuevo") => {
    setEditando(p);
    setAlcance(ALCANCE_INICIAL);
    setForm(
      p === "nuevo"
        ? FORM_VACIO
        : {
            codigo: p.codigo,
            nombre: p.nombre,
            maxDeportistas: p.maxDeportistas !== null ? String(p.maxDeportistas) : "",
            sinLimite: p.maxDeportistas === null,
            precio: p.precioMensual !== null ? String(p.precioMensual) : "",
            maxPaquetes: String(p.maxPaquetes),
            diasSoloLectura: String(p.diasSoloLectura),
            activo: p.activo,
            copiarDe: "",
          },
    );
  };

  const planActual = editando && editando !== "nuevo" ? (planes.find((p) => p.id === editando.id) ?? editando) : null;

  const clubesDelPlan: ClubDelPlan[] = useMemo(
    () =>
      planActual
        ? clubes.filter((c) => c.planId === planActual.id).map((c) => ({ clubId: c.clubId, nombre: c.clubNombre, precioPactado: c.precioPactado }))
        : [],
    [clubes, planActual],
  );

  const precioNuevo = parsePrecio(form.precio);
  const cambiaPrecio = planActual !== null && precioNuevo !== null && precioNuevo !== planActual.precioMensual;

  const guardar = async () => {
    if (!editando) return;
    if (form.nombre.trim() === "") return void toast.error("El nombre es obligatorio");
    if (precioNuevo === null) return void toast.error("El precio mensual debe ser un valor positivo (máximo 2 decimales)");
    const max = Number(form.maxDeportistas);
    if (!form.sinLimite && (!Number.isInteger(max) || max < 1)) return void toast.error("Indica el máximo de deportistas (entero de al menos 1) o marca «sin límite»");
    const paq = Number(form.maxPaquetes);
    const dias = Number(form.diasSoloLectura);
    if (!Number.isInteger(paq) || paq < 0 || paq > 50) return void toast.error("El máximo de paquetes por club va de 0 a 50");
    if (!Number.isInteger(dias) || dias < 0 || dias > 365) return void toast.error("Los días de solo lectura van de 0 a 365");
    if (cambiaPrecio) {
      const err = errorDeAlcance(alcance);
      if (err) return void toast.error(err);
    }
    setGuardando(true);
    try {
      const base = {
        nombre: form.nombre.trim(),
        maxDeportistas: form.sinLimite ? undefined : max,
        sinLimite: form.sinLimite,
        precioMensual: precioNuevo,
        maxPaquetes: paq,
        diasSoloLectura: dias,
        activo: form.activo,
      };
      const lista =
        editando === "nuevo"
          ? await planesSaasApi.crear({
              ...base,
              codigo: form.codigo.trim().toLowerCase(),
              copiarFuncionesDePlanId: form.copiarDe ? Number(form.copiarDe) : undefined,
            })
          : await planesSaasApi.actualizar(editando.id, { ...base, alcance: cambiaPrecio ? alcance : undefined });
      setPlanes(lista);
      if (editando === "nuevo") {
        setEditando(null);
      } else {
        // el alcance pudo congelar precios de clubes: se recarga su lista
        suscripcionApi.todas().then((c) => setClubes(c.filter((x) => x.clubId !== 1))).catch(() => {});
        setAlcance(ALCANCE_INICIAL);
      }
      toast.success(editando === "nuevo" ? "Plan creado" : "Plan actualizado");
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo guardar el plan"));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Planes y tarifas</h1>
        <p className="text-muted-foreground">
          Precios, cupos, paquetes de deportistas y funciones de cada plan. Todo cambio de tarifa queda en el historial.
        </p>
      </div>

      <Tabs defaultValue="planes">
        <TabsList>
          <TabsTrigger value="planes">Planes y precios</TabsTrigger>
          <TabsTrigger value="funciones">Funciones por plan</TabsTrigger>
          <TabsTrigger value="excepciones">Excepciones por club</TabsTrigger>
          <TabsTrigger value="historial">Historial</TabsTrigger>
        </TabsList>

        <TabsContent value="planes" className="space-y-3">
          <div className="flex justify-end">
            <Button onClick={() => abrir("nuevo")}>Nuevo plan</Button>
          </div>
          <div className="overflow-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th className="p-2">Plan</th>
                  <th className="p-2">Precio mensual</th>
                  <th className="p-2">Cupo</th>
                  <th className="p-2">Paquetes</th>
                  <th className="p-2">Clubes</th>
                  <th className="p-2">Estado</th>
                  <th className="p-2" />
                </tr>
              </thead>
              <tbody>
                {planes.map((p) => (
                  <tr key={p.id} className="border-t">
                    <td className="p-2">
                      <div className="font-medium">{p.nombre}</div>
                      <div className="text-xs text-muted-foreground">{p.codigo}</div>
                    </td>
                    <td className="p-2">{moneda(p.precioMensual)}</td>
                    <td className="p-2">{p.maxDeportistas ?? "Sin límite"}</td>
                    <td className="p-2">{p.maxPaquetes === 0 ? "No admite" : `${p.paquetes.filter((q) => q.activo).length} (tope ${p.maxPaquetes})`}</td>
                    <td className="p-2">{p.clubes}</td>
                    <td className="p-2"><Badge variant={p.activo ? "default" : "secondary"}>{p.activo ? "Activo" : "Inactivo"}</Badge></td>
                    <td className="p-2 text-right"><Button size="sm" variant="outline" onClick={() => abrir(p)}>Editar</Button></td>
                  </tr>
                ))}
                {!cargando && planes.length === 0 && <tr><td className="p-6 text-center text-muted-foreground" colSpan={7}>No hay planes.</td></tr>}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="funciones"><MatrizFuncionesTabla /></TabsContent>
        <TabsContent value="excepciones"><ExcepcionesClub clubes={clubes} /></TabsContent>
        <TabsContent value="historial"><EntradasHistorial /></TabsContent>
      </Tabs>

      <Dialog open={editando !== null} onOpenChange={(o) => !o && setEditando(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editando === "nuevo" ? "Nuevo plan" : `Plan ${planActual?.nombre ?? ""}`}</DialogTitle>
            <DialogDescription>
              {editando === "nuevo"
                ? "Un plan nuevo empieza sin funciones; puedes copiar las de otro plan."
                : "Los cambios de precio piden a quién aplican. El código del plan no se cambia."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Código</Label>
              <Input disabled={editando !== "nuevo"} placeholder="pro_anual" value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} />
            </div>
            <div>
              <Label>Nombre</Label>
              <Input value={form.nombre} maxLength={80} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
            </div>
            <div>
              <Label>Precio mensual (COP)</Label>
              <Input inputMode="decimal" value={form.precio} onChange={(e) => setForm({ ...form, precio: e.target.value })} />
            </div>
            <div>
              <Label>Máx. deportistas activos</Label>
              <Input inputMode="numeric" disabled={form.sinLimite} value={form.maxDeportistas} onChange={(e) => setForm({ ...form, maxDeportistas: e.target.value })} />
              <label className="mt-1 flex items-center gap-2 text-xs">
                <Checkbox checked={form.sinLimite} onCheckedChange={(c) => setForm({ ...form, sinLimite: c === true })} /> Sin límite
              </label>
            </div>
            <div>
              <Label>Máx. paquetes por club (0 = no admite)</Label>
              <Input inputMode="numeric" value={form.maxPaquetes} onChange={(e) => setForm({ ...form, maxPaquetes: e.target.value })} />
            </div>
            <div>
              <Label>Días de solo lectura al perder una función</Label>
              <Input inputMode="numeric" value={form.diasSoloLectura} onChange={(e) => setForm({ ...form, diasSoloLectura: e.target.value })} />
            </div>
            {editando === "nuevo" && (
              <div className="sm:col-span-2">
                <Label>Copiar las funciones de</Label>
                <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={form.copiarDe} onChange={(e) => setForm({ ...form, copiarDe: e.target.value })}>
                  <option value="">Ninguno (sin funciones)</option>
                  {planes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </div>
            )}
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <Checkbox checked={form.activo} onCheckedChange={(c) => setForm({ ...form, activo: c === true })} />
              Activo (se puede asignar a clubes). Un plan inactivo no se ofrece, pero los clubes que ya lo tienen lo conservan.
            </label>
          </div>

          {planActual && cambiaPrecio && (
            <>
              <p className="text-sm">
                Precio: <b>{moneda(planActual.precioMensual)}</b> → <b>{moneda(precioNuevo)}</b> · {planActual.clubes} club(es) en este plan
              </p>
              <AlcancePrecio valor={alcance} onChange={setAlcance} clubes={clubesDelPlan} />
            </>
          )}

          {planActual && (
            <PaquetesDelPlan
              plan={planActual}
              clubesDelPlan={clubesDelPlan}
              onCambio={(lista) => {
                setPlanes(lista);
                suscripcionApi.todas().then((c) => setClubes(c.filter((x) => x.clubId !== 1))).catch(() => {});
              }}
            />
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditando(null)}>Cerrar</Button>
            <Button onClick={guardar} disabled={guardando}>{editando === "nuevo" ? "Crear plan" : "Guardar plan"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PaquetesDelPlan({
  plan,
  clubesDelPlan,
  onCambio,
}: {
  plan: PlanAdmin;
  clubesDelPlan: ClubDelPlan[];
  onCambio: (lista: PlanAdmin[]) => void;
}) {
  const [nuevo, setNuevo] = useState({ nombre: "", extra: "", precio: "" });
  const [editandoPaquete, setEditandoPaquete] = useState<PaqueteAdmin | null>(null);
  const [precio, setPrecio] = useState("");
  const [alcance, setAlcance] = useState<Alcance>(ALCANCE_INICIAL);
  const [ocupado, setOcupado] = useState(false);

  const accion = async (fn: () => Promise<PlanAdmin[]>, ok: string) => {
    setOcupado(true);
    try {
      onCambio(await fn());
      toast.success(ok);
      return true;
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo completar la acción"));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const crear = async () => {
    const extra = Number(nuevo.extra);
    const p = parsePrecio(nuevo.precio);
    if (nuevo.nombre.trim() === "" || !Number.isInteger(extra) || extra < 1 || p === null) {
      return void toast.error("Completa nombre, deportistas extra (entero ≥ 1) y un precio válido");
    }
    if (await accion(() => planesSaasApi.crearPaquete(plan.id, { nombre: nuevo.nombre.trim(), deportistasExtra: extra, precioMensual: p }), "Paquete creado")) {
      setNuevo({ nombre: "", extra: "", precio: "" });
    }
  };

  const nuevoPrecio = parsePrecio(precio);
  const guardarPrecio = async () => {
    if (!editandoPaquete) return;
    if (nuevoPrecio === null) return void toast.error("Precio no válido");
    if (nuevoPrecio === editandoPaquete.precioMensual) return void setEditandoPaquete(null);
    const err = errorDeAlcance(alcance);
    if (err) return void toast.error(err);
    if (await accion(() => planesSaasApi.actualizarPaquete(editandoPaquete.id, { precioMensual: nuevoPrecio, alcance }), "Precio del paquete actualizado")) {
      setEditandoPaquete(null);
    }
  };

  return (
    <section className="space-y-3 rounded-md border p-3">
      <h3 className="font-semibold">Paquetes de deportistas extra</h3>
      {plan.maxPaquetes === 0 && <p className="text-xs text-muted-foreground">Este plan no admite paquetes (tope 0). Súbelo arriba para poder asignarlos a los clubes.</p>}
      <table className="w-full text-sm">
        <thead className="text-left text-muted-foreground"><tr><th className="py-1">Paquete</th><th>Extra</th><th>Precio/mes</th><th>Clubes</th><th /></tr></thead>
        <tbody>
          {plan.paquetes.map((q) => (
            <tr key={q.id} className="border-t">
              <td className="py-1">{q.nombre} {!q.activo && <Badge variant="secondary">Inactivo</Badge>}</td>
              <td>+{q.deportistasExtra}</td>
              <td>{moneda(q.precioMensual)}</td>
              <td>{q.clubesConElPaquete}</td>
              <td className="space-x-1 text-right">
                <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => { setEditandoPaquete(q); setPrecio(String(q.precioMensual)); setAlcance(ALCANCE_INICIAL); }}>Precio</Button>
                <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => accion(() => planesSaasApi.actualizarPaquete(q.id, { activo: !q.activo }), q.activo ? "Paquete desactivado" : "Paquete activado")}>{q.activo ? "Desactivar" : "Activar"}</Button>
              </td>
            </tr>
          ))}
          {plan.paquetes.length === 0 && <tr><td className="py-3 text-center text-muted-foreground" colSpan={5}>Sin paquetes.</td></tr>}
        </tbody>
      </table>

      {editandoPaquete && (
        <div className="space-y-3 rounded-md bg-muted/40 p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Nuevo precio de «{editandoPaquete.nombre}» (COP/mes)</Label>
              <Input inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} />
            </div>
          </div>
          {nuevoPrecio !== null && nuevoPrecio !== editandoPaquete.precioMensual && (
            <AlcancePrecio valor={alcance} onChange={setAlcance} clubes={clubesDelPlan} permitirPersonalizado={false} />
          )}
          <div className="flex gap-2">
            <Button size="sm" disabled={ocupado} onClick={guardarPrecio}>Guardar precio</Button>
            <Button size="sm" variant="outline" onClick={() => setEditandoPaquete(null)}>Cancelar</Button>
          </div>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-4">
        <div className="sm:col-span-2"><Label>Nombre</Label><Input placeholder="+25 deportistas" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} /></div>
        <div><Label>Extra</Label><Input inputMode="numeric" value={nuevo.extra} onChange={(e) => setNuevo({ ...nuevo, extra: e.target.value })} /></div>
        <div><Label>Precio/mes</Label><Input inputMode="decimal" value={nuevo.precio} onChange={(e) => setNuevo({ ...nuevo, precio: e.target.value })} /></div>
      </div>
      <Button size="sm" variant="outline" disabled={ocupado} onClick={crear}>Crear paquete</Button>
      <p className="text-xs text-muted-foreground">El tamaño de un paquete no se cambia (afectaría el cupo de los clubes que lo tienen): crea uno nuevo y desactiva el anterior.</p>
    </section>
  );
}
