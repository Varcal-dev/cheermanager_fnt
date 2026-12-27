# Página pública de cada club (`/unete/[slug]`)

Documento de auditoría, diseño y entrega de la página pública institucional de cada club de CheerManager.
Se implementó **solo en el frontend** y se apoya en los endpoints públicos que ya existen en el backend
(`ClubPublicoController`, `InteresadoController`). No se crearon entidades, tablas, endpoints ni campos duplicados.

---

## 1. Auditoría (fase 1)

### 1.1 Lo que ya existía en el frontend (`cheermanager_fnt`)

| Pieza | Estado | Observación |
| --- | --- | --- |
| `app/unete/page.tsx` | Directorio + "ficha" embebida | Todo en un componente cliente: `/unete` lista clubes y `/unete?club=<slug>` pinta la ficha. El botón "Quiero unirme" abría `public/unete.html?club=<slug>`. |
| `public/unete.html` | Formulario estático | HTML suelto con `API_BASE = "https://api.TU-DOMINIO.com"` (marcador de posición) y `VERSION_CONSENTIMIENTO = "2026-11"` escrito a mano. No tiene la identidad ni la oferta del club. |
| `app/components/interesados/InteresadosPantalla.tsx` | Administración | Muestra las pre-inscripciones (`/api/interesados`), permite cambiar estado/grupo/fecha de prueba y decide la visibilidad en Únete. El texto de ayuda compartía el enlace `/unete.html?club=<slug>`. |
| `app/components/AppShell.tsx` | Rutas públicas | `/unete` y `/unete/*` ya se renderizan sin menús ni guardas; el `<main>` tenía relleno fijo (`p-4 sm:p-6 md:p-8`). |
| `middleware.ts` + `lib/csp.ts` | Seguridad | CSP con nonce por petición; `connect-src`/`script-src` ya contemplan `NEXT_PUBLIC_API_URL`. `next.config.ts` añade `X-Frame-Options: DENY`, HSTS, nosniff, etc. |
| `app/lib/formato.ts` | Fechas | `hoyBogota()` es la fuente para "hoy" en Colombia (regla de lint contra `toISOString().slice`). |
| Diseño | Tokens | Marca vino del panel, fuentes `Inter` (texto), `Space Grotesk` (display) y `JetBrains Mono` (figuras). |
| Pruebas | Vitest + Playwright | `npm test` (Testing Library/jsdom) y `npm run lint -- --max-warnings 144` en CI junto con `tsc` y `next build`. |

### 1.2 Lo que ya existía en el backend (`cheermanager_back`)

**Lectura pública (`ClubPublicoController` → `/api/public/clubes`)**

- `GET /api/public/clubes` → `ResumenClub[]` = `{ nombre, slug, totalGrupos, niveles[], ciudades[] }`.
- `GET /api/public/clubes/{slug}` → `FichaClub` = `{ nombre, slug, sedes[{ nombre, direccion, ciudad }], grupos[{ nombre, tipo, nivel, division, horarios[{ dia, inicio, fin }] }] }`; `404 { message: "Club no encontrado" }`.
- Visibilidad (`ClubPublicoService.visible`): `activo = true`, no es el club Plataforma, `visible_en_unete = true` (opt-in, V50) y suscripción distinta de `CANCELADA`. El club lo activa desde la pantalla de pre-inscripciones.
- La consulta se hace con `TenantContext.runAs(clubId)`: cada página solo lee el club de su slug.

**Solicitudes públicas (`InteresadoController` → `POST /api/public/clubes/{slug}/interesados`)**

- Público, `201 { ok: true }`. Responde igual si guardó o si descartó un duplicado/bot (no revela quién ya se registró).
- Validaciones en `InteresadoService.registrarPublico`: tipo `CLASE_PRUEBA | INSCRIPCION | LISTA_ESPERA`, `contactoNombre` (≥ 2), `contactoCorreo` (regex), `contactoTelefono` (≥ 7 dígitos), `deportistaNombre` (≥ 2), `deportistaNacimiento` (edad 3–60), `consentimiento = true`, `versionConsentimiento` (si viene, debe ser la vigente: `LegalService.VERSIONES_VIGENTES.POLITICA = "2026-11"`), campos trampa (`website`, `sitio`, `hp`, `honeypot`, `company_url`).
- Anti-abuso: máximo 5 envíos por IP cada hora (`429`); correo + nombre de deportista repetido no se guarda dos veces mientras no esté `INSCRITO`/`DESCARTADO`.
- Tabla `interesados` (V36 + V78): guarda contacto, deportista, `experiencia` (300), `mensaje` (500), consentimiento (versión, fecha, IP), `grupo_id`, `fecha_prueba`, `notas`, `deportista_id`.
- El módulo `solicitudes_inscripcion` (V6) es otro flujo: lo usa el club para inscribir a una temporada, no la solicitud pública.

