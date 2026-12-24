"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "react-toastify";
import { getErrorMessage } from "@/lib/api";
import ProtectedRoute from "@/components/ProtectedRoute";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { obtenerMiPerfil, type MiPerfil } from "@/app/lib/portal";
import {
  TIPOS, etiquetaTipo, portalMisSolicitudes, portalRadicarSolicitud, type SolicitudTitular, type TipoSolicitud,
} from "@/app/lib/solicitudes-titular";

const SIN_DEPORTISTA = "propia";

function Contenido() {
  const [perfil, setPerfil] = useState<MiPerfil | null>(null);
  const [lista, setLista] = useState<SolicitudTitular[] | null>(null);
  const [tipo, setTipo] = useState<TipoSolicitud>("CONSULTA");
  const [deportista, setDeportista] = useState(SIN_DEPORTISTA);
  const [descripcion, setDescripcion] = useState("");
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(() => {
    portalMisSolicitudes().then(setLista).catch((e) => {
      setLista([]);
      toast.error(getErrorMessage(e, "No se pudieron cargar tus solicitudes"));
    });
  }, []);

  useEffect(() => {
    cargar();
    obtenerMiPerfil().then(setPerfil).catch(() => setPerfil(null));
  }, [cargar]);

  const enviar = async () => {
    setEnviando(true);
    try {
      await portalRadicarSolicitud({
        tipo,
        descripcion: descripcion.trim(),
        deportistaId: deportista === SIN_DEPORTISTA ? undefined : Number(deportista),
      });
      toast.success("Solicitud radicada. El club te responderá dentro del plazo legal.");
      setDescripcion("");
      cargar();
    } catch (e) {
      toast.error(getErrorMessage(e, "No se pudo radicar la solicitud"));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4">
      <Button asChild variant="ghost" size="sm">
        <Link href="/mi">
          <ArrowLeft className="h-4 w-4 mr-1" /> Volver al portal
        </Link>
      </Button>
      <h1 className="text-2xl font-bold">Mis datos personales</h1>
      <p className="text-sm text-muted-foreground">
        Puedes consultar, corregir o pedir la supresión de tus datos, o revocar tus autorizaciones. El club responde las
        consultas en 10 días hábiles y los reclamos en 15 (Ley 1581 de 2012).
      </p>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Nueva solicitud</CardTitle>
          <CardDescription>Plazo: {TIPOS.find((t) => t.valor === tipo)?.plazo}.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label>Qué quieres hacer</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as TipoSolicitud)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {TIPOS.map((t) => <SelectItem key={t.valor} value={t.valor}>{t.etiqueta}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {perfil && perfil.deportistas.length > 0 && (
            <div>
              <Label>Datos de</Label>
              <Select value={deportista} onValueChange={setDeportista}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_DEPORTISTA}>Mi propia cuenta</SelectItem>
                  {perfil.deportistas.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>{d.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label>Detalle de tu solicitud</Label>
            <Textarea rows={4} maxLength={2000} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
          </div>
          <Button onClick={enviar} disabled={enviando || descripcion.trim().length < 5}>
            {enviando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Radicar solicitud
          </Button>
        </CardContent>
      </Card>

      <h2 className="text-lg font-semibold">Mis solicitudes</h2>
      {lista === null && <Loader2 className="h-5 w-5 animate-spin" />}
      {lista?.length === 0 && <p className="text-sm text-muted-foreground">Aún no has radicado solicitudes.</p>}
      {lista?.map((s) => (
        <Card key={s.id}>
          <CardContent className="space-y-2 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">#{s.id} · {etiquetaTipo(s.tipo)}</span>
              <Badge variant={s.estado === "RESPONDIDA" ? "secondary" : "outline"}>
                {s.estado === "RESPONDIDA" ? "Respondida" : s.estado === "EN_TRAMITE" ? "En trámite" : "Recibida"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Radicada {s.fechaRecepcion} · el club debe responder antes del {s.fechaLimite}
            </p>
            <p>{s.descripcion}</p>
            {s.respuesta && (
              <Alert className="py-2">
                <AlertDescription><b>Respuesta ({s.fechaRespuesta}):</b> {s.respuesta}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function SolicitudesPortalPage() {
  return (
    <ProtectedRoute requiredPermission="acceder_portal">
      <Contenido />
    </ProtectedRoute>
  );
}
