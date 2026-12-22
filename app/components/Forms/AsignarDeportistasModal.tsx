"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle2, Loader2, Search, XCircle } from "lucide-react";
import { toast } from "react-toastify";
import { api } from "@/lib/api";
import { hoyBogota } from "@/app/lib/formato";

interface Candidato {
  deportistaId: number;
  nombreCompleto: string;
  genero: string;
  nivel: string;
  edad: number | null;
  elegible: boolean;
  motivo: string | null;
  // true cuando el único impedimento es el cupo o el rango de año: es un aviso y decide el entrenador/director.
  permiteExcepcion?: boolean;
}

interface CandidatosResponse {
  grupoNombre: string;
  cupoActual: number;
  cupoMaximo: number | null;
  elegibles: Candidato[];
  noElegibles: Candidato[];
}

export default function AsignarDeportistasModal({
  grupoId,
  grupoNombre,
  open,
  onOpenChange,
  onDeportistaAgregado,
}: {
  grupoId: number;
  grupoNombre: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeportistaAgregado: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<CandidatosResponse | null>(null);
  const [search, setSearch] = useState("");
  const [addingId, setAddingId] = useState<number | null>(null);
  const [mostrarNoElegibles, setMostrarNoElegibles] = useState(false);
  // Desde cuándo está en el grupo (vacío = hoy). Define el centro de costo de sus facturas de esa época.
  const [desde, setDesde] = useState("");
  // Deportista que se va a agregar pese al aviso de cupo/rango, y la nota que deja quien decide.
  const [confirmando, setConfirmando] = useState<Candidato | null>(null);
  const [nota, setNota] = useState("");

  const fetchCandidatos = () => {
    setLoading(true);
    api
      .get(`/api/grupos/${grupoId}/candidatos`)
      .then((res) => setData(res.data))
      .catch((err) => {
        console.error("Error cargando candidatos:", err);
        toast.error("No se pudo cargar la lista de candidatos");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (open) {
      setSearch("");
      setMostrarNoElegibles(false);
      setDesde("");
      setConfirmando(null);
      setNota("");
      fetchCandidatos();
    }
  }, [open, grupoId]);

  const handleAdd = async (candidato: Candidato, observaciones = "") => {
    setAddingId(candidato.deportistaId);
    try {
      const response = await api.post(`/api/grupos/${grupoId}/agregar-deportistas`, {
        deportistaId: candidato.deportistaId,
        observaciones,
        ...(desde ? { fechaInicio: desde } : {}),
      });
      // El backend devuelve un string plano, no un objeto { mensaje }.
      // Si quedó sobre el cupo o fuera del rango, el backend lo agrega y responde con un "Aviso: ...".
      const respuesta = String(response.data || "Deportista añadido correctamente");
      if (respuesta.includes("Aviso:")) toast.warn(respuesta);
      else toast.success(respuesta);
      setConfirmando(null);
      setNota("");

      // Se quita de la lista local (en vez de cerrar el modal) para poder
      // seguir añadiendo al siguiente deportista sin reabrir nada.
      setData((prev) =>
        prev
          ? {
              ...prev,
              cupoActual: prev.cupoActual + 1,
              elegibles: prev.elegibles.filter(
                (d) => d.deportistaId !== candidato.deportistaId,
              ),
              noElegibles: prev.noElegibles.filter(
                (d) => d.deportistaId !== candidato.deportistaId,
              ),
            }
          : prev,
      );
      onDeportistaAgregado();

      // Si con esta asignación el grupo llegó al cupo máximo, refrescamos
      // para que el resto de elegibles pase a "no elegible: cupo lleno".
      if (data?.cupoMaximo != null && data.cupoActual + 1 >= data.cupoMaximo) {
        fetchCandidatos();
      }
    } catch (error: any) {
      console.error("Error al agregar deportista:", error);
      toast.error(
        error.response?.data ?? "Error al agregar deportista. Intenta de nuevo.",
      );
    } finally {
      setAddingId(null);
    }
  };

  const filtro = (lista: Candidato[]) =>
    lista.filter((d) =>
      d.nombreCompleto.toLowerCase().includes(search.toLowerCase()),
    );

  const elegiblesFiltrados = useMemo(
    () => (data ? filtro(data.elegibles) : []),
    [data, search],
  );
  const noElegiblesFiltrados = useMemo(
    () => (data ? filtro(data.noElegibles) : []),
    [data, search],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Añadir deportistas a: {grupoNombre}</DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Cargando candidatos...
          </div>
        ) : data ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 flex-1">
                <Search className="h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar deportista..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="ml-3 flex items-center gap-2 text-sm">
                <label htmlFor="desde-grupo" className="text-muted-foreground whitespace-nowrap">Desde</label>
                <Input
                  id="desde-grupo"
                  type="date"
                  value={desde}
                  max={hoyBogota()}
                  onChange={(e) => setDesde(e.target.value)}
                  className="h-9 w-40"
                  title="Desde cuándo está en el grupo (vacío = hoy)"
                />
              </div>
              {data.cupoMaximo != null && (
                <Badge
                  variant="outline"
                  className={
                    data.cupoActual >= data.cupoMaximo
                      ? "ml-3 bg-red-50 text-red-700 border-red-200"
                      : "ml-3"
                  }
                >
                  Cupo: {data.cupoActual}/{data.cupoMaximo}
                </Badge>
              )}
            </div>

            <div className="space-y-2 max-h-[360px] overflow-y-auto">
              {elegiblesFiltrados.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">
                  No hay deportistas elegibles disponibles para este grupo.
                </p>
              ) : (
                elegiblesFiltrados.map((d) => (
                  <div
                    key={d.deportistaId}
                    className="flex items-center justify-between border p-2 rounded"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                      <div>
                        <p className="font-medium">{d.nombreCompleto}</p>
                        <p className="text-sm text-gray-600">
                          {d.genero} · {d.nivel}
                          {d.edad != null ? ` · ${d.edad} años` : ""}
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={addingId === d.deportistaId}
                      onClick={() => handleAdd(d)}
                    >
                      {addingId === d.deportistaId ? "Añadiendo..." : "Añadir"}
                    </Button>
                  </div>
                ))
              )}
            </div>

            {confirmando && (
              <div
                role="alert"
                className="rounded border border-amber-300 bg-amber-50 p-3 space-y-2 text-sm"
              >
                <p className="flex items-start gap-2 font-medium text-amber-900">
                  <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>
                    {confirmando.nombreCompleto}: {confirmando.motivo}. ¿Añadirlo de todos modos?
                  </span>
                </p>
                <Input
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  maxLength={200}
                  placeholder="Nota opcional (ej. temporal hasta el torneo, o permanente)"
                  className="h-9 bg-white"
                  aria-label="Nota de la excepción"
                />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setConfirmando(null)}>
                    Cancelar
                  </Button>
                  <Button
                    size="sm"
                    disabled={addingId === confirmando.deportistaId}
                    onClick={() => handleAdd(confirmando, nota.trim())}
                  >
                    {addingId === confirmando.deportistaId ? "Añadiendo..." : "Sí, añadir"}
                  </Button>
                </div>
              </div>
            )}

            {noElegiblesFiltrados.length > 0 && (
              <div className="pt-2 border-t">
                <button
                  type="button"
                  className="text-sm text-muted-foreground hover:underline"
                  onClick={() => setMostrarNoElegibles((v) => !v)}
                >
                  {mostrarNoElegibles ? "Ocultar" : "Mostrar"} no elegibles (
                  {noElegiblesFiltrados.length})
                </button>

                {mostrarNoElegibles && (
                  <div className="space-y-2 mt-2 max-h-[200px] overflow-y-auto">
                    {noElegiblesFiltrados.map((d) => (
                      <div
                        key={d.deportistaId}
                        className="flex items-center justify-between border p-2 rounded bg-muted/40"
                      >
                        <div className="flex items-center gap-2">
                          <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                          <div>
                            <p className="font-medium">{d.nombreCompleto}</p>
                            <p className={d.permiteExcepcion ? "text-sm text-amber-700" : "text-sm text-red-600"}>
                              {d.motivo}
                            </p>
                          </div>
                        </div>
                        {d.permiteExcepcion && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={addingId === d.deportistaId}
                            onClick={() => {
                              setConfirmando(d);
                              setNota("");
                            }}
                          >
                            Añadir de todos modos
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}