"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import ProtectedRoute from "@/components/ProtectedRoute";
import { getErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TIPOS_CENTRO, actualizarCentro, crearCentro, etiquetaTipoCentro, listarCentros, type Centro, type TipoCentro } from "@/app/lib/centros";

// Catálogo de centros de costo (F2 2.1): gestionar_centros_costo. Nada se borra: un centro se desactiva y deja de
// recibir repartos nuevos, pero conserva los que ya tiene. «Administración» existe por defecto en cada club.

const VACIO = { nombre: "", tipo: "OTRO" as TipoCentro, grupoId: "", eventoId: "" };

function Contenido() {
  const [lista, setLista] = useState<Centro[]>([]);
  const [form, setForm] = useState(VACIO);
  const [editando, setEditando] = useState<Centro | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setLista(await listarCentros());
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudieron cargar los centros de costo"));
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const guardar = async () => {
    if (form.nombre.trim().length < 2) return void toast.error("Escribe el nombre del centro");
    const cuerpo = {
      nombre: form.nombre.trim(), tipo: form.tipo,
      grupoId: form.tipo === "GRUPO" && form.grupoId ? Number(form.grupoId) : undefined,
      eventoId: form.tipo === "EVENTO" && form.eventoId ? Number(form.eventoId) : undefined,
      activo: editando ? editando.activo : true,
    };
    setOcupado(true);
    try {
      if (editando) await actualizarCentro(editando.id, cuerpo);
      else await crearCentro(cuerpo);
      toast.success(editando ? "Centro actualizado" : "Centro creado");
      setForm(VACIO);
      setEditando(null);
      await cargar();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo guardar el centro"));
    } finally {
      setOcupado(false);
    }
  };

  const alternar = async (c: Centro) => {
    setOcupado(true);
    try {
      await actualizarCentro(c.id, { nombre: c.nombre, tipo: c.tipo, grupoId: c.grupoId ?? undefined, eventoId: c.eventoId ?? undefined, activo: !c.activo });
      toast.success(c.activo ? "Centro desactivado" : "Centro activado");
      await cargar();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo cambiar el estado del centro"));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">Centros de costo</h1>
      <Card>
        <CardHeader>
          <CardTitle>{editando ? `Editar «${editando.nombre}»` : "Nuevo centro"}</CardTitle>
          <CardDescription>Los gastos se reparten entre centros (un grupo, un evento, la administración…). Informe de gestión, no contable.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-2">
          <div className="min-w-56 flex-1"><Label htmlFor="c-nombre">Nombre</Label><Input id="c-nombre" maxLength={80} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
          <div className="w-44">
            <Label>Tipo</Label>
            <Select value={form.tipo} onValueChange={(v) => setForm({ ...form, tipo: v as TipoCentro })} disabled={editando?.tipo === "ADMINISTRACION"}>
              <SelectTrigger aria-label="Tipo de centro"><SelectValue /></SelectTrigger>
              <SelectContent>{TIPOS_CENTRO.map((t) => <SelectItem key={t.valor} value={t.valor}>{t.etiqueta}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {form.tipo === "GRUPO" && <div className="w-32"><Label htmlFor="c-grupo">N.º de grupo (opcional)</Label><Input id="c-grupo" inputMode="numeric" value={form.grupoId} onChange={(e) => setForm({ ...form, grupoId: e.target.value })} /></div>}
          {form.tipo === "EVENTO" && <div className="w-32"><Label htmlFor="c-evento">N.º de evento (opcional)</Label><Input id="c-evento" inputMode="numeric" value={form.eventoId} onChange={(e) => setForm({ ...form, eventoId: e.target.value })} /></div>}
          <Button disabled={ocupado} onClick={guardar}>{editando ? "Guardar cambios" : "Crear centro"}</Button>
          {editando && <Button variant="outline" onClick={() => { setEditando(null); setForm(VACIO); }}>Cancelar</Button>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Centros</CardTitle></CardHeader>
        <CardContent>
          <Table data-testid="lista-centros">
            <TableHeader><TableRow><TableHead>Nombre</TableHead><TableHead>Tipo</TableHead><TableHead>Vínculo</TableHead><TableHead>Estado</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {lista.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>{c.nombre}</TableCell>
                  <TableCell>{etiquetaTipoCentro(c.tipo)}</TableCell>
                  <TableCell>{c.grupoNombre ?? c.eventoNombre ?? "—"}</TableCell>
                  <TableCell><Badge variant={c.activo ? "default" : "outline"}>{c.activo ? "Activo" : "Inactivo"}</Badge></TableCell>
                  <TableCell className="space-x-1 whitespace-nowrap">
                    <Button size="sm" variant="outline" onClick={() => { setEditando(c); setForm({ nombre: c.nombre, tipo: c.tipo, grupoId: c.grupoId ? String(c.grupoId) : "", eventoId: c.eventoId ? String(c.eventoId) : "" }); }}>Editar</Button>
                    <Button size="sm" variant="outline" disabled={ocupado} onClick={() => alternar(c)}>{c.activo ? "Desactivar" : "Activar"}</Button>
                  </TableCell>
                </TableRow>
              ))}
              {lista.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Sin centros todavía.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

export default function CentrosCostoPage() {
  return (
    <ProtectedRoute requiredPermission="gestionar_centros_costo">
      <Contenido />
    </ProtectedRoute>
  );
}