**Legal**

- `LegalService.VERSIONES_VIGENTES` está en código (`2026-11`); no hay endpoint público que la exponga. `public/legal/Politicas-Tratamiento-Y-Proteccion-Datos.pdf` es el documento de tratamiento de datos del sitio.

### 1.3 Brechas encontradas (lo que faltaba para cumplir el brief)

1. **Identidad del club**: la tabla `clubes` no tiene logotipo, colores, portada, lema, descripción ni información institucional. Tampoco hay endpoint de administración para editarlos.
2. **Contacto**: no hay teléfono, WhatsApp, correo de contacto, redes ni sitio web del club; las sedes no tienen coordenadas (solo nombre, dirección y ciudad).
3. **Estados no distinguibles**: club inexistente, página no publicada, club suspendido/inactivo y suscripción cancelada responden todos `404`, a propósito. La página no puede (ni debe) decir cuál es cuál.
4. **Duplicado invisible**: el backend responde `201` aunque descarte un duplicado; el frontend no puede señalar "ya enviaste una solicitud" sin revelar información.
5. **Campos del formulario sin columna**: el brief pide género, parentesco, división/equipo de interés e "información deportiva adicional". El modelo solo tiene `contactoNombre/Correo/Telefono`, `deportistaNombre/Nacimiento`, `experiencia`, `mensaje` y `tipo`.
6. **División/equipo del club**: el club asigna `grupo_id` al revisar; el formulario público no lo envía.
7. **Versión legal**: no hay endpoint público que entregue la versión vigente del consentimiento.
8. **Identificador público**: ya existía y es el `slug` del club (se respeta). La URL previa era `/unete?club=<slug>`.

---

## 2. Diseño (fase 2)

### 2.1 Rutas

- `/unete` — directorio (se mantiene). Cada tarjeta enlaza a `/unete/<slug>`. Los enlaces antiguos `/unete?club=<slug>` redirigen en cliente a `/unete/<slug>`.
- `/unete/[slug]` — página pública del club (nueva). Es un Server Component: `generateMetadata` arma título/descripción/Open Graph con los datos del club, `loading.tsx` muestra la portada en esqueleto y la ficha se pide una sola vez por petición (`cache()` de React). Si el slug recibido no es el oficial (mayúsculas), redirige a `/unete/<slug>`.
- `/unete.html` — se conserva el archivo estático para enlaces ya compartidos; la aplicación ya no enlaza a él.

### 2.2 Contrato consumido (sin endpoints nuevos)

| Uso | Endpoint existente | Notas |
| --- | --- | --- |
| Ficha de la página | `GET /api/public/clubes/{slug}` | Llamada en el servidor (`cache: "no-store"`, timeout 8 s). `404` → "no disponible"; error/red → "no pudimos cargar" con reintento. |
| Directorio | `GET /api/public/clubes` | Se mantiene la llamada en el cliente que ya existía. |
| Formulario | `POST /api/public/clubes/{slug}/interesados` | El cuerpo lo arma `construirCuerpoSolicitud`; el slug sale del contexto de la página (nunca de un campo editable). |

**Mapeo del formulario al modelo existente**

| Campo del formulario | Destino en el backend |
| --- | --- |
| ¿Qué te interesa? | `tipo` (`CLASE_PRUEBA` / `INSCRIPCION` / `LISTA_ESPERA`) |
| Nombres + Apellidos | `deportistaNombre` (hasta 120) |
| Fecha de nacimiento | `deportistaNacimiento` (regla 3–60 años) |
| Experiencia previa + información deportiva adicional | `experiencia` (máx. 300; se combinan como "Entre 1 y 3 años. <texto>") |
| Nombre completo, Teléfono/WhatsApp, Correo | `contactoNombre`, `contactoTelefono`, `contactoCorreo` |
| División o equipo de interés y Parentesco | Se envían etiquetados al inicio de `mensaje` (`División o equipo de interés: …`, `Parentesco con el deportista: …`). El panel de pre-inscripciones ya muestra `mensaje` con saltos de línea. Es la vía puente mientras no existan columnas propias (ver §5). |
| Mensaje adicional | `mensaje` (máx. 500 en total, incluido el encabezado anterior) |
| Autorización | `consentimiento: true` |
| *(invisible)* campo trampa | `website` |
| No se envía `versionConsentimiento` | El backend sella la versión vigente (`setVersionConsentimiento(vigente)`). Omitirlo evita que un cambio de versión legal rompa el formulario; el texto aceptado es el enlazado en la página. |

