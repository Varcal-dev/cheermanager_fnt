"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, getErrorMessage } from "@/lib/api";
import { TIPOS_DOCUMENTO } from "@/app/deportistas/types";
import { convertirInteresado, partirNombre, type Interesado } from "@/app/lib/interesados";

const PARENTESCOS = ["Madre", "Padre", "Abuelo/a", "Tío/a", "Hermano/a", "Tutor legal", "Otro"];
interface Genero { id: number; genero: string }

/** Crea la ficha del deportista con lo que el interesado ya dejó; el club solo completa lo que el formulario público no pide. */
export default function ConvertirInteresadoDialog({
  interesado, onClose, onConvertido,
}: { interesado: Interesado | null; onClose: () => void; onConvertido: () => void }) {
  const [generos, setGeneros] = useState<Genero[]>([]);
  const [form, setForm] = useState({
    nombre: "", apellidos: "", tipoDocumento: "TI", numeroDocumento: "", generoId: "", parentesco: "Madre", acudienteApellidos: "",
  });
  const [ocupado, setOcupado] = useState(false);
  const menor = (interesado?.edad ?? 99) < 18;

  useEffect(() => {
    if (!interesado) return;
    const d = partirNombre(interesado.deportistaNombre);
    setForm({
      nombre: d.nombre, apellidos: d.apellidos, tipoDocumento: interesado.edad < 18 ? "TI" : "CC", numeroDocumento: "",
      generoId: "", parentesco: "Madre", acudienteApellidos: partirNombre(interesado.contactoNombre).apellidos,
    });
    api.get("/api/usuario/genero/listar").then((r) => setGeneros(r.data ?? [])).catch(() => toast.error("No se pudo cargar el catálogo de géneros"));
  }, [interesado]);

  const completo = form.nombre.trim() && form.apellidos.trim() && form.numeroDocumento.trim() && form.generoId
    && (!menor || form.acudienteApellidos.trim());

  const convertir = async () => {
    if (!interesado) return;
    setOcupado(true);
    try {
      await convertirInteresado(interesado.id, {
        nombre: form.nombre.trim(), apellidos: form.apellidos.trim(), tipoDocumento: form.tipoDocumento,
        numeroDocumento: form.numeroDocumento.trim(), generoId: Number(form.generoId),
        parentesco: menor ? form.parentesco : undefined, acudienteApellidos: menor ? form.acudienteApellidos.trim() : undefined,
      });
      toast.success(`${interesado.deportistaNombre} ya es deportista del club`);
      onConvertido();
    } catch (e) { toast.error(getErrorMessage(e, "No se pudo convertir al interesado")); }
    finally { setOcupado(false); }
  };

  return (
    <Dialog open={!!interesado} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Convertir en deportista</DialogTitle>
          <DialogDescription>
            Se crea la ficha con los datos que ya dejó {interesado?.contactoNombre}. Faltan solo los que el formulario público no pide.
            {menor && " Como es menor de edad, el contacto queda como acudiente principal."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div><Label htmlFor="cv-nombre">Nombres</Label><Input id="cv-nombre" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
          <div><Label htmlFor="cv-apellidos">Apellidos</Label><Input id="cv-apellidos" value={form.apellidos} onChange={(e) => setForm({ ...form, apellidos: e.target.value })} /></div>
          <div>
            <Label>Tipo de documento</Label>
            <Select value={form.tipoDocumento} onValueChange={(v) => setForm({ ...form, tipoDocumento: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{TIPOS_DOCUMENTO.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label htmlFor="cv-doc">Número de documento</Label><Input id="cv-doc" inputMode="numeric" value={form.numeroDocumento} onChange={(e) => setForm({ ...form, numeroDocumento: e.target.value })} /></div>
          <div className="col-span-2">
            <Label htmlFor="cv-genero">Género</Label>
            <Select value={form.generoId} onValueChange={(v) => setForm({ ...form, generoId: v })}>
              <SelectTrigger id="cv-genero"><SelectValue placeholder="Elige el género" /></SelectTrigger>
              <SelectContent>{generos.map((g) => <SelectItem key={g.id} value={String(g.id)}>{g.genero}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {menor && (
            <>
              <div><Label htmlFor="cv-acu">Apellidos del acudiente</Label><Input id="cv-acu" value={form.acudienteApellidos} onChange={(e) => setForm({ ...form, acudienteApellidos: e.target.value })} /></div>
              <div>
                <Label>Parentesco</Label>
                <Select value={form.parentesco} onValueChange={(v) => setForm({ ...form, parentesco: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{PARENTESCOS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={ocupado || !completo} onClick={convertir}>{ocupado ? "Creando…" : "Crear deportista"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
