"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import ProtectedRoute from "@/components/ProtectedRoute";
import { api, getErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SOPORTES_PAGO, liquidarHoras, vistaPreviaLiquidacion, type SoportePago, type VistaLiquidacion } from "@/app/lib/pago-horas";
import { hoyBogota } from "@/app/lib/formato";

// Pago de horas del personal (F3 3.2): vista previa de las horas sin pagar de un entrenador y, al confirmar, nace un gasto por tercero.
// Cada hora se valora con el vínculo vigente de su día (solo vínculos por hora y con tercero). Una hora no se paga dos veces;
// si se anula el gasto, sus horas quedan libres. Permiso: liquidar_horas_personal.

interface EntrenadorOpcion { id: number; persona: { nombre: string; apellidos: string } }

const moneda = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const hoyISO = () => hoyBogota();
const inicioDeMes = () => {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-01`;
};

function Contenido() {
  const [entrenadores, setEntrenadores] = useState<EntrenadorOpcion[]>([]);
  const [entrenadorId, setEntrenadorId] = useState("");
  const [desde, setDesde] = useState(inicioDeMes());
  const [hasta, setHasta] = useState(hoyISO());
  const [tipo, setTipo] = useState<SoportePago>("CUENTA_COBRO");
  const [numero, setNumero] = useState("");
  const [vista, setVista] = useState<VistaLiquidacion | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    api.get<EntrenadorOpcion[]>("/api/entrenadores").then((r) => setEntrenadores(r.data)).catch(() => setEntrenadores([]));
  }, []);

  const revisar = async () => {
    if (!entrenadorId) return void toast.error("Elige el entrenador");
    setOcupado(true);
    try {
      setVista(await vistaPreviaLiquidacion(Number(entrenadorId), desde, hasta));
    } catch (e) {
      setVista(null);
      toast.error(getErrorMessage(e, "No se pudieron revisar las horas"));
    } finally {
      setOcupado(false);
    }
  };

  const confirmar = async () => {
    if (!vista) return;
    if (!window.confirm(`Se creará el gasto por ${moneda.format(vista.total)} (${vista.horasLiquidables} h). ¿Confirmas?`)) return;
    setOcupado(true);
    try {
      const r = await liquidarHoras({ entrenadorId: vista.entrenadorId, desde: vista.desde, hasta: vista.hasta, tipoSoporte: tipo, numeroSoporte: numero.trim() || null, fechaVencimiento: null });
      toast.success(`Liquidadas ${r.horas} h por ${moneda.format(r.total)}: ${r.gastos.length} gasto(s) creado(s). Se pagan desde Gastos.`);
      setVista(null);
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo liquidar"));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold">Pago de horas</h1>
        <p className="text-sm text-muted-foreground">Liquida las horas dictadas por un entrenador con el valor de su vínculo. Se crea un gasto por pagar; el pago se hace desde Gastos.</p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-6">
          <div className="space-y-1">
            <Label htmlFor="ph-entrenador">Entrenador</Label>
            <select id="ph-entrenador" className="h-9 rounded-md border bg-background px-2 text-sm" value={entrenadorId} onChange={(e) => { setEntrenadorId(e.target.value); setVista(null); }}>
              <option value="">Elige…</option>
              {entrenadores.map((e) => <option key={e.id} value={e.id}>{e.persona.nombre} {e.persona.apellidos}</option>)}
            </select>
          </div>
          <div className="space-y-1"><Label htmlFor="ph-desde">Desde</Label><Input id="ph-desde" type="date" className="w-40" value={desde} onChange={(e) => { setDesde(e.target.value); setVista(null); }} /></div>
          <div className="space-y-1"><Label htmlFor="ph-hasta">Hasta</Label><Input id="ph-hasta" type="date" className="w-40" value={hasta} onChange={(e) => { setHasta(e.target.value); setVista(null); }} /></div>
          <Button onClick={revisar} disabled={ocupado}>Revisar horas</Button>
        </CardContent>
      </Card>

      {vista && (
        <>
          <div className="grid gap-3 sm:grid-cols-3" data-testid="resumen-liquidacion">
            <Card><CardHeader className="pb-1"><CardDescription>Horas por liquidar</CardDescription><CardTitle>{vista.horasLiquidables} h</CardTitle></CardHeader></Card>
            <Card><CardHeader className="pb-1"><CardDescription>Total a pagar</CardDescription><CardTitle>{moneda.format(vista.total)}</CardTitle></CardHeader></Card>
            <Card><CardHeader className="pb-1"><CardDescription>Horas que no se liquidan</CardDescription><CardTitle>{vista.horasExcluidas} h</CardTitle></CardHeader></Card>
          </div>

          <Card>
            <CardContent className="pt-6">
              {vista.lineas.length === 0 ? (
                <p className="py-4 text-center text-muted-foreground">No hay horas sin pagar en ese rango.</p>
              ) : (
                <Table data-testid="tabla-horas-liquidar">
                  <TableHeader><TableRow>
                    <TableHead>Fecha</TableHead><TableHead className="text-right">Horas</TableHead><TableHead className="text-right">Valor por hora</TableHead>
                    <TableHead className="text-right">Importe</TableHead><TableHead>Estado</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {vista.lineas.map((l) => (
                      <TableRow key={l.horaId}>
                        <TableCell>{l.fecha}</TableCell>
                        <TableCell className="text-right">{l.horas}</TableCell>
                        <TableCell className="text-right">{l.valorHora != null ? moneda.format(l.valorHora) : "—"}</TableCell>
                        <TableCell className="text-right">{l.importe != null ? moneda.format(l.importe) : "—"}</TableCell>
                        <TableCell className={l.motivo ? "text-xs text-amber-700" : "text-xs text-muted-foreground"}>{l.motivo ?? "Se liquida"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {vista.gastos.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-base">Se creará</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <ul className="text-sm" data-testid="gastos-a-crear">
                  {vista.gastos.map((g) => <li key={g.terceroId}>Un gasto a <strong>{g.tercero}</strong> por {moneda.format(g.total)} ({g.horas} h)</li>)}
                </ul>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="ph-soporte">Soporte</Label>
                    <select id="ph-soporte" className="h-9 rounded-md border bg-background px-2 text-sm" value={tipo} onChange={(e) => setTipo(e.target.value as SoportePago)}>
                      {SOPORTES_PAGO.map((s) => <option key={s.valor} value={s.valor}>{s.etiqueta}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1"><Label htmlFor="ph-numero">N.º del soporte (opcional)</Label><Input id="ph-numero" maxLength={60} className="w-48" value={numero} onChange={(e) => setNumero(e.target.value)} /></div>
                  <Button onClick={confirmar} disabled={ocupado}>Liquidar</Button>
                </div>
                <p className="text-xs text-muted-foreground">Sin IVA ni retenciones: si aplican, ajústalas en el gasto. En una relación laboral, la nómina y las prestaciones las liquida el contador.</p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

export default function PagoHorasPage() {
  return (
    <ProtectedRoute requiredPermission="liquidar_horas_personal">
      <Contenido />
    </ProtectedRoute>
  );
}
