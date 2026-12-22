import { useCallback, useRef, useState } from "react";

/**
 * Evita el doble clic al guardar: mientras una operación está en curso, otra llamada se ignora (devuelve undefined)
 * y `guardando` queda en true para deshabilitar el botón. El `useRef` corta el segundo clic aunque React aún no
 * haya repintado el botón; el estado solo sirve para la pantalla.
 */
export function useGuardar() {
  const enCurso = useRef(false);
  const [guardando, setGuardando] = useState(false);

  const ejecutar = useCallback(async <T,>(operacion: () => Promise<T>): Promise<T | undefined> => {
    if (enCurso.current) return undefined;
    enCurso.current = true;
    setGuardando(true);
    try {
      return await operacion();
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }, []);

  return { guardando, ejecutar };
}