### 2.3 Estructura y componentes

```
app/unete/[slug]/page.tsx            Server component: metadata, ficha, estados, JSON-LD
app/unete/[slug]/loading.tsx         Portada en esqueleto
app/unete/page.tsx                   Directorio (enlaces nuevos + redirección de ?club=)
app/lib/club-publico.ts              Contrato, lectura, identidad provisional, validación, envío
app/components/unete/
  ClubPublico.tsx                    Composición + JSON-LD (SportsClub)
  BarraClub.tsx                      Barra fija (translúcida → sólida)
  PortadaClub.tsx                    Hero: nombre, lema, CTAs, "marcador" con cifras reales
  SobreClub.tsx                      El club: descripción (si existe) + programas, divisiones, niveles
  OfertaDeportiva.tsx                Grupos con nivel/división/horarios + "Me interesa este grupo"
  BotonInteresGrupo.tsx              Preselecciona el grupo y lleva al formulario
  SolicitudProvider.tsx              Contexto cliente oferta → formulario
  PorQueElegirnos.tsx                Solo hechos respaldados (proceso, sin pagos, tipos, sedes)
  ContactoClub.tsx                   Sedes + "Ver en el mapa" + canales (si existen)
  SolicitudIngreso.tsx               Formulario con validación, envío y confirmación
  PieClub.tsx                        Pie con identidad, enlaces, privacidad, "Powered by CheerManager"
  CtaFlotante.tsx                    Botón fijo en móvil (aparece tras la portada, se oculta en la solicitud y al final)
  ClubNoDisponible.tsx               Estado 404 (no existe / no publicada / inactiva)
  ErrorCargaClub.tsx                 Estado de error de conexión con "Reintentar"
  MonogramaClub.tsx                  Logotipo o monograma tipográfico
  club-publico.css                   Estilos y movimiento (scope `.cl-pagina`)
public/unete/portada-1.jpg            Portadas por defecto de la plantilla (2000×1125)
public/unete/portada-2.jpg
```

**Identidad por club (provisional, sin backend nuevo).** `resolverIdentidad()` deriva del slug (hash djb2) un acento estable de una paleta atlética de 6 colores, una portada de la plantilla y un monograma con las iniciales del club. El contraste del texto sobre el acento se calcula con luminancia (WCAG). Si la API algún día envía `colorPrimario`, `portadaUrl` o `logoUrl`, esos valores mandan; `lema`, `descripcion`, `telefono`, `whatsapp`, `correo` e `instagram` también se consumen si llegan (ya probado con el contrato extendido). Los tipos están en `FichaClub` como opcionales.

**Estados contemplados**

| Escenario | Presentación |
| --- | --- |
| Cargando | `loading.tsx` con esqueleto de portada |
| Club publicado | Página completa |
| Club inexistente / no publicado / suspendido | `ClubNoDisponible` (404 explicado + enlace al directorio). El backend no distingue y la página tampoco inventa el motivo |
| Error de conexión / 5xx / timeout | `ErrorCargaClub` con "Reintentar" (`router.refresh()`) |
| Club sin grupos | Tarjeta vacía en Oferta deportiva con CTA al formulario; el selector de división se omite |
| Club sin sedes ni canales | Aviso en Contacto con CTA al formulario |
| Formulario con errores | Mensajes por campo (`aria-describedby`, `aria-invalid`), resumen `role="alert"`, foco en el primer campo inválido |
| Enviado | Confirmación con `role="status"`, foco en el título, opción "Enviar otra solicitud" |
| Error del backend (400/429/5xx) | Mensaje del servidor o mensaje por estado; se conserva lo escrito |
| Solicitud duplicada | Se confirma la recepción e indica que, si ya la había enviado, no hace falta repetir (así responde el backend) |

### 2.4 Experiencia y accesibilidad

