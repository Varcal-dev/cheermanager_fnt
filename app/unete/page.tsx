"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MapPin, Search, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  API_PUBLICA_URL,
  esSlugValido,
  normalizarSlug,
  sinTildes,
  type ResumenClub,
} from "@/app/lib/club-publico";

// Página pública "Únete": directorio de los clubes del sistema. La página de cada club vive en /unete/[slug].
// Usa fetch y no el cliente `api`: es pública y no debe mandar al login ni arrastrar la sesión.
// Datos: GET /api/public/clubes.

async function pedirDirectorio(): Promise<ResumenClub[]> {
  const res = await fetch(`${API_PUBLICA_URL}/api/public/clubes`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("No se pudo cargar la información.");
  return res.json();
}

function Directorio() {
  const [clubes, setClubes] = useState<ResumenClub[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const router = useRouter();
  const parametros = useSearchParams();

  // Enlaces anteriores (/unete?club=slug): se llevan a la página propia del club.
  const clubAntiguo = normalizarSlug(parametros.get("club") ?? "");
  useEffect(() => {
    if (!clubAntiguo) return;
    router.replace(esSlugValido(clubAntiguo) ? `/unete/${clubAntiguo}` : "/unete");
  }, [clubAntiguo, router]);

  useEffect(() => {
    pedirDirectorio()
      .then(setClubes)
      .catch((e: Error) => setError(e.message));
  }, []);

  const visibles = useMemo(() => {
    const q = sinTildes(busqueda.trim());
    return (clubes ?? []).filter(
      (c) => !q || sinTildes(`${c.nombre} ${c.ciudades.join(" ")} ${c.niveles.join(" ")}`).includes(q),
    );
  }, [clubes, busqueda]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 md:py-12">
      <div>
        <h1 className="text-3xl font-display font-bold tracking-tight">Únete a un club</h1>
        <p className="text-muted-foreground">
          Conoce los clubes de cheerleading que usan CheerManager: dónde entrenan, qué grupos tienen y en qué horarios.
        </p>
      </div>

      <div className="relative flex w-full items-center sm:max-w-sm">
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por club, ciudad o nivel…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="h-11 pl-9 md:h-9"
        />
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!error && clubes === null && <p className="text-sm text-muted-foreground">Cargando clubes…</p>}
      {clubes !== null && visibles.length === 0 && (
        <p className="rounded-lg border bg-card py-10 text-center text-sm text-muted-foreground">
          {clubes.length === 0 ? "Aún no hay clubes publicados." : "Ningún club coincide con la búsqueda."}
        </p>
      )}

      <ul className="grid gap-4 sm:grid-cols-2">
        {visibles.map((c) => (
          <li key={c.slug}>
            <Card className="h-full">
              <CardHeader>
                <CardTitle className="text-lg">{c.nombre}</CardTitle>
                <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {c.ciudades.length > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {c.ciudades.join(", ")}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> {c.totalGrupos} {c.totalGrupos === 1 ? "grupo" : "grupos"}
                  </span>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {c.niveles.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {c.niveles.map((n) => (
                      <Badge key={n} variant="outline">{n}</Badge>
                    ))}
                  </div>
                )}
                <Button asChild className="max-sm:min-h-11 max-sm:w-full">
                  <Link href={`/unete/${encodeURIComponent(c.slug)}`}>Ver el club</Link>
                </Button>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function UnetePage() {
  // useSearchParams exige Suspense.
  return (
    <Suspense fallback={<p className="px-4 py-8 text-sm text-muted-foreground">Cargando…</p>}>
      <Directorio />
    </Suspense>
  );
}
