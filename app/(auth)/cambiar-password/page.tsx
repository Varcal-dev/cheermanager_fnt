"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut } from "lucide-react";
import { api } from "@/lib/api";
import { useUser } from "@/context/UserContext";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AuthFondo } from "@/app/components/brand/AuthFondo";
import { Logo } from "@/app/components/brand/Logo";
import { useLogout } from "@/app/components/use-logout";

export default function CambiarPasswordPage() {
  const router = useRouter();
  const { user, loading: userLoading, refreshUser } = useUser();
  // Sin menús en esta pantalla, es la única salida para quien no quiere (o no puede) cambiar la clave ahora.
  const cerrarSesion = useLogout();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Sin token/usuario no hay nada que cambiar: al login.
  useEffect(() => {
    if (!userLoading && !user) {
      router.push("/login");
    }
  }, [userLoading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (newPassword.length < 8) {
      setError("La nueva contraseña debe tener al menos 8 caracteres");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Las contraseñas no coinciden");
      return;
    }
    if (newPassword === currentPassword) {
      setError("La nueva contraseña debe ser distinta de la actual");
      return;
    }

    setLoading(true);
    try {
      const response = await api.post("/api/change-password", {
        currentPassword,
        newPassword,
      });

      if (response.data.success) {
        // Refrescamos el usuario: requiereCambioPassword ya debería venir en
        // false, así que RouteGuard dejará de forzar esta pantalla.
        await refreshUser();
        router.push("/");
      } else {
        setError(response.data.message || "No se pudo cambiar la contraseña");
      }
    } catch (err: any) {
      if (err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError("Error al conectar con el servidor");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFondo>
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-2 items-center text-center">
          <Logo variante="vertical" tono="color" alto={72} className="mb-2" />
          <CardTitle className="text-2xl font-bold text-primary">
            Cambio de contraseña requerido
          </CardTitle>
          <CardDescription>
            Por seguridad, debes establecer una nueva contraseña antes de continuar.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive" className="text-sm py-2">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Contraseña actual</Label>
              <Input
                id="currentPassword"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={loading}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">Nueva contraseña</Label>
              <Input
                id="newPassword"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={loading}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmar nueva contraseña</Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={loading}
                required
              />
            </div>
          </CardContent>
          <CardFooter className="flex-col gap-2">
            <Button type="submit" className="w-full" disabled={loading}>
              <KeyRound size={18} className="mr-2" />
              {loading ? "Actualizando..." : "Actualizar contraseña"}
            </Button>
            <Button type="button" variant="ghost" className="w-full" disabled={loading} onClick={cerrarSesion}>
              <LogOut size={18} className="mr-2" />
              Cerrar sesión
            </Button>
          </CardFooter>
        </form>
      </Card>
    </AuthFondo>
  );
}