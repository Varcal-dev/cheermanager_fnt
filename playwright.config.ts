import { defineConfig, devices } from "@playwright/test";

// Pruebas de extremo a extremo (TST-01 / 7b): un navegador REAL contra la aplicación REAL compilada (next build +
// next start), con la API simulada a nivel de red (ver e2e/helpers/api.ts). No hace falta backend ni base de datos.
//
// La aplicación se compila con NEXT_PUBLIC_API_URL apuntando a su propio origen: así las llamadas a /api/... son del
// mismo origen y se interceptan sin CORS.
const PUERTO = 3100;
const ORIGEN = `http://localhost:${PUERTO}`;

// Solo para entornos donde Playwright no puede descargar su navegador: ruta de un Chromium ya instalado.
const ejecutable = process.env.PW_CHROMIUM_EXECUTABLE;
const argumentos: string[] = process.env.PW_CHROMIUM_ARGS ? JSON.parse(process.env.PW_CHROMIUM_ARGS) : [];

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: ORIGEN,
    locale: "es-CO",
    timezoneId: "America/Bogota",
    trace: "retain-on-failure",
    launchOptions: ejecutable ? { executablePath: ejecutable, args: argumentos } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npx next start -p ${PUERTO}`,
    url: ORIGEN,
    timeout: 420_000,
    reuseExistingServer: !process.env.CI,
    env: { NEXT_PUBLIC_API_URL: ORIGEN, NEXT_TELEMETRY_DISABLED: "1" },
  },
});
