# CheerManager — Frontend

Interfaz web de **CheerManager**, plataforma multi-club para gestionar clubes de porrismo (cheerleading). Construida con **Next.js (App Router)**, **React 19** y **TypeScript**. Cubre la operación del club (personas, organización, horarios, finanzas, evaluaciones, eventos, tienda, administración), la administración de la plataforma (clubes y suscripciones) y un **portal de solo lectura** para deportistas y acudientes.

Consume la API REST del proyecto hermano **CheerManager Backend** (Spring Boot).

## Contenido

- [Stack](#stack)
- [Estructura](#estructura)
- [Navegación y pantallas](#navegación-y-pantallas)
- [Flujos de negocio y su estado en el front](#flujos-de-negocio-y-su-estado-en-el-front)
- [Autenticación, permisos y sesión](#autenticación-permisos-y-sesión)
- [Suscripción y bloque legal](#suscripción-y-bloque-legal)
- [Configuración](#configuración)
- [Instalación y ejecución](#instalación-y-ejecución)
- [Integración continua](#integración-continua)
- [Convenciones](#convenciones)
- [Deuda técnica y pendientes](#deuda-técnica-y-pendientes)

## Stack

| Componente | Detalle |
|---|---|
| Framework | Next.js 15.5 (App Router), CSP con nonce por petición (`middleware.ts`) |
| Lenguaje | TypeScript 5 |
| UI | React 19, Tailwind CSS 3.4, shadcn/ui (Radix UI), lucide-react, `cmdk`, next-themes |
| Formularios | react-hook-form + zod 4 |
| HTTP | axios (instancia única en `lib/api.ts`, con cookies: `withCredentials`) |
| Notificaciones | react-toastify |
| Gráficos | recharts 3 |
| Pruebas | Vitest + Testing Library (unitarias y de componentes) y Playwright (E2E con la API simulada) |
| Fechas | date-fns |
| Despliegue previsto | Vercel (u otro hosting de Next.js) |

## Estructura

```
app/
├── (auth)/                  # login, recuperar-password, reset-password, cambiar-password, terminos
├── <modulo>/page.tsx        # una carpeta por pantalla (ver tabla de navegación)
├── mi/                      # portal de deportista / acudiente (solo lectura) y mi/autorizaciones
├── clubes/page.tsx          # plataforma: alta, suspensión y suscripción de clubes (superadmin)
├── components/
│   ├── Forms/               # modales y formularios por acción (crear, editar, anular, asignar...)
│   ├── matricula/           # asistente de matrícula (4 pasos) + useMatriculaState
│   ├── deportistas/         # detalle, paneles (evaluaciones, objetivos, acudientes y consentimientos),
│   │                        #   historial, copia de datos y anonimización
│   ├── evaluacion-rutina/   # captura, deducciones, drivers, historial y guías de la rúbrica
│   ├── eventos/             # formulario, grupos, premios, resultados y cobro por lote
│   ├── inicio/              # pestañas de dashboards (carga diferida con useResumenPerezoso)
│   ├── inventario/ · pagos/ · portal/ · usuarios/ · entrenadores/ · asistencias/ · categorias-nivel/ · Horarios/
│   ├── nav-config.ts        # ÚNICA fuente de verdad de la navegación (sidebar + breadcrumbs)
│   ├── side-bar.tsx · top-bar.tsx · Breadcrumbs.tsx · CommandPalette.tsx (Cmd+K)
│   └── OnboardingCard.tsx · AvisoSuscripcion.tsx
├── lib/                     # acceso a datos y tipos por dominio: dashboard, facturas-pagos, matricula,
│                            #   portal, evaluacion-rutina, rubrica-guia, suscripcion, autorizaciones,
│                            #   autorizacion-imprimible, copia-datos, evaluaciones
├── layout.tsx · page.tsx    # raíz e inicio (KPIs + pestañas de dashboards)
components/                  # shadcn/ui (ui/) y ProtectedRoute.tsx (única copia)
context/UserContext.tsx      # usuario, permisos, esPlataforma y legalPendiente
hooks/ · lib/                # use-mobile · api.ts (axios), auditoria.ts, deportistas-historiales.ts, utils.ts
public/habilidades/          # imágenes de guía de habilidades N1–N4 (elevaciones y gimnasia)
```

## Navegación y pantallas

El sidebar, los breadcrumbs y la paleta Cmd+K salen de `app/components/nav-config.ts`. Cada pantalla exige un permiso (por ítem o por sección); algunas, además, dependen de una **función del plan** del club (`funcion`, ver `/api/suscripcion/funciones`) y se ocultan si el plan no la incluye. Plataforma exige `gestionar_clubes`; el portal, `acceder_portal`.

| Sección | Pantallas |
|---|---|
| **Inicio** | `/` — KPIs, lista de arranque del club y pestañas de dashboards según permisos |
| **Mi portal** | `/mi` (inicio, facturas, horarios, carnet, evaluaciones, objetivos, rutinas, solicitud de temporada) · `/mi/autorizaciones` |
| **Personas** | Deportistas · Entrenadores · Vínculos del personal · Pago de horas · Certificaciones y horas · Carnet · Comunicados |
| **Ingreso** | Interesados · Inscripciones y solicitudes (asistente de matrícula) |
| **Entrenamiento** | Asistencias · Asistencia con carnet (QR) · Asistencia del personal · Horarios · Grupos y equipos · Evaluaciones · Habilidades · Objetivos · Rutinas (rúbrica FEDECOLCHEER/IASF) |
| **Competencias** | Eventos (grupos, premios, resultados, cobro) · Rosters · Viajes · Ranking e historial |
| **Salud y cumplimiento** | Lesiones y retorno · Vencimientos · Historial médico · Consentimientos · Consultas y reclamos (Ley 1581) |
| **Finanzas** | Facturas · Pagos · Caja · Tesorería · Gastos · Terceros · Categorías de gasto · Centros de costo · Costos y margen · Presupuesto · Contabilidad · Conciliación · Reportes · Ventas · Inventario · Margen de tienda · Uniformes |
| **Configuración** | Análisis histórico · Temporadas · Niveles y categorías · Sedes y espacios · Criterios de evaluación · Rúbrica · Tipos de plan de pago · Planes de inscripción · Planes de mensualidad · Descuentos · Convenios · Usuarios · Roles y permisos · Auditoría · Facturación electrónica · Plan y mis datos · Importar y exportar |
| **Plataforma** | Clubes · Paquetes de cupo · Rúbrica global · Equipo de plataforma (solo superadmin) |
| Cuenta | Perfil · Cambiar contraseña · Recuperar / restablecer contraseña · Términos |

Los ítems con `status: "soon"` se muestran deshabilitados con una insignia en lugar de generar un 404. Varias pantallas validan además su propio permiso (por ejemplo `importar_deportistas` / `exportar_listados`, `ver_caja`, `conciliar_pagos`, `liquidar_horas_personal`).

## Flujos de negocio y su estado en el front

Leyenda: ✅ vista completa · 🟡 parcial · ❌ falta la vista (el back ya existe salvo que se indique).

| Flujo | Estado | Dónde / qué falta |
|---|---|---|
| Login, recuperar/restablecer clave, cambio obligatorio de clave | ✅ | `(auth)/*`; `ProtectedRoute` redirige a `/cambiar-password` si `requiereCambioPassword` |
| Clave temporal (admin) | ✅ | `ClaveTemporalDialog` en usuarios |
| Alta/suspensión de clubes y suscripciones | ✅ | `/clubes` |
| Aceptación de términos del club | ✅ | Redirección del Administrador cuando `legalPendiente`; `/terminos` |
| Onboarding del club | ✅ | `OnboardingCard` en `/` |
| Usuarios, roles y permisos | ✅ | `/usuarios`, `/roles` (crear/editar permisos solo con `gestionar_catalogos`) |
| Deportistas, entrenadores, acudientes, foto, historial de estado | ✅ | `/deportistas`, `/entrenadores`, `AcudientesConsentimientosPanel` |
| Retirar y reactivar deportista | ✅ | Botones **Retirar** (`eliminar_deportista`) y **Reactivar** (`modificar_deportista`, solo Retirados); tras reactivar hay que matricularlo de nuevo |
| Consentimientos (Ley 1581), copia de datos y anonimización | ✅ | `/consentimientos`, `CopiaDatosButtons`, `AnonimizarTitularButton`, `ImprimirAutorizacionesButton` |
| Importación de deportistas y exportes CSV | ✅ | `/importar-exportar` |
| Temporadas | ✅ | `/temporadas` |
| Grupos, candidatos, entrenadores asignados, horarios | ✅ | `/grupos`, `/horarios`, `/entrenadores` |
| Matrícula (deportista → plan → grupo → confirmación) | ✅ | `MatriculaWizard` desde `/inscripciones` o el botón «Matricular» de `/deportistas` |
| Solicitudes de inscripción (aprobar / rechazar) | ✅ | `/solicitudes-inscripcion` (permiso `gestionar_inscripciones`) |
| Renovación por el deportista/acudiente | ✅ | `/mi` (solicitar y cancelar) |
| Facturación mensual y cartera en mora | ✅ | `/facturas` (filtro y días de mora); botón de generar cobros en `/pagos` |
| Facturas manuales y anulación con motivo | ✅ | `NuevaFacturaModal`, `AnularDialog` |
| Pagos (registrar, estado, anular) | ✅ | `/pagos` |
| Caja y conciliación | ✅ | `/caja`, `/conciliacion` |
| Recordatorios de mora | ✅ | `RecordatoriosMoraCard` en `/pagos` (`gestionar_recordatorios_mora`) |
| Planes, descuentos, convenios | ✅ | `/planes-*`, `/tipos-planes-pago`, `/descuentos`, `/convenios` |
| Asistencia | ✅ | `/asistencias`, `/horarios` |
| Evaluaciones y objetivos | ✅ | `/evaluaciones`, `/objetivos`, paneles del deportista |
| Criterios de evaluación (CRUD) | ✅ | `/criterios-evaluacion` |
| Rutinas con rúbrica | ✅ | `/evaluacion-rutina` (captura, vista previa, historial) y `/rubrica` (consulta; edición solo plataforma con `configurar_rubrica`) |
| Eventos, grupos, premios, resultados | ✅ | `/eventos` con paneles |
| Cobro de un evento por lote | ✅ | Pestaña **Cobro** (`CobroEventoPanel`); requiere `crear_factura` |
| Inventario y ventas | 🟡 | `/inventario`, `/ventas` (con anulación por motivo). Sin alerta de stock bajo (el endpoint existe) |
| Portal deportista/acudiente | ✅ | `/mi` con avisos del club (`AvisosPortal`) y autorizaciones |
| Dashboards | ✅ | Pestañas en `/` con carga diferida y por permisos |
| Auditoría | 🟡 | `/auditoria`; los `logs-acceso` no tienen pantalla |
| Cupo del grupo | ✅ | Al crear un grupo se pide la cantidad máxima de deportistas (editable después); al superarla se avisa y solo quien tiene `superar_cupo_grupo` puede «Añadir de todos modos» (también en la matrícula) |
| Tesorería, gastos y cuentas por pagar | ✅ | `/tesoreria`, `/gastos` (aprobación, pagos, recurrentes), `/terceros`, `/categorias-gasto`, soportes |
| Conciliación de movimientos y contabilidad | ✅ | `/conciliacion`, `/contabilidad` (periodos contables, rol contador, paquete contable) |
| Centros de costo, costos y margen, presupuesto | ✅ | `/centros-costo`, `/costos-margen`, `/presupuesto`, `/margen-tienda` (costo de compra del inventario) |
| Personal: vínculos y pago de horas | ✅ | `/vinculos-personal`, `/pago-horas`, `/asistencia-personal`, `/gestion-entrenadores` |
| Ingreso: interesados y pre-inscripción | ✅ | `/interesados`, `/pre-inscribir`, página pública de cada club `/unete/[slug]` (directorio `/unete`; el formulario queda en su sección «Solicitud de ingreso»). `public/unete.html` se conserva para enlaces ya compartidos. Ver `docs/pagina-publica-club.md` |
| Competencias: rosters, viajes y ranking | ✅ | `/rosters`, `/viajes`, `/ranking` |
| Comunicados, lesiones y vencimientos | ✅ | `/comunicados`, `/lesiones`, `/vencimientos` |
| Facturación electrónica, uniformes y reportes | ✅ | `/facturacion-electronica`, `/uniformes`, `/reportes` |

## Autenticación, permisos y sesión

- **La sesión vive en una cookie HttpOnly** (`cm_sesion`) que pone el back en el login, la renovación y la entrada a soporte. El JavaScript de la página **no puede leer el token**, así que un XSS ya no se lo lleva. El front y la API deben compartir dominio padre (por ejemplo `app.tudominio.com` y `api.tudominio.com`); las cookies son `Secure` y `SameSite=Strict`.
- En `localStorage` solo queda `cheer_manager_sesion`: `{ exp, soporte?, club?, por? }` (cuándo vence la sesión y, en soporte, a qué club se entró). Son datos de interfaz, no secretos. El token viejo (`cheer_manager_token`) se borra al cargar. La validez real la decide siempre el back con la cookie.
- `lib/api.ts` envía las cookies (`withCredentials` en axios, `credentials: "include"` en `fetchWithAuth`) y **no** manda `Authorization`. **Renueva la sesión en silencio**: cuando quedan menos de 30 minutos pide una nueva con `POST /api/refresh-token`; si falla, sigue con la actual. Ante un `401` fuera de los endpoints de autenticación, limpia la sesión local y redirige a `/login`. `getErrorMessage()` lee errores (JSON `{ message }` o texto plano).
- **Modo soporte** (superadmin dentro de un club): el back guarda la sesión de plataforma en otra cookie; `SoporteBanner` llama a `POST /api/soporte/volver` para restaurarla. La sesión de soporte no se renueva (dura 1 h).
- `context/UserContext.tsx` carga `/api/usuario/me` y `/api/usuario/permisos` y expone `esPlataforma` (permiso `gestionar_clubes`) y `legalPendiente`.
- `ProtectedRoute` exige un permiso por pantalla: sin sesión → `/login`; clave por cambiar → `/cambiar-password`; sin permiso → `/error-permisos`, o `/mi` si el usuario tiene `acceder_portal`.
- `WithPermission` oculta botones y acciones según permisos; el backend siempre vuelve a validar. Ejemplo: «Añadir de todos modos» a un grupo lleno solo aparece con `superar_cupo_grupo` (rol Administrador).
- Roles plantilla por club: Administrador, Director Deportivo, Coordinador Administrativo, Entrenador, Asistente, Tesorero, Encargado de Inventario, Deportista y Acudiente (estos dos ven solo `/mi`).

## Suscripción y bloque legal

- Si la suscripción del club está vencida, el backend responde `402` a las escrituras (las consultas siguen funcionando); `AvisoSuscripcion` informa el estado.
- Si el club no ha aceptado los términos vigentes, las escrituras responden `428` y el Administrador es llevado a aceptarlos.
- En ambos casos se muestra el mensaje que envía el servidor.

## Configuración

| Variable | Por defecto | Descripción |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8081` | URL base de la API (el valor por defecto vive en `lib/api.ts`) |
| `CSP_ENFORCE` | activo | `false` deja la CSP en modo «solo informar» (salida de emergencia) |

```bash
# .env.local
NEXT_PUBLIC_API_URL=http://localhost:8081
```

En producción apunta a la URL HTTPS de la API, en el **mismo dominio padre** que el front (la cookie de sesión es `SameSite=Strict`), y asegúrate de que el dominio del front esté en `CORS_ALLOWED_ORIGINS` del backend. En desarrollo local con http, el back necesita `SESION_COOKIE_SECURE=false`. No redefinas `NEXT_PUBLIC_*` en `next.config.ts`: una variable ausente se convertiría en el texto «undefined».

## Instalación y ejecución

Requisitos: Node.js 18+ (recomendado 20 LTS), npm y el backend en marcha.

```bash
git clone https://github.com/Varcal-dev/cheermanager_fnt.git
cd cheermanager_fnt
npm install        # el proyecto usa legacy-peer-deps (.npmrc) por React 19
npm run dev        # http://localhost:3000
```

```bash
npm run dev      # desarrollo
npm run build    # build de producción
npm run start    # servir el build
npm run lint     # eslint
npm test         # pruebas unitarias y de componentes (Vitest)
npm run e2e      # pruebas de extremo a extremo (Playwright; compila y levanta la app)
```

Para probar de punta a punta: entra con el superadmin del backend, crea un club desde `/clubes` y entra luego con el administrador de ese club (cambiará la clave y aceptará los términos).

## Integración continua

GitHub Actions (`.github/workflows/ci.yml`), tres trabajos:

1. **Tipos y build:** Node 20, `npm ci`, auditoría de dependencias (`npm audit`: bloquea solo las críticas de producción; el resto se lista), `npx tsc --noEmit` y `npm run build`.
2. **Lint y pruebas:** `eslint` (con tope de advertencias) y `vitest` (unitarias y de componentes).
3. **E2E:** Playwright con Chromium contra la app compilada y la API simulada (`e2e/helpers/api.ts`, un contrato escrito a mano: si el back cambia la forma de una respuesta, estas pruebas no se enteran). Cubren login y rutas protegidas, facturas y pagos, tesorería, gastos, contabilidad, costos y margen, presupuesto, inventario y pago de horas.

En un entorno sin descarga de navegadores, define `PW_CHROMIUM_EXECUTABLE` (y `PW_CHROMIUM_ARGS`, por ejemplo `["--no-sandbox"]`) para usar un Chromium ya instalado.

Dependabot (`.github/dependabot.yml`) abre cada semana un PR agrupado con las actualizaciones de npm y de GitHub Actions; las versiones mayores llegan aparte.

**Gestor y versiones:** el proyecto usa **npm** y un solo lockfile (`package-lock.json`); no agregues `pnpm-lock.yaml` ni `yarn.lock`, porque cambiaría el gestor con el que se instala en el despliegue. Las dependencias llevan versión fija o rango `^` (nada de `latest`).

**Pendiente conocido:** `next` 15 arrastra un `postcss` con avisos de compilación (se resuelve al subir a Next 16) y la cadena de `vitest` (`tinypool`) tiene avisos solo de desarrollo (se resuelven con vitest 5).

## Convenciones

- **Una sola fuente de navegación**: páginas nuevas, movidas o retiradas se declaran solo en `app/components/nav-config.ts`.
- **Modales de formulario** en `app/components/Forms/`, uno por acción y módulo.
- **Acceso a datos** en `app/lib/*.ts`; evita llamadas axios sueltas dentro de los componentes grandes.
- **Estados de cuenta** de facturas: el back los calcula (`PENDIENTE`, `ABONO_PARCIAL`, `PAGADA`, `EN_MORA`, `ANULADA`) y `facturas-pagos.ts` los traduce a etiquetas.
- **Lógica de negocio en el backend**: el front muestra, valida lo básico y delega las reglas.
- **UI base** con shadcn/ui y Tailwind; identidad de marca Ratels (dorado, tipografías Space Grotesk / Inter / JetBrains Mono).

## Deuda técnica y pendientes

1. **Páginas muy grandes** (`deportistas`, `page.tsx`, `entrenadores`, `evaluaciones`, `evaluacion-rutina`, `usuarios`): dividir en componentes y extraer un hook genérico de CRUD.
2. Endpoints sin consumo en el front: `logs-acceso/*` (sin pantalla) y alerta de stock bajo en inventario.
3. **Cobertura de pruebas desigual:** hay Vitest y Playwright, pero muchas pantallas (deportistas, matrícula, grupos, portal) no tienen pruebas propias; los E2E usan una API simulada.
4. Hay un `Dockerfile` en `app/uploads/` que parece fuera de lugar: revisar si debe estar ahí.
5. Quitar `'unsafe-inline'` de `style-src` (hoy lo necesitan Tailwind, recharts y react-toastify).
6. Subir a Next 16 (alertas de `postcss`) y a vitest 5.

## Seguridad de cabeceras (CSP)

`middleware.ts` genera un **nonce nuevo por petición** y envía una **Content-Security-Policy que bloquea**: `script-src 'self' 'nonce-…' 'strict-dynamic'`, de modo que un `<script>` inyectado no se ejecuta. Solo se carga lo del mismo origen y la API (`NEXT_PUBLIC_API_URL`). `Permissions-Policy` permite la cámara solo a esta app (lector de QR de asistencia) y cierra micrófono, geolocalización y pagos. Como el layout lee el nonce, las páginas se renderizan por petición.

- **Si una pantalla se rompe por la CSP** (consola: «Content Security Policy»): define `CSP_ENFORCE=false` en Vercel y redespliega; vuelve a modo «solo informar». Luego añade el origen que falte a la política (`lib/csp.ts`) y quita la variable.
- Si agregas analítica, CAPTCHA o una pasarela embebida, añade su dominio a `script-src`/`connect-src`/`frame-src`.
- `NEXT_PUBLIC_API_URL` debe ser `https://` en producción (la política incluye `upgrade-insecure-requests`), y `public/unete.html` debe usar ese mismo origen en `API_BASE`.
- Limitación conocida: `style-src` mantiene `'unsafe-inline'` (Tailwind, recharts, react-toastify); el riesgo es mucho menor que el de scripts.

