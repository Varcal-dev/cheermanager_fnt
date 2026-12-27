import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MENSAJE_SIN_CONEXION,
  SIN_DIVISION,
  SOLICITUD_VACIA,
  abreviarDia,
  agruparHorarios,
  construirCuerpoSolicitud,
  edadEn,
  enlaceCorreo,
  enlaceInstagram,
  enlaceMapa,
  enlaceTelefono,
  enlaceWhatsApp,
  enviarSolicitud,
  esSlugValido,
  inicialesClub,
  interpretarRespuestaSolicitud,
  pedirFichaPublica,
  resolverIdentidad,
  resumirOferta,
  validarSolicitud,
  type DatosSolicitud,
  type FichaClub,
} from "@/app/lib/club-publico";

const FICHA: FichaClub = {
  nombre: "Ratels All Stars",
  slug: "ratels-all-stars",
  sedes: [
    { nombre: "Sede Norte", direccion: "Cra. 15 # 120-30", ciudad: "Bogotá" },
    { nombre: "Sede Sur", direccion: null, ciudad: "Bogotá" },
  ],
  grupos: [
    { nombre: "Junior Level 2", tipo: "Competitivo", nivel: "Nivel 2", division: "Junior", horarios: [
      { dia: "miercoles", inicio: "18:00", fin: "20:00" },
      { dia: "Lunes", inicio: "16:00", fin: "18:00" },
      { dia: "Lunes", inicio: "18:00", fin: "19:00" },
    ] },
    { nombre: "Mini Prep", tipo: "Formativo", nivel: "Nivel 1", division: "Mini", horarios: [] },
    { nombre: "Senior Coed", tipo: "Competitivo", nivel: "Nivel 2", division: "Senior", horarios: [
      { dia: "SÁBADO", inicio: "09:00", fin: "12:00" },
    ] },
  ],
};

const VALIDA: DatosSolicitud = {
  ...SOLICITUD_VACIA,
  nombres: "María Isabel",
  apellidos: "Gómez Ruiz",
  nacimiento: "2014-05-20",
  experiencia: "Entre 1 y 3 años",
  infoDeportiva: "Gimnasia nivel 3",
  contactoNombre: "Laura Ruiz",
  parentesco: "Madre",
  telefono: "300 123 4567",
  correo: "Laura.Ruiz@Ejemplo.com",
  interesGrupo: "Junior Level 2",
  mensaje: "Vivimos cerca a la sede norte.",
  consentimiento: true,
};

const HOY = new Date(2026, 11, 27); // 27 de diciembre de 2026

afterEach(() => vi.unstubAllGlobals());

describe("slug público", () => {
  it("acepta slugs del backend y rechaza rutas raras", () => {
    expect(esSlugValido("ratels-all-stars")).toBe(true);
    expect(esSlugValido("  Ratels-All-Stars ")).toBe(true);
    expect(esSlugValido("ab")).toBe(true);
    expect(esSlugValido("a")).toBe(false);
    expect(esSlugValido("club/con-espacio")).toBe(false);
    expect(esSlugValido("club?x=1")).toBe(false);
    expect(esSlugValido("x".repeat(61))).toBe(false);
  });
});

