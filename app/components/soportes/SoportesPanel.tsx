"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { getErrorMessage } from "@/lib/api";
import { useUser } from "@/context/UserContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { descargarSoporte, listarSoportes, retirarSoporte, subirSoporte, type Soporte } from "@/app/lib/gastos";

// Soportes (PDF o imagen, máx. 5 MB) de un tercero o de un movimiento. Permisos: ver_soportes, subir_soportes, retirar_soportes.
// Los soportes no se borran: se retiran con motivo y siguen en el historial.

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function SoportesPanel({ tipo, entidadId, titulo }: { tipo: "TERCERO" | "MOVIMIENTO" | "OBLIGACION"; entidadId: number; titulo: string }) {
  const { permissions } = useUser();
  const puedeVer = permissions.includes("ver_soportes");
  const puedeSubir = permissions.includes("subir_soportes");
  const puedeRetirar = permissions.includes("retirar_soportes");
  const [lista, setLista] = useState<Soporte[] | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [motivos, setMotivos] = useState<Record<number, string>>({});
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    if (!puedeVer) return;
    try {
      setLista(await listarSoportes(tipo, entidadId));
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudieron cargar los soportes"));
      setLista([]);
    }
  }, [puedeVer, tipo, entidadId]);

  useEffect(() => {
    setLista(null);
    cargar();
  }, [cargar]);

  if (!puedeVer) return null;

  const subir = async () => {
    if (!archivo) return;
    if (archivo.size > 5 * 1024 * 1024) {
      toast.error("El archivo excede el tamaño máximo de 5 MB");
      return;
    }
    setOcupado(true);
    try {
      await subirSoporte(tipo, entidadId, archivo);
      toast.success("Soporte adjuntado");
      setArchivo(null);
      await cargar();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo subir el soporte"));
    } finally {
      setOcupado(false);
    }
  };

  const bajar = async (s: Soporte) => {
    try {
      await descargarSoporte(s);
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo descargar el soporte"));
    }
  };

  const retirar = async (s: Soporte) => {
    setOcupado(true);
    try {
      await retirarSoporte(s.id, (motivos[s.id] ?? "").trim());
      toast.success("Soporte retirado");
      await cargar();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo retirar el soporte"));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section className="space-y-3 rounded-md border p-3" aria-label={`Soportes de ${titulo}`} data-testid="panel-soportes">
      <h3 className="text-sm font-semibold">Soportes · {titulo}</h3>
      {puedeSubir && (
        <div className="flex flex-wrap items-center gap-2">
          <Input type="file" className="max-w-xs" aria-label="Archivo del soporte" accept="application/pdf,image/jpeg,image/png,image/webp"
            onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
          <Button size="sm" disabled={ocupado || !archivo} onClick={subir}>Subir soporte</Button>
          <span className="text-xs text-muted-foreground">PDF, JPG, PNG o WebP · máx. 5 MB</span>
        </div>
      )}
      <ul className="space-y-2">
        {(lista ?? []).map((s) => (
          <li key={s.id} className={`flex flex-wrap items-center gap-2 text-sm ${s.retirado ? "text-muted-foreground" : ""}`}>
            <span className={s.retirado ? "line-through" : ""}>{s.nombreOriginal}</span>
            <span className="text-xs">{kb(s.tamano)} · {s.subidoEn?.slice(0, 10)}</span>
            {s.retirado ? (
              <Badge variant="outline">Retirado: {s.motivoRetiro}</Badge>
            ) : (
              <>
                <Button size="sm" variant="outline" onClick={() => bajar(s)}>Descargar</Button>
                {puedeRetirar && (
                  <span className="inline-flex gap-1">
                    <Input className="h-8 w-40" placeholder="Motivo (mín. 5)" aria-label={`Motivo para retirar ${s.nombreOriginal}`}
                      value={motivos[s.id] ?? ""} onChange={(e) => setMotivos({ ...motivos, [s.id]: e.target.value })} />
                    <Button size="sm" variant="outline" disabled={ocupado || (motivos[s.id] ?? "").trim().length < 5} onClick={() => retirar(s)}>Retirar</Button>
                  </span>
                )}
              </>
            )}
          </li>
        ))}
        {lista && lista.length === 0 && <li className="text-sm text-muted-foreground">Aún no hay soportes.</li>}
      </ul>
    </section>
  );
}
