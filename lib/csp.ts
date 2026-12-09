// Politica de seguridad de contenido (CSP). Se arma por peticion en middleware.ts porque lleva un nonce distinto cada vez.
//
// scripts: solo corren los que llevan el nonce (Next se lo pone solo a los suyos) y los que ellos carguen ('strict-dynamic').
//   Un <script> inyectado por un atacante no tiene el nonce, asi que no se ejecuta. 'self' queda como respaldo para
//   navegadores viejos que no entienden 'strict-dynamic' (los modernos lo ignoran).
// estilos: se mantiene 'unsafe-inline' (Tailwind, recharts y react-toastify usan estilos en linea); el riesgo es mucho menor
//   que el de los scripts.
// 'unsafe-eval' solo en desarrollo (React lo usa para el overlay de errores).

export function construirCsp(nonce: string, opciones: { apiUrl: string; esDev: boolean }): string {
  const { apiUrl, esDev } = opciones;
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${esDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' ${apiUrl}${esDev ? " ws://localhost:3000" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(esDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

// La CSP BLOQUEA por defecto (SEC-04). Para volver a solo informar (el navegador avisa en consola y no bloquea), por ejemplo si
// una pantalla nueva necesita un origen que aun no esta en la politica: define CSP_ENFORCE=false en Vercel y vuelve a desplegar.
// Si agregas analitica, Turnstile/reCAPTCHA o una pasarela embebida, anade su dominio a script-src/connect-src/frame-src.
export function nombreCabeceraCsp(enforce: string | undefined): string {
  return enforce === "false" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy";
}
