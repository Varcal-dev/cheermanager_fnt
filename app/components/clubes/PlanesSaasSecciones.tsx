"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { getErrorMessage } from "@/lib/api";
import {
  ETIQUETA_ALCANCE,
  ETIQUETA_CAMPO,
  planesSaasApi,
  type EntradaHistorial,
  type FilaExcepcion,
  type MatrizFunciones,
} from "@/app/lib/planesSaas";
import type { ResumenSuscripcion } from "@/app/lib/suscripcion";

/** Qué función trae cada plan. Quitarla deja a los clubes del plan en solo lectura durante la ventana del plan. */
export function MatrizFuncionesTabla() {
  const [matriz, setMatriz] = useState<MatrizFunciones | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    planesSaasApi.matriz().then(setMatriz).catch((e) => toast.error(getErrorMessage(e, "No se pudo cargar la matriz de funciones")));
  }, []);

  const cambiar = async (planId: number, planNombre: string, codigo: string, nombre: string, clubes: number, habilitada: boolean) => {
    if (!habilitada && clubes > 0 && !confirm(`Quitar «${nombre}» al plan ${planNombre} afecta a ${clubes} club(es): quedan en solo lectura en esa función durante la ventana del plan (no se borran datos). ¿Continuar?`)) {
      return;
    }
    setOcupado(true);
    try {
      const r = await planesSaasApi.fijarFuncion(planId, codigo, habilitada);
      setMatriz(r.matriz);
      toast.success(habilitada ? `«${nombre}» agregada a ${planNombre}` : `«${nombre}» quitada a ${planNombre} (${r.clubesAfectados} club(es))`);
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo cambiar la función"));
    } finally {
      setOcupado(false);
    }
  };

  if (!matriz) return <p className="text-muted-foreground">Cargando…</p>;
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">Las funciones aún no construidas aparecen deshabilitadas.</p>
      <div className="overflow-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-2">Función</th>
              {matriz.planes.map((p) => <th key={p.id} className="p-2 text-center">{p.nombre}<div className="text-xs font-normal text-muted-foreground">{p.clubes} club(es)</div></th>)}
            </tr>
          </thead>
          <tbody>
            {matriz.funciones.map((f) => (
              <tr key={f.codigo} className="border-t">
                <td className="p-2">
                  <div className="font-medium">{f.nombre} {!f.disponible && <Badge variant="secondary">Próximamente</Badge>}</div>
                  {f.descripcion && <div className="text-xs text-muted-foreground">{f.descripcion}</div>}
                </td>
                {matriz.planes.map((p) => (
                  <td key={p.id} className="p-2 text-center">
                    <Switch
                      aria-label={`${f.nombre} en ${p.nombre}`}
                      disabled={ocupado || !f.disponible}
                      checked={f.planesQueLaTraen.includes(p.id)}
                      onCheckedChange={(on) => cambiar(p.id, p.nombre, f.codigo, f.nombre, p.clubes, on)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type Eleccion = "PLAN" | "AGREGA" | "QUITA";
const aEleccion = (e: boolean | null): Eleccion => (e === null ? "PLAN" : e ? "AGREGA" : "QUITA");

/** Cortesías y acuerdos: agrega o quita una función a un club concreto, con motivo. */
export function ExcepcionesClub({ clubes }: { clubes: ResumenSuscripcion[] }) {
  const [clubId, setClubId] = useState("");
  const [filas, setFilas] = useState<FilaExcepcion[]>([]);
  const [elegido, setElegido] = useState<Record<string, Eleccion>>({});
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);

  const aplicarFilas = (f: FilaExcepcion[]) => {
    setFilas(f);
    setElegido(Object.fromEntries(f.map((x) => [x.codigo, aEleccion(x.excepcion)])));
    setMotivos(Object.fromEntries(f.map((x) => [x.codigo, x.motivo ?? ""])));
  };

  const cargar = async (id: string) => {
    setClubId(id);
    setFilas([]);
    if (!id) return;
    try {
      aplicarFilas(await planesSaasApi.excepciones(Number(id)));
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudieron cargar las funciones del club"));
    }
  };

  const aplicar = async (f: FilaExcepcion) => {
    const eleccion = elegido[f.codigo];
    const motivo = (motivos[f.codigo] ?? "").trim();
    if (eleccion !== "PLAN" && motivo === "") return void toast.error("Escribe el motivo de la excepción (cortesía, contrato, mora…)");
    setOcupado(true);
    try {
      aplicarFilas(await planesSaasApi.fijarExcepcion(Number(clubId), f.codigo, eleccion === "PLAN" ? null : eleccion === "AGREGA", motivo));
      toast.success("Excepción guardada");
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo guardar la excepción"));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="max-w-sm">
        <Label>Club</Label>
        <Select value={clubId} onValueChange={cargar}>
          <SelectTrigger><SelectValue placeholder="Elige un club" /></SelectTrigger>
          <SelectContent>{clubes.map((c) => <SelectItem key={c.clubId} value={String(c.clubId)}>{c.clubNombre} · {c.planNombre ?? "sin plan"}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {filas.length > 0 && (
        <div className="overflow-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left"><tr><th className="p-2">Función</th><th className="p-2">Su plan</th><th className="p-2">Para este club</th><th className="p-2">Motivo</th><th className="p-2">Ahora</th><th className="p-2" /></tr></thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.codigo} className="border-t">
                  <td className="p-2 font-medium">{f.nombre}</td>
                  <td className="p-2">{f.delPlan ? "Incluida" : "No incluida"}</td>
                  <td className="p-2">
                    <select aria-label={`Excepción de ${f.nombre}`} className="h-9 rounded-md border bg-background px-2" value={elegido[f.codigo]} onChange={(e) => setElegido({ ...elegido, [f.codigo]: e.target.value as Eleccion })}>
                      <option value="PLAN">Lo del plan</option>
                      <option value="AGREGA">Agregar (cortesía)</option>
                      <option value="QUITA">Quitar</option>
                    </select>
                  </td>
                  <td className="p-2"><Input value={motivos[f.codigo] ?? ""} maxLength={200} disabled={elegido[f.codigo] === "PLAN"} onChange={(e) => setMotivos({ ...motivos, [f.codigo]: e.target.value })} /></td>
                  <td className="p-2"><Badge variant={f.efectiva ? "default" : "secondary"}>{f.efectiva ? "Tiene" : "No tiene"}</Badge></td>
                  <td className="p-2 text-right"><Button size="sm" variant="outline" disabled={ocupado || elegido[f.codigo] === aEleccion(f.excepcion)} onClick={() => aplicar(f)}>Aplicar</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const TIPOS: Record<EntradaHistorial["tipo"], string> = { PLAN: "Plan", PAQUETE: "Paquete", CLUB: "Club", FUNCION: "Función" };

export function EntradasHistorial() {
  const [filas, setFilas] = useState<EntradaHistorial[] | null>(null);

  useEffect(() => {
    planesSaasApi.historial(200).then(setFilas).catch((e) => toast.error(getErrorMessage(e, "No se pudo cargar el historial")));
  }, []);

  if (!filas) return <p className="text-muted-foreground">Cargando…</p>;
  return (
    <div className="overflow-auto rounded-md border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left"><tr><th className="p-2">Fecha</th><th className="p-2">Quién</th><th className="p-2">Qué</th><th className="p-2">Cambio</th><th className="p-2">Alcance</th><th className="p-2">Nota</th></tr></thead>
        <tbody>
          {filas.map((h) => (
            <tr key={h.id} className="border-t align-top">
              <td className="whitespace-nowrap p-2">{new Date(h.fecha).toLocaleString("es-CO")}</td>
              <td className="p-2">{h.usuario ?? "—"}</td>
              <td className="p-2"><span className="text-xs text-muted-foreground">{TIPOS[h.tipo]}</span><div>{h.referencia ?? "—"}</div></td>
              <td className="p-2"><span className="text-xs text-muted-foreground">{ETIQUETA_CAMPO[h.campo] ?? h.campo}</span><div>{h.valorAnterior ?? "—"} → {h.valorNuevo ?? "—"}</div></td>
              <td className="p-2">{h.alcance ? ETIQUETA_ALCANCE[h.alcance] : "—"}</td>
              <td className="p-2">{h.nota ?? ""}</td>
            </tr>
          ))}
          {filas.length === 0 && <tr><td className="p-6 text-center text-muted-foreground" colSpan={6}>Aún no hay cambios registrados.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
