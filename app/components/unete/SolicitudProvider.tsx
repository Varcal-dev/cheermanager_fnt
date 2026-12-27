"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

// Enlaza la oferta deportiva (tarjetas de grupo, renderizadas en el servidor) con el formulario de solicitud:
// al pulsar "Me interesa este grupo" se preselecciona esa división en el formulario.
interface SolicitudContexto {
  grupoInteres: string | null;
  elegirGrupo: (nombre: string) => void;
}

const Contexto = createContext<SolicitudContexto | null>(null);

export function SolicitudProvider({ children }: { children: ReactNode }) {
  const [grupoInteres, setGrupoInteres] = useState<string | null>(null);
  const elegirGrupo = useCallback((nombre: string) => setGrupoInteres(nombre), []);
  const valor = useMemo(() => ({ grupoInteres, elegirGrupo }), [grupoInteres, elegirGrupo]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSolicitud() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("useSolicitud debe usarse dentro de SolicitudProvider");
  return contexto;
}
