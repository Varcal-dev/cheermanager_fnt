import Link from "next/link";

/**
 * Estado para club inexistente, página no publicada o club inactivo/suspendido.
 * El backend responde 404 en todos esos casos a propósito (no revela cuál es cuál), así que la
 * página no los distingue: lo explica con honestidad y ofrece el directorio de clubes.
 */
export function ClubNoDisponible() {
  return (
    <div className="cl-estado">
      <p className="cl-estado-marca">CheerManager · Únete</p>
      <p className="cl-estado-codigo" aria-hidden="true">
        404
      </p>
      <h1>Este club no está disponible</h1>
      <p>
        No encontramos este club o su página todavía no está publicada. Puede que el enlace haya cambiado, que el club
        esté inactivo o que haya decidido no aparecer en el directorio público.
      </p>
      <div className="cl-estado-acciones">
        <Link className="cl-boton cl-boton--acento" href="/unete">
          Ver todos los clubes
        </Link>
      </div>
    </div>
  );
}
