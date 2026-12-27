"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Trash2 } from "lucide-react";
import { getErrorMessage } from "@/lib/api";
import { useUser } from "@/context/UserContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PUNTAJE_MAXIMO, hoyLocal } from "@/app/lib/evaluaciones";
import { listarInteresados, type Interesado } from "@/app/lib/interesados";
import type { Plantilla } from "@/app/lib/plantillas";
import {
  agregarCandidatoTryout, decidirCandidatoTryout, guardarPuntajesTryout, listarCandidatosTryout, quitarCandidatoTryout,
  type CandidatoTryout,
} from "@/app/lib/tryout-candidatos";

const valido = (v: string) => v !== "" && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= PUNTAJE_MAXIMO;

/** Tryout como prueba de ingreso: se evalúa a quien aún es interesado, se decide aprobado/rechazado y el aprobado pasa a convertirse en deportista. */
export default function CandidatosTryout({ plantilla }: { plantilla: Plantilla }) {
  const { permissions } = useUser();
  const puedeCrear = permissions.includes("crear_evaluacion");
  const puedeEditar = permissions.includes("modificar_evaluacion");
  const puedeBorrar = permissions.includes("eliminar_evaluacion");
  const [fecha, setFecha] = useState(hoyLocal());
  const [filas, setFilas] = useState<CandidatoTryout[] | null>(null);
  const [interesados, setInteresados] = useState<Interesado[]>([]);
  const [agregar, setAgregar] = useState("");
  const [notas, setNotas] = useState<Record<string, string>>({}); // `${candidatoId}:${criterioId}`
  const [motivo, setMotivo] = useState<Record<number, string>>({});
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(() => {
    listarCandidatosTryout(plantilla.id, fecha)
      .then((f) => {
        setFilas(f);
        const n: Record<string, string> = {};
        f.forEach((c) => Object.entries(c.puntajes).forEach(([crit, p]) => { n[`${c.id}:${crit}`] = String(p); }));
        setNotas(n);
      })
      .catch((e) => { setFilas([]); toast.error(getErrorMessage(e, "No se pudieron cargar los candidatos")); });
  }, [plantilla.id, fecha]);

  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    listarInteresados().then((r) => setInteresados(r.items)).catch(() => {});
  }, []);

  const disponibles = interesados.filter((i) => !["INSCRITO", "DESCARTADO"].includes(i.estado) && !filas?.some((c) => c.interesadoId === i.id));

  async function accion(fn: () => Promise<unknown>, ok: string) {
    setOcupado(true);
    try { await fn(); toast.success(ok); cargar(); }
    catch (e) { toast.error(getErrorMessage(e, "No se pudo completar la acción")); }
    finally { setOcupado(false); }
  }

  const guardar = (c: CandidatoTryout) => {
    const lista = plantilla.criterios
      .map((cr) => ({ criterioId: cr.criterioId, v: notas[`${c.id}:${cr.criterioId}`] ?? "" }))
      .filter((x) => x.v !== "");
    if (lista.some((x) => !valido(x.v))) { toast.error(`Los puntajes van de 0 a ${PUNTAJE_MAXIMO}, sin decimales`); return; }
    if (lista.length === 0) { toast.error("Escribe al menos un puntaje"); return; }
    return accion(() => guardarPuntajesTryout(c.id, lista.map((x) => ({ criterioId: x.criterioId, puntaje: Number(x.v) }))), "Puntajes guardados");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div><Label htmlFor="tc-fecha">Fecha del tryout</Label><Input id="tc-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="w-44" /></div>
        {puedeCrear && (
          <>
            <div className="w-72">
              <Label>Agregar interesado</Label>
              <Select value={agregar} onValueChange={setAgregar}>
                <SelectTrigger><SelectValue placeholder={disponibles.length ? "Elige un interesado" : "No hay interesados abiertos"} /></SelectTrigger>
                <SelectContent>{disponibles.map((i) => <SelectItem key={i.id} value={String(i.id)}>{i.deportistaNombre} · {i.edad} años</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button disabled={!agregar || ocupado} onClick={() => accion(async () => { await agregarCandidatoTryout(plantilla.id, Number(agregar), fecha); setAgregar(""); }, "Candidato agregado")}>Agregar</Button>
          </>
        )}
      </div>

      {filas === null && <p className="text-sm text-muted-foreground">Cargando…</p>}
      {filas?.length === 0 && <p className="text-sm text-muted-foreground">Sin candidatos para esta fecha. Agrega interesados de Pre-inscripciones para evaluarlos.</p>}

      {filas?.map((c, idx) => (
        <div key={c.id} className="space-y-3 rounded-md border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold">{c.completo ? `#${idx + 1} ` : ""}{c.nombre}</div>
              <div className="text-xs text-muted-foreground">{c.contacto}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm">{c.promedio != null ? `Promedio ${c.promedio}` : "Sin puntajes"} · {c.evaluados}/{c.totalCriterios} criterios</span>
              {!c.completo && <Badge variant="outline">Incompleto</Badge>}
              <Badge variant={c.decision === "APROBADO" ? "default" : c.decision === "RECHAZADO" ? "destructive" : "outline"}>
                {c.decision === "PENDIENTE" ? "Pendiente" : c.decision === "APROBADO" ? "Aprobado" : "Rechazado"}
              </Badge>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {plantilla.criterios.map((cr) => (
              <div key={cr.criterioId}>
                <Label className="text-xs">{cr.nombre}</Label>
                <Input
                  inputMode="numeric" aria-label={`${cr.nombre} de ${c.nombre}`} disabled={c.decision !== "PENDIENTE" || !puedeEditar}
                  value={notas[`${c.id}:${cr.criterioId}`] ?? ""} placeholder={`0-${PUNTAJE_MAXIMO}`}
                  onChange={(e) => setNotas({ ...notas, [`${c.id}:${cr.criterioId}`]: e.target.value })}
                />
              </div>
            ))}
          </div>

          {c.nota && <p className="text-sm text-muted-foreground">Nota: {c.nota}</p>}
          {c.decision === "APROBADO" && (
            <p className="text-sm">
              {c.deportistaId ? "Ya es deportista." : "Aprobado: conviértelo en deportista desde Pre-inscripciones (botón «Convertir en deportista»)."}
            </p>
          )}

          {c.decision === "PENDIENTE" && (
            <div className="flex flex-wrap items-end gap-2">
              {puedeEditar && <Button size="sm" variant="outline" disabled={ocupado} onClick={() => guardar(c)}>Guardar puntajes</Button>}
              {puedeEditar && (
                <>
                  <Input className="w-64" maxLength={300} placeholder="Nota de la decisión (opcional)" aria-label={`Nota de ${c.nombre}`}
                    value={motivo[c.id] ?? ""} onChange={(e) => setMotivo({ ...motivo, [c.id]: e.target.value })} />
                  <Button size="sm" disabled={ocupado || !c.completo} title={c.completo ? "" : "Completa todos los criterios para decidir"}
                    onClick={() => accion(() => decidirCandidatoTryout(c.id, "APROBADO", motivo[c.id]), "Candidato aprobado")}>Aprobar</Button>
                  <Button size="sm" variant="destructive" disabled={ocupado || !c.completo}
                    onClick={() => accion(() => decidirCandidatoTryout(c.id, "RECHAZADO", motivo[c.id]), "Candidato rechazado")}>Rechazar</Button>
                </>
              )}
              {puedeBorrar && (
                <Button size="icon" variant="ghost" aria-label={`Quitar a ${c.nombre}`} disabled={ocupado}
                  onClick={() => accion(() => quitarCandidatoTryout(c.id), "Candidato quitado")}><Trash2 className="h-4 w-4" /></Button>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
