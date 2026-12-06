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
import { actualizarCategoria, crearCategoria, listarCategorias, type CategoriaGasto } from "@/app/lib/gastos";

// Categorías de gasto (un nivel de subcategorías). El código contable es opcional: lo llena el contador.
// Permiso: gestionar_categorias.

function Contenido() {
  const { permissions } = useUser();
  const puedeGestionar = permissions.includes("gestionar_categorias");
  const [lista, setLista] = useState<CategoriaGasto[] | null>(null);
  const [form, setForm] = useState({ nombre: "", padreId: "ninguna", codigoContable: "" });
  const [codigos, setCodigos] = useState<Record<number, string>>({});
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const l = await listarCategorias();
      setLista(l);
      setCodigos(Object.fromEntries(l.map((c) => [c.id, c.codigoContable ?? ""])));
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudieron cargar las categorías"));
      setLista([]);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const ejecutar = async (accion: () => Promise<unknown>, ok: string) => {
    setOcupado(true);
    try {
      await accion();
      toast.success(ok);
      await cargar();
      return true;
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo guardar"));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const crear = async () => {
    if (!form.nombre.trim()) {
      toast.error("Escribe el nombre de la categoría");
      return;
    }
    const ok = await ejecutar(() => crearCategoria({ nombre: form.nombre.trim(), padreId: form.padreId === "ninguna" ? null : Number(form.padreId), codigoContable: form.codigoContable.trim() || undefined }), "Categoría creada");
    if (ok) setForm({ nombre: "", padreId: "ninguna", codigoContable: "" });
  };

  const principales = (lista ?? []).filter((c) => c.padreId == null);
  const nombreDe = (id: number | null) => (lista ?? []).find((c) => c.id === id)?.nombre ?? "";
  const cuerpo = (c: CategoriaGasto, cambios: { activa?: boolean; codigoContable?: string }) => ({
    nombre: c.nombre, padreId: c.padreId, codigoContable: cambios.codigoContable ?? c.codigoContable ?? undefined, activa: cambios.activa ?? c.activa,
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">Categorías de gasto</h1>

      {puedeGestionar && (
        <Card>
          <CardHeader>
            <CardTitle>Nueva categoría</CardTitle>
            <CardDescription>Sirven para clasificar los egresos. Puedes colgar una subcategoría de una categoría principal.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-2">
            <div className="min-w-56 flex-1"><Label htmlFor="cat-nombre">Nombre</Label><Input id="cat-nombre" maxLength={80} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
            <div className="w-56">
              <Label>Dentro de</Label>
              <Select value={form.padreId} onValueChange={(v) => setForm({ ...form, padreId: v })}>
                <SelectTrigger aria-label="Categoría principal"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="ninguna">Ninguna (principal)</SelectItem>{principales.filter((c) => c.activa).map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="w-36"><Label htmlFor="cat-cod">Código contable</Label><Input id="cat-cod" maxLength={20} value={form.codigoContable} onChange={(e) => setForm({ ...form, codigoContable: e.target.value })} /></div>
            <Button disabled={ocupado} onClick={crear}>Crear categoría</Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader><TableRow><TableHead>Categoría</TableHead><TableHead>Código contable</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {(lista ?? []).map((c) => (
                <TableRow key={c.id} className={c.activa ? "" : "text-muted-foreground"}>
                  <TableCell>{c.padreId ? <span className="pl-4">↳ {c.nombre} <span className="text-xs">({nombreDe(c.padreId)})</span></span> : c.nombre}{!c.activa && <Badge variant="outline" className="ml-2">Inactiva</Badge>}</TableCell>
                  <TableCell>
                    {puedeGestionar ? (
                      <Input className="h-8 w-32" aria-label={`Código contable de ${c.nombre}`} maxLength={20} value={codigos[c.id] ?? ""} onChange={(e) => setCodigos({ ...codigos, [c.id]: e.target.value })} />
                    ) : (c.codigoContable ?? "—")}
                  </TableCell>
                  <TableCell className="space-x-1 whitespace-nowrap">
                    {puedeGestionar && (codigos[c.id] ?? "") !== (c.codigoContable ?? "") && (
                      <Button size="sm" variant="outline" disabled={ocupado} onClick={() => ejecutar(() => actualizarCategoria(c.id, cuerpo(c, { codigoContable: (codigos[c.id] ?? "").trim() })), "Código guardado")}>Guardar código</Button>
                    )}
                    {puedeGestionar && <Button size="sm" variant="outline" disabled={ocupado} onClick={() => ejecutar(() => actualizarCategoria(c.id, cuerpo(c, { activa: !c.activa })), c.activa ? "Categoría desactivada" : "Categoría activada")}>{c.activa ? "Desactivar" : "Activar"}</Button>}
                  </TableCell>
                </TableRow>
              ))}
              {lista && lista.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">No hay categorías.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

export default function CategoriasGastoPage() {
  return (
    <ProtectedRoute requiredPermission="gestionar_categorias">
      <Contenido />
    </ProtectedRoute>
  );
}
