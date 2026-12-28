"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, getErrorMessage } from "@/lib/api";

export interface Opcion { id: number; nombre: string }
export interface CategoriaEditable {
  id: number; nombre: string; nivel: Opcion; division: Opcion; estadoCategoriaNivel: Opcion;
  añoNacimientoMin: number | null; añoNacimientoMax: number | null; cantidadMin: number | null; cantidadMax: number | null;
}

const num = (v: string) => (v.trim() === "" ? null : Number(v));
const texto = (v: number | null) => (v == null ? "" : String(v));

/** Alta y edición de una categoría de nivel (nivel + división + rangos). Sin esto un nivel o división nuevos no servían para armar grupos. */
export default function CategoriaNivelDialog({
  abierto, categoria, niveles, divisiones, onClose, onGuardada,
}: {
  abierto: boolean; categoria: CategoriaEditable | null; niveles: Opcion[]; divisiones: Opcion[];
  onClose: () => void; onGuardada: () => void;
}) {
  const [f, setF] = useState({ nombre: "", nivelId: "", divisionId: "", anioMin: "", anioMax: "", cantMin: "", cantMax: "", activa: true });
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setF(categoria ? {
      nombre: categoria.nombre, nivelId: String(categoria.nivel.id), divisionId: String(categoria.division.id),
      anioMin: texto(categoria.añoNacimientoMin), anioMax: texto(categoria.añoNacimientoMax),
      cantMin: texto(categoria.cantidadMin), cantMax: texto(categoria.cantidadMax),
      activa: categoria.estadoCategoriaNivel.nombre.toLowerCase() !== "inactiva",
    } : { nombre: "", nivelId: "", divisionId: "", anioMin: "", anioMax: "", cantMin: "", cantMax: "", activa: true });
  }, [abierto, categoria]);

  const completo = f.nombre.trim() !== "" && f.nivelId !== "" && f.divisionId !== "";

  const guardar = () => {
    setOcupado(true);
    const body = {
      nombre: f.nombre.trim(), nivelId: Number(f.nivelId), divisionId: Number(f.divisionId),
      añoNacimientoMin: num(f.anioMin), añoNacimientoMax: num(f.anioMax),
      cantidadMin: num(f.cantMin), cantidadMax: num(f.cantMax), activa: f.activa,
    };
    (categoria ? api.put(`/api/categorias-nivel/${categoria.id}`, body) : api.post("/api/categorias-nivel", body))
      .then(() => { toast.success(categoria ? "Categoría actualizada" : "Categoría creada"); onGuardada(); onClose(); })
      .catch((e) => toast.error(getErrorMessage(e, "No se pudo guardar la categoría")))
      .finally(() => setOcupado(false));
  };

  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{categoria ? "Editar categoría" : "Nueva categoría"}</DialogTitle>
          <DialogDescription>Cruce de nivel y división, con el rango de año de nacimiento y la cantidad de atletas. Los rangos son una guía (avisos), no bloquean grupos.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="cat-nombre">Nombre</Label>
            <Input id="cat-nombre" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="cat-nivel">Nivel</Label>
              <Select value={f.nivelId} onValueChange={(v) => setF({ ...f, nivelId: v })}>
                <SelectTrigger id="cat-nivel"><SelectValue placeholder="Selecciona" /></SelectTrigger>
                <SelectContent>{niveles.map((n) => <SelectItem key={n.id} value={String(n.id)}>{n.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="cat-division">División</Label>
              <Select value={f.divisionId} onValueChange={(v) => setF({ ...f, divisionId: v })}>
                <SelectTrigger id="cat-division"><SelectValue placeholder="Selecciona" /></SelectTrigger>
                <SelectContent>{divisiones.map((d) => <SelectItem key={d.id} value={String(d.id)}>{d.nombre}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5"><Label htmlFor="cat-amin">Año nacimiento desde</Label>
              <Input id="cat-amin" type="number" value={f.anioMin} onChange={(e) => setF({ ...f, anioMin: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="cat-amax">Año nacimiento hasta</Label>
              <Input id="cat-amax" type="number" value={f.anioMax} onChange={(e) => setF({ ...f, anioMax: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="cat-cmin">Atletas mínimo</Label>
              <Input id="cat-cmin" type="number" min={1} value={f.cantMin} onChange={(e) => setF({ ...f, cantMin: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="cat-cmax">Atletas máximo</Label>
              <Input id="cat-cmax" type="number" min={1} value={f.cantMax} onChange={(e) => setF({ ...f, cantMax: e.target.value })} /></div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.activa} onChange={(e) => setF({ ...f, activa: e.target.checked })} />
            Activa (se ofrece al crear grupos)
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={guardar} disabled={!completo || ocupado}>{ocupado ? "Guardando…" : "Guardar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