- Mobile first: hero a toda altura, tarjetas apiladas, CTAs de ancho completo en móvil, barra fija "Solicitar ingreso" y formulario en una columna; en escritorio, rejillas de 2–4 columnas y formulario en dos columnas.
- Jerarquía `h1 → h2 → h3`, secciones con `aria-labelledby`, `nav` con etiquetas, foco visible en todos los controles, radios y checkbox nativos, contraste verificado por cálculo de luminancia, `prefers-reduced-motion` desactiva animaciones.
- Animación: entrada escalonada de la portada y aparición al hacer scroll con `animation-timeline: view()` (mejora progresiva; si el navegador no lo soporta, el contenido se ve normal).
- CSP: no se añadieron orígenes; el JSON-LD lleva el nonce de la petición.

---

## 3. Implementación (fase 3)

**Creados**

- `app/unete/[slug]/page.tsx`, `app/unete/[slug]/loading.tsx`
- `app/lib/club-publico.ts`, `app/lib/club-publico.test.ts`
- `app/components/unete/*` (15 componentes + `club-publico.css` + `SolicitudIngreso.test.tsx`)
- `public/unete/portada-1.jpg`, `public/unete/portada-2.jpg`
- `docs/pagina-publica-club.md` (este documento)

**Modificados**

- `app/unete/page.tsx`: el directorio enlaza a `/unete/<slug>`; se retiró la ficha embebida y se redirige `/unete?club=<slug>`.
- `app/components/AppShell.tsx`: las rutas públicas (`/unete`, `/unete/*`) van a sangre (sin relleno fijo); el directorio pone el suyo.
- `app/components/interesados/InteresadosPantalla.tsx`: el texto que indicaba el enlace del formulario ahora dice `/unete/<slug-del-club>`.
- `README.md`: mención de la página pública (sección de flujos).

**Cambios en base de datos**: ninguno. **Endpoints nuevos**: ninguno.

---

## 4. Pruebas (fase 4)

- `app/lib/club-publico.test.ts` (25 pruebas): slug, lectura de ficha (200/404/500/red/forma inválida), iniciales, identidad estable y respeto de color/portada del club, horarios por día, resumen de oferta, enlaces de mapa/WhatsApp/Instagram/correo/teléfono, validación espejo del backend (edad, correo, teléfono, límites de longitud), construcción del cuerpo (incluye el sobre con `website` y no envía `clubId` ni `versionConsentimiento`), interpretación de 201/400/429/5xx y envío real con `fetch` simulado.
- `app/components/unete/SolicitudIngreso.test.tsx` (5 pruebas): errores visibles y foco al primer campo, envío con el cuerpo exacto y confirmación, mensaje del backend con 400 conservando datos, 429, preselección desde "Me interesa este grupo" y "Enviar otra solicitud".
- `npm test`: 25 archivos, 210 pruebas en verde. `npx tsc --noEmit`: sin errores. `npm run lint -- --max-warnings 144`: 0 errores y 140 avisos (no se añadieron avisos). `npm run build`: correcto; `/unete/[slug]` queda como ruta dinámica.
- Verificación en navegador (Chromium, escritorio 1440×900 y móvil 375×812) contra un sustituto local del backend con el contrato de `ClubPublicoController`/`InteresadoService`:
  - club con grupos y sedes, club sin grupos ni sedes, club con campos extendidos (lema, color, WhatsApp, Instagram), club inexistente (404) y API caída seguida de "Reintentar".
  - envío completo: se recibió en el backend simulado `{ tipo: "CLASE_PRUEBA", contactoNombre, contactoCorreo, contactoTelefono, deportistaNombre, deportistaNacimiento, experiencia, mensaje, consentimiento: true, website: "" }` con el club tomado del slug, y se selló la versión de consentimiento vigente.
  - `/unete?club=ratels-all-stars` redirige a `/unete/ratels-all-stars`; el directorio enlaza a las páginas nuevas; la barra cambia a sólida con scroll; el CTA flotante aparece tras la portada y se oculta en la solicitud y al final; sin desbordamiento horizontal en 375 px; sin errores de consola.

> Para verlo en local hace falta la API: `NEXT_PUBLIC_API_URL=http://localhost:8081` y el backend Spring en marcha (o un sustituto con el mismo contrato). Sin API la página muestra el estado de error, que es el comportamiento esperado.

---

## 5. Pendientes técnicos y cambios propuestos en el backend (fase 5)

Ordenados por impacto. Nada de esto bloquea la página actual; está diseñada para ignorar los campos que no lleguen.

### 5.1 Identidad y contacto del club (alto impacto)

Permite cumplir "cada club aporta su propia identidad" sin depender de la paleta derivada.

