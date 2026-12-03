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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import SoportesPanel from "@/app/components/soportes/SoportesPanel";
import {
  CLASES_TERCERO, TIPOS_DOCUMENTO, actualizarTercero, crearTercero, etiquetaClase, listarTerceros,
  type ClaseTercero, type PaginaTerceros, type Tercero, type TipoDocumento, type TipoPersona,
} from "@/app/lib/gastos";

// Terceros: a quién le paga el club (proveedores, contratistas, empleados). Permisos: ver_terceros y gestionar_terceros.
// Un tercero nunca se borra: se desactiva y deja de ofrecerse en los egresos.

const TAMANO = 20;
const VACIO = { clase: "PROVEEDOR" as ClaseTercero, tipoPersona: "NATURAL" as TipoPersona, tipoDocumento: "CC" as TipoDocumento, numeroDocumento: "", dv: "", nombre: "", factura: false, email: "", telefono: "", notas: "" };

function Contenido() {
  const { permissions } = useUser();
  const puedeGestionar = permissions.includes("gestionar_terceros");
  const [pagina, setPagina] = useState<PaginaTerceros | null>(null);
  const [q, setQ] = useState("");
  const [clase, setClase] = useState("todas");
  const [soloActivos, setSoloActivos] = useState(true);
  const [nro, setNro] = useState(0);
  const [form, setForm] = useState(VACIO);
  const [editando, setEditando] = useState<number | null>(null);
  const [soportesDe, setSoportesDe] = useState<Tercero | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setPagina(await listarTerceros({ q: q.trim() || undefined, clase: clase === "todas" ? undefined : clase, activo: soloActivos ? true : undefined, pagina: nro, tamano: TAMANO }));
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudieron cargar los terceros"));
      setPagina({ contenido: [], pagina: 0, tamano: TAMANO, totalElementos: 0, totalPaginas: 0 });
    }
  }, [q, clase, soloActivos, nro]);

  useEffect(() => { cargar(); }, [cargar]);

  const guardar = async () => {
    if (form.nombre.trim().length < 3 || !form.numeroDocumento.trim()) {
      toast.error("Completa el nombre y el número de documento");
      return;
    }
    setOcupado(true);
    try {
      const cuerpo = { ...form, dv: form.tipoDocumento === "NIT" ? form.dv.trim() : undefined };
      if (editando) await actualizarTercero(editando, cuerpo);
      else await crearTercero(cuerpo);
      toast.success(editando ? "Tercero actualizado" : "Tercero creado");
      setForm(VACIO);
      setEditando(null);
      await cargar();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo guardar el tercero"));
    } finally {
      setOcupado(false);
    }
  };

  const editar = (t: Tercero) => {
    setEditando(t.id);
    setForm({ clase: t.clase, tipoPersona: t.tipoPersona, tipoDocumento: t.tipoDocumento, numeroDocumento: t.numeroDocumento, dv: t.dv ?? "", nombre: t.nombre, factura: t.factura, email: t.email ?? "", telefono: t.telefono ?? "", notas: t.notas ?? "" });
  };

  const alternarActivo = async (t: Tercero) => {
    setOcupado(true);
    try {
      await actualizarTercero(t.id, { clase: t.clase, tipoPersona: t.tipoPersona, tipoDocumento: t.tipoDocumento, numeroDocumento: t.numeroDocumento, dv: t.dv ?? undefined, nombre: t.nombre, factura: t.factura, email: t.email ?? undefined, telefono: t.telefono ?? undefined, notas: t.notas ?? undefined, activo: !t.activo });
      toast.success(t.activo ? "Tercero desactivado" : "Tercero activado");
      await cargar();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo cambiar el estado"));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">Terceros</h1>

      {puedeGestionar && (
        <Card>
          <CardHeader>
            <CardTitle>{editando ? "Editar tercero" : "Nuevo tercero"}</CardTitle>
            <CardDescription>Proveedores, contratistas, empleados u otros a quienes el club les paga. Un documento no se puede repetir.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-2">
            <div className="w-40">
              <Label>Clase</Label>
              <Select value={form.clase} onValueChange={(v) => setForm({ ...form, clase: v as ClaseTercero })}>
                <SelectTrigger aria-label="Clase de tercero"><SelectValue /></SelectTrigger>
                <SelectContent>{CLASES_TERCERO.map((c) => <SelectItem key={c.valor} value={c.valor}>{c.etiqueta}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="w-36">
              <Label>Persona</Label>
              <Select value={form.tipoPersona} onValueChange={(v) => setForm({ ...form, tipoPersona: v as TipoPersona, tipoDocumento: v === "JURIDICA" ? "NIT" : form.tipoDocumento })}>
                <SelectTrigger aria-label="Tipo de persona"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="NATURAL">Natural</SelectItem><SelectItem value="JURIDICA">Jurídica</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="w-32">
              <Label>Documento</Label>
              <Select value={form.tipoDocumento} onValueChange={(v) => setForm({ ...form, tipoDocumento: v as TipoDocumento })}>
                <SelectTrigger aria-label="Tipo de documento"><SelectValue /></SelectTrigger>
                <SelectContent>{TIPOS_DOCUMENTO.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label htmlFor="ter-num">Número</Label><Input id="ter-num" maxLength={20} value={form.numeroDocumento} onChange={(e) => setForm({ ...form, numeroDocumento: e.target.value })} /></div>
            {form.tipoDocumento === "NIT" && (
              <div className="w-20"><Label htmlFor="ter-dv">DV</Label><Input id="ter-dv" maxLength={1} value={form.dv} onChange={(e) => setForm({ ...form, dv: e.target.value })} /></div>
            )}
            <div className="min-w-56 flex-1"><Label htmlFor="ter-nombre">Nombre o razón social</Label><Input id="ter-nombre" maxLength={150} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
            <div><Label htmlFor="ter-email">Correo (opcional)</Label><Input id="ter-email" type="email" maxLength={120} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div><Label htmlFor="ter-tel">Teléfono (opcional)</Label><Input id="ter-tel" maxLength={30} value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} /></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.factura} onChange={(e) => setForm({ ...form, factura: e.target.checked })} />Entrega factura</label>
            <Button disabled={ocupado} onClick={guardar}>{editando ? "Guardar cambios" : "Crear tercero"}</Button>
            {editando && <Button variant="outline" onClick={() => { setEditando(null); setForm(VACIO); }}>Cancelar</Button>}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Listado</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <div><Label htmlFor="ter-q">Buscar</Label><Input id="ter-q" placeholder="Nombre o documento" value={q} onChange={(e) => { setQ(e.target.value); setNro(0); }} /></div>
            <div className="w-44">
              <Label>Clase</Label>
              <Select value={clase} onValueChange={(v) => { setClase(v); setNro(0); }}>
                <SelectTrigger aria-label="Filtrar por clase"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="todas">Todas</SelectItem>{CLASES_TERCERO.map((c) => <SelectItem key={c.valor} value={c.valor}>{c.etiqueta}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={soloActivos} onChange={(e) => { setSoloActivos(e.target.checked); setNro(0); }} />Solo activos</label>
          </div>
          <Table>
            <TableHeader><TableRow><TableHead>Nombre</TableHead><TableHead>Clase</TableHead><TableHead>Documento</TableHead><TableHead>Contacto</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {(pagina?.contenido ?? []).map((t) => (
                <TableRow key={t.id} className={t.activo ? "" : "text-muted-foreground"}>
                  <TableCell>{t.nombre}{!t.activo && <Badge variant="outline" className="ml-2">Inactivo</Badge>}</TableCell>
                  <TableCell>{etiquetaClase(t.clase)}</TableCell>
                  <TableCell>{t.tipoDocumento} {t.numeroDocumento}{t.dv ? `-${t.dv}` : ""}</TableCell>
                  <TableCell>{[t.email, t.telefono].filter(Boolean).join(" · ")}</TableCell>
                  <TableCell className="space-x-1 whitespace-nowrap">
                    <Button size="sm" variant="outline" onClick={() => setSoportesDe(t)}>Soportes</Button>
                    {puedeGestionar && <Button size="sm" variant="outline" onClick={() => editar(t)}>Editar</Button>}
                    {puedeGestionar && <Button size="sm" variant="outline" disabled={ocupado} onClick={() => alternarActivo(t)}>{t.activo ? "Desactivar" : "Activar"}</Button>}
                  </TableCell>
                </TableRow>
              ))}
              {pagina && pagina.contenido.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No hay terceros con estos filtros.</TableCell></TableRow>}
            </TableBody>
          </Table>
          {pagina && pagina.totalPaginas > 1 && (
            <div className="flex items-center justify-between text-sm">
              <span>Página {pagina.pagina + 1} de {pagina.totalPaginas} · {pagina.totalElementos} terceros</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={nro === 0} onClick={() => setNro(nro - 1)}>Anterior</Button>
                <Button size="sm" variant="outline" disabled={nro + 1 >= pagina.totalPaginas} onClick={() => setNro(nro + 1)}>Siguiente</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {soportesDe && <SoportesPanel tipo="TERCERO" entidadId={soportesDe.id} titulo={soportesDe.nombre} />}
    </div>
  );
}

export default function TercerosPage() {
  return (
    <ProtectedRoute requiredPermission="ver_terceros">
      <Contenido />
    </ProtectedRoute>
  );
}