describe("pedirFichaPublica", () => {
  it("devuelve la ficha cuando el club está publicado", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(FICHA), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(pedirFichaPublica("Ratels-All-Stars")).resolves.toEqual({ estado: "ok", ficha: FICHA });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/public\/clubes\/ratels-all-stars$/);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ cache: "no-store" });
  });

  it("un 404 es 'no encontrado' (club inexistente, no publicado o inactivo)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 404 })));
    await expect(pedirFichaPublica("no-existe")).resolves.toEqual({ estado: "no-encontrado" });
  });

  it("un fallo del servidor o de red es 'error', no 'no encontrado'", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
    await expect(pedirFichaPublica("ratels-all-stars")).resolves.toEqual({ estado: "error" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("network")));
    await expect(pedirFichaPublica("ratels-all-stars")).resolves.toEqual({ estado: "error" });
  });

  it("rechaza una respuesta con forma inesperada", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ hola: "mundo" }), { status: 200 })));
    await expect(pedirFichaPublica("ratels-all-stars")).resolves.toEqual({ estado: "error" });
  });

  it("no llama a la API si el slug no es válido", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(pedirFichaPublica("../admin")).resolves.toEqual({ estado: "no-encontrado" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("identidad del club", () => {
  it("arma el monograma con las palabras con peso", () => {
    expect(inicialesClub("Ratels All Stars")).toBe("RA");
    expect(inicialesClub("Club Deportivo Otárola")).toBe("DO");
    expect(inicialesClub("Fuego")).toBe("F");
    expect(inicialesClub("  ")).toBe("C");
  });

  it("es estable para el mismo slug y varía entre clubes", () => {
    const a = resolverIdentidad({ slug: "ratels-all-stars", nombre: "Ratels All Stars" });
    const b = resolverIdentidad({ slug: "ratels-all-stars", nombre: "Ratels All Stars" });
    expect(a).toEqual(b);
    expect(a.portada).toMatch(/^\/unete\/portada-[12]\.jpg$/);
    const acentos = new Set(
      ["ratels-all-stars", "fuego-cheer", "jaguares", "stars-gym", "lobos", "titanes", "aurora", "delta"].map(
        (slug) => resolverIdentidad({ slug, nombre: slug }).acento.principal,
      ),
    );
    expect(acentos.size).toBeGreaterThan(1);
  });

  it("respeta el color y la portada del club cuando la API los envía", () => {
    const id = resolverIdentidad({
      slug: "ratels-all-stars",
      nombre: "Ratels All Stars",
      colorPrimario: "#FFB020",
      portadaUrl: "https://cdn.club/portada.jpg",
    });
    expect(id.acento).toMatchObject({ nombre: "club", principal: "#FFB020", contraste: "#0b0e13" });
    expect(id.portada).toBe("https://cdn.club/portada.jpg");
    const oscuro = resolverIdentidad({ slug: "x-y", nombre: "X Y", colorPrimario: "#2B4EFF" });
    expect(oscuro.acento.contraste).toBe("#ffffff");
  });
});

describe("horarios y oferta", () => {
  it("ordena los horarios por día de la semana y por hora, sin importar tildes ni mayúsculas", () => {
    const dias = agruparHorarios(FICHA.grupos[0].horarios);
    expect(dias.map((d) => d.etiqueta)).toEqual(["Lun", "Mié"]);
    expect(dias[0].bloques.map((h) => h.inicio)).toEqual(["16:00", "18:00"]);
    expect(abreviarDia("SÁBADO")).toBe("Sáb");
    expect(abreviarDia("festivo")).toBe("fes");
  });

  it("resume solo datos reales de la ficha", () => {
    expect(resumirOferta(FICHA)).toEqual({
      totalGrupos: 3,
      totalSedes: 2,
      sesionesSemanales: 4,
      divisiones: ["Junior", "Mini", "Senior"],
      niveles: ["Nivel 1", "Nivel 2"],
      tipos: ["Competitivo", "Formativo"],
      dias: ["lunes", "miercoles", "sabado"],
      ciudades: ["Bogotá"],
    });
  });

  it("no inventa nada cuando el club no ha publicado grupos ni sedes", () => {
    expect(resumirOferta({ grupos: [], sedes: [] })).toEqual({
      totalGrupos: 0,
      totalSedes: 0,
      sesionesSemanales: 0,
      divisiones: [],
      niveles: [],
      tipos: [],
      dias: [],
      ciudades: [],
    });
  });
});

describe("enlaces de contacto", () => {
  it("arma el mapa solo si hay dirección o ciudad", () => {
    expect(enlaceMapa({ nombre: "Sin datos", direccion: null, ciudad: null })).toBeNull();
    const url = enlaceMapa(FICHA.sedes[0])!;
    expect(url).toContain("https://www.google.com/maps/search/?api=1&query=");
    expect(decodeURIComponent(url)).toContain("Cra. 15 # 120-30, Bogotá, Colombia");
  });

  it("normaliza WhatsApp al indicativo de Colombia", () => {
    expect(enlaceWhatsApp("300 123 4567")).toBe("https://wa.me/573001234567");
    expect(enlaceWhatsApp("+57 300 123 4567")).toBe("https://wa.me/573001234567");
    expect(enlaceWhatsApp("123")).toBeNull();
    expect(enlaceWhatsApp(null)).toBeNull();
  });

  it("normaliza Instagram, correo y teléfono", () => {
    expect(enlaceInstagram("@ratels")).toBe("https://instagram.com/ratels");
    expect(enlaceInstagram("https://instagram.com/ratels")).toBe("https://instagram.com/ratels");
    expect(enlaceInstagram("  ")).toBeNull();
    expect(enlaceCorreo("hola@club.co")).toBe("mailto:hola@club.co");
    expect(enlaceCorreo("no-es-correo")).toBeNull();
    expect(enlaceTelefono("(300) 123-4567")).toBe("tel:3001234567");
  });
});

describe("validación de la solicitud", () => {
  it("acepta una solicitud completa", () => {
    expect(validarSolicitud(VALIDA, HOY)).toEqual({});
  });

  it("explica qué falta campo por campo", () => {
    const errores = validarSolicitud({ ...SOLICITUD_VACIA }, HOY);
    expect(errores.nombres).toMatch(/nombres/);
    expect(errores.apellidos).toMatch(/apellidos/);
    expect(errores.nacimiento).toMatch(/fecha de nacimiento/);
    expect(errores.contactoNombre).toMatch(/persona de contacto/);
    expect(errores.parentesco).toMatch(/parentesco/);
    expect(errores.telefono).toMatch(/teléfono/);
    expect(errores.correo).toMatch(/correo/);
    expect(errores.consentimiento).toMatch(/autorizar/);
    expect(errores.mensaje).toBeUndefined();
  });

  it("valida edad, correo y teléfono con las mismas reglas del backend", () => {
    expect(edadEn("2014-05-20", HOY)).toBe(12);
    expect(edadEn("2014-12-28", HOY)).toBe(11);
    expect(edadEn("2014-12-27", HOY)).toBe(12);
    expect(edadEn("2014-02-31", HOY)).toBeNull();
    expect(validarSolicitud({ ...VALIDA, nacimiento: "2025-01-01" }, HOY).nacimiento).toMatch(/entre 3 y 60/);
    expect(validarSolicitud({ ...VALIDA, correo: "laura@ejemplo" }, HOY).correo).toBeDefined();
    expect(validarSolicitud({ ...VALIDA, telefono: "12345" }, HOY).telefono).toBeDefined();
    expect(validarSolicitud({ ...VALIDA, telefono: "1234567890123456" }, HOY).telefono).toMatch(/15 dígitos/);
  });

  it("limita el largo de la experiencia y del mensaje tal como los guarda el backend", () => {
    expect(validarSolicitud({ ...VALIDA, infoDeportiva: "x".repeat(300) }, HOY).experiencia).toMatch(/300/);
    expect(validarSolicitud({ ...VALIDA, mensaje: "x".repeat(600) }, HOY).mensaje).toMatch(/500/);
  });
});

describe("cuerpo de la solicitud", () => {
  it("traduce el formulario al contrato de /interesados sin duplicar campos", () => {
    const cuerpo = construirCuerpoSolicitud(VALIDA);
    expect(cuerpo).toEqual({
      tipo: "CLASE_PRUEBA",
      contactoNombre: "Laura Ruiz",
      contactoCorreo: "laura.ruiz@ejemplo.com",
      contactoTelefono: "300 123 4567",
      deportistaNombre: "María Isabel Gómez Ruiz",
      deportistaNacimiento: "2014-05-20",
      experiencia: "Entre 1 y 3 años. Gimnasia nivel 3",
      mensaje: "División o equipo de interés: Junior Level 2\nParentesco con el deportista: Madre\n\nVivimos cerca a la sede norte.",
      consentimiento: true,
      website: "",
    });
    expect(cuerpo).not.toHaveProperty("versionConsentimiento");
    expect(cuerpo).not.toHaveProperty("clubId");
  });

  it("omite lo opcional que quedó vacío", () => {
    const cuerpo = construirCuerpoSolicitud({
      ...VALIDA,
      experiencia: "",
      infoDeportiva: "",
      interesGrupo: SIN_DIVISION,
      mensaje: "",
    });
    expect(cuerpo).not.toHaveProperty("experiencia");
    expect(cuerpo.mensaje).toBe("Parentesco con el deportista: Madre");
  });

  it("deja pasar el campo trampa para que el backend descarte en silencio", () => {
    const cuerpo = construirCuerpoSolicitud({ ...VALIDA, sitioWeb: "http://spam.example" });
    expect(cuerpo.website).toBe("http://spam.example");
  });
});

describe("respuesta y envío", () => {
  it("interpreta 201, 400, 429 y 5xx", () => {
    expect(interpretarRespuestaSolicitud(201, { ok: true })).toEqual({ ok: true });
    expect(interpretarRespuestaSolicitud(400, { message: "Escribe un correo valido" })).toEqual({
      ok: false,
      mensaje: "Escribe un correo valido",
    });
    expect(interpretarRespuestaSolicitud(429, { message: "Demasiados intentos. Intenta de nuevo en una hora." })).toEqual({
      ok: false,
      mensaje: "Demasiados intentos. Intenta de nuevo en una hora.",
    });
    expect(interpretarRespuestaSolicitud(503, null).ok).toBe(false);
    const limitada = interpretarRespuestaSolicitud(429, null);
    expect(!limitada.ok && limitada.mensaje).toMatch(/una hora/);
  });

  it("envía el POST al endpoint público del club del contexto", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const cuerpo = construirCuerpoSolicitud(VALIDA);
    await expect(enviarSolicitud("Ratels-All-Stars", cuerpo)).resolves.toEqual({ ok: true });
    const [url, opciones] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/public\/clubes\/ratels-all-stars\/interesados$/);
    expect(opciones).toMatchObject({ method: "POST", headers: { "Content-Type": "application/json" } });
    expect(JSON.parse(opciones.body)).toEqual(cuerpo);
  });

  it("si no hay red, avisa sin perder los datos", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(enviarSolicitud("ratels-all-stars", construirCuerpoSolicitud(VALIDA))).resolves.toEqual({
      ok: false,
      mensaje: MENSAJE_SIN_CONEXION,
    });
  });
});