1. Migración Flyway (siguiente número libre, p. ej. `V79__club_perfil_publico.sql`):
   ```sql
   ALTER TABLE clubes
     ADD COLUMN descripcion_publica   TEXT          NULL,
     ADD COLUMN lema_publico          VARCHAR(160)  NULL,
     ADD COLUMN logo_url              VARCHAR(500)  NULL,
     ADD COLUMN portada_url           VARCHAR(500)  NULL,
     ADD COLUMN color_primario        CHAR(7)       NULL,
     ADD COLUMN telefono_publico      VARCHAR(30)   NULL,
     ADD COLUMN whatsapp_publico      VARCHAR(30)   NULL,
     ADD COLUMN correo_publico        VARCHAR(150)  NULL,
     ADD COLUMN instagram_publico     VARCHAR(120)  NULL;
   ```
2. `Club.java` + `ClubPublicoService.FichaClub` con esos campos como opcionales (mismos nombres en camelCase: `lema`, `descripcion`, `logoUrl`, `portadaUrl`, `colorPrimario`, `telefono`, `whatsapp`, `correo`, `instagram`) y `ClubPublicoService.ficha()` mapeándolos. El frontend ya los pinta en cuanto lleguen.
3. Endpoints de administración (con el permiso de gestión del club que ya exista, p. ej. `gestionar_interesados`): `GET/PUT /api/interesados/perfil-publico` (o `PUT /api/clubes/perfil-publico` con `TenantContext`), validando formato de color `#RRGGBB`, URLs `https`, longitudes y `mailto`/teléfono.
4. Pantalla de edición en `/interesados` (o nueva `/perfil-publico`): lema, descripción, logo, portada, color, contacto y redes, con vista previa del enlace `/unete/<slug>`.
5. Subida de imágenes: reutilizar el almacenamiento de `uploads` que ya usa el proyecto (o Blob) y guardar solo la URL.

### 5.2 Campos propios de la solicitud (impacto medio)

- `ALTER TABLE interesados ADD COLUMN parentesco VARCHAR(30) NULL, ADD COLUMN grupo_interes_id INT NULL` (+ FK a `grupos_entrenamiento`, `ON DELETE SET NULL`) y, si el club lo requiere, `genero_id`.
- Aceptar `parentesco`, `grupoInteresId` y `versionConsentimiento` en `InteresadoService.registrarPublico` (validando que el grupo pertenezca al club) y mostrarlos en `Resumen`/`InteresadosPantalla`. Mientras tanto viajan dentro de `mensaje`.
- `POST` podría devolver `{ ok: true, estado: "RECIBIDA" | "DUPLICADA" }` si se quiere informar del duplicado sin revelar datos personales (opcional).

### 5.3 Estados diferenciados (impacto bajo, decisión de producto)

Hoy un solo `404` cubre inexistente / no publicada / inactiva / suscripción cancelada. Si el club necesita distinguir "tu página no está publicada" (para su propio enlace), se puede añadir un endpoint autenticado que consulte el estado de su propia página; hacia el público no se recomienda revelar el motivo.

### 5.4 Versión legal pública (impacto bajo)

`GET /api/public/legal/politica` → `{ version: "2026-11", url: "/legal/..." }` para que el formulario muestre la versión recibida en lugar de la que el backend sella. Hoy se omite `versionConsentimiento` en el envío.

### 5.5 Mapa (impacto bajo)

Con coordenadas por sede (`sedes.latitud`, `sedes.longitud`) se podría incrustar un mapa; hoy el enlace "Ver en el mapa" abre Google Maps con la dirección de la sede (no requiere CSP adicional).

### 5.6 Pruebas E2E

La suite Playwright simula `/api/**` en el navegador y la página del club obtiene la ficha en el servidor; para cubrirla con Playwright habría que interceptar en el servidor de Next o levantar un sustituto de la API. Por eso la cobertura de esta entrega quedó en Vitest (lógica + componente) y la verificación manual en navegador.

---

## 6. Archivos de la auditoría consultados (backend, solo lectura)

- `Controller/clubes/ClubPublicoController.java`, `Service/Clubes/ClubPublicoService.java`
- `Controller/clubes/InteresadoController.java`, `Service/Clubes/InteresadoService.java`, `Models/Clubes/Interesado.java`
- `Models/Clubes/Club.java`, `Service/Legal/LegalService.java`, `config/SecurityConfig.java`
- `resources/db/migration/V36__interesados.sql`, `V50__club_visible_en_unete.sql`, `V78__interesado_deportista.sql`
- `src/test/.../ClubPublicoServiceTest.java`, `ClubPublicoRutasPublicasTest.java`, `InteresadoServiceTest.java`
