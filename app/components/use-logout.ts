"use client";

import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { api, limpiarSesionLocal } from "@/lib/api";
import { useUser } from "@/context/UserContext";

/** Cierre de sesión compartido por la barra superior (escritorio/tablet) y la hoja "Más" (teléfono). */
export function useLogout() {
  const router = useRouter();
  const { setUser } = useUser();

  const salir = () => {
    limpiarSesionLocal();
    setUser(null);
    router.push("/login");
  };

  return async () => {
    try {
      const response = await api.post("/api/logout", {});

      if (response.status === 200) {
        salir();
      } else {
        console.error("Error al cerrar sesión:", response.statusText);
        toast.error("Error al cerrar sesión. Por favor, inténtalo de nuevo.");
      }
    } catch (error: unknown) {
      // 400/401: el servidor ya no reconoce el token (vencido o revocado); no queda nada que cerrar allá.
      const estado = (error as { response?: { status?: number } } | null)?.response?.status;
      if (estado === 400 || estado === 401) {
        salir();
        return;
      }
      console.error("Error en la petición de cierre de sesión:", error);
      toast.error("Error al cerrar sesión. Por favor, inténtalo de nuevo.");
    }
  };
}
