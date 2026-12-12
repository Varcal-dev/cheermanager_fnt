"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import PlanesSaasPantalla from "@/app/components/clubes/PlanesSaasPantalla";

export default function PlanesSaasPage() {
  return (
    <ProtectedRoute requiredPermission="gestionar_clubes">
      <PlanesSaasPantalla />
    </ProtectedRoute>
  );
}
