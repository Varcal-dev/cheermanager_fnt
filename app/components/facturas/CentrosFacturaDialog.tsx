"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import RepartoEditor, { REPARTO_VACIO, aLineas, errorReparto, type EstadoReparto } from "@/app/components/gastos/RepartoEditor";
import { guardarRepartoFactura, listarCentros, obtenerRepartoFactura, type Centro } from "@/app/lib/centros";
import { getErrorMessage } from "@/lib/api";

// Centro de costo de una factura. Se asigna solo al emitirla (según el grupo del deportista ese día, el evento o la
// tienda) y queda fijo; aquí se consulta y, con permiso, se corrige. Informe de gestión, no contable.

const cop = (n: number) => n.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

export default function CentrosFacturaDialog({
  factura, puedeEditar, onOpenChange,
}: {
  factura: { id: number; numeroFactura: string; total: number; anulada?: boolean } | null;
  puedeEditar: boolean;
  onOpenChange: (abierto: boolean) => void;
}) {
  const [centros, setCentros] = useState<Centro[]>([]);
  const [reparto, setReparto] = useState<EstadoReparto>(REPARTO_VACIO);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const facturaId = factura?.id;
  useEffect(() => {
    if (facturaId === undefined) return;
    let vigente = true;
    setCargando(true);
    setReparto(REPARTO_VACIO);
    Promise.all([puedeEditar ? listarCentros() : Promise.resolve([] as Centro[]), obtenerRepartoFactura(facturaId)])
      .then(([cs, r]) => {
        if (!vigente) return;
        setCentros(cs);
        // Se carga por valor: es lo que suma exactamente el total de la factura.
        setReparto({ modo: "valor", lineas: r.lineas.map((l) => ({ centroId: String(l.centroId), cantidad: String(l.valor ?? "") })) });
        if (!puedeEditar) {
          // Solo lectura: los nombres vienen en el reparto, no hace falta el catálogo.
          setCentros(r.lineas.map((l) => ({ id: l.centroId, nombre: l.centroNombre ?? `Centro ${l.centroId}`, tipo: "OTRO", grupoId: null, grupoNombre: null, eventoId: null, eventoNombre: null, activo: true })));
        }
      })
      .catch((e) => toast.error(getErrorMessage(e, "No se pudo cargar el centro de costo")))
      .finally(() => vigente && setCargando(false));
    return () => { vigente = false; };
  }, [facturaId, puedeEditar]);

  const guardar = async () => {
    if (!factura) return;
    const err = errorReparto(reparto, factura.total, "factura");
    if (err) return void toast.error(err);
    setGuardando(true);
    try {
      await guardarRepartoFactura(factura.id, aLineas(reparto));
      toast.success(reparto.lineas.length ? "Centro de costo guardado" : "Reparto quitado: la factura queda sin asignar");
      onOpenChange(false);
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo guardar el centro de costo"));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={factura !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl" data-testid="dialogo-centros-factura">
        <DialogHeader>
          <DialogTitle>Centro de costo de la factura {factura?.numeroFactura}</DialogTitle>
          <DialogDescription>
            Total {factura ? cop(factura.total) : ""}. Se asignó al emitirla y no cambia si el deportista cambia de grupo después.
            {factura?.anulada ? " La factura está anulada." : ""}
          </DialogDescription>
        </DialogHeader>
        {cargando ? (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        ) : puedeEditar && !factura?.anulada ? (
          <div className="space-y-3">
            <RepartoEditor etiqueta="factura" centros={centros} value={reparto} onChange={setReparto} total={factura?.total} />
            <div className="flex gap-2">
              <Button disabled={guardando} onClick={guardar}>Guardar</Button>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cerrar</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2 text-sm" data-testid="centros-factura-lectura">
            {reparto.lineas.length === 0 ? (
              <p className="text-muted-foreground">Sin asignar.</p>
            ) : (
              <ul className="space-y-1">
                {reparto.lineas.map((l) => (
                  <li key={l.centroId} className="flex justify-between">
                    <span>{centros.find((c) => String(c.id) === l.centroId)?.nombre}</span>
                    <span>{cop(Number(l.cantidad))}</span>
                  </li>
                ))}
              </ul>
            )}
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cerrar</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
