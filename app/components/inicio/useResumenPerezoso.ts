"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import type { CargaPerezosa } from "./comunes";

/**
 * Para pestañas del dashboard que se cargan la primera vez que se abren: `cargar()` consulta una
 * sola vez (las siguientes llamadas no hacen nada) y avisa con un toast si falla; `estado.reintentar()` la repite.
 */
export function useResumenPerezoso<T>(fetcher: () => Promise<T>, errorMsg: string) {
  const [data, setData] = useState<T | null>(null);
  const [cargando, setCargando] = useState(false);
  const [cargado, setCargado] = useState(false);
  const [error, setError] = useState(false);

  const cargar = (forzar = false) => {
    if (cargado && forzar !== true) return;
    setCargado(true);
    setCargando(true);
    setError(false);
    fetcher()
      .then(setData)
      .catch(() => {
        setError(true);
        toast.error(errorMsg);
      })
      .finally(() => setCargando(false));
  };

  const estado: CargaPerezosa<T> = { data, cargando, error, reintentar: () => cargar(true) };
  return { ...estado, estado, cargar };
}
