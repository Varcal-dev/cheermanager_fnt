"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowRight, CircleCheck } from "lucide-react";
import {
  EXPERIENCIAS,
  LIMITES,
  PARENTESCOS,
  SIN_DIVISION,
  SOLICITUD_VACIA,
  TIPOS_SOLICITUD,
  URL_POLITICA_DATOS,
  construirCuerpoSolicitud,
  enviarSolicitud,
  tieneErrores,
  validarSolicitud,
  type CampoSolicitud,
  type DatosSolicitud,
  type ErroresSolicitud,
} from "@/app/lib/club-publico";
import { hoyBogota } from "@/app/lib/formato";
import { useSolicitud } from "./SolicitudProvider";

// Formulario público de solicitud de ingreso. Envía al endpoint existente de pre-inscripción
// (POST /api/public/clubes/{slug}/interesados): no crea entidades ni servicios nuevos.

const ID_CAMPO: Record<CampoSolicitud, string> = {
  nombres: "sol-nombres",
  apellidos: "sol-apellidos",
  nacimiento: "sol-nacimiento",
  experiencia: "sol-experiencia",
  contactoNombre: "sol-contacto",
  parentesco: "sol-parentesco",
  telefono: "sol-telefono",
  correo: "sol-correo",
  mensaje: "sol-mensaje",
  consentimiento: "sol-consentimiento",
};

const ID_ERROR = (campo: CampoSolicitud) => `${ID_CAMPO[campo]}-error`;

function ErrorCampo({ campo, errores }: { campo: CampoSolicitud; errores: ErroresSolicitud }) {
  const mensaje = errores[campo];
  if (!mensaje) return null;
  return (
    <p id={ID_ERROR(campo)} className="cl-error-campo">
      {mensaje}
    </p>
  );
}

export function SolicitudIngreso({
  slug,
  nombreClub,
  grupos,
}: {
  slug: string;
  nombreClub: string;
  grupos: string[];
}) {
  const { grupoInteres } = useSolicitud();
  const [datos, setDatos] = useState<DatosSolicitud>(SOLICITUD_VACIA);
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviada, setEnviada] = useState(false);
  const enVuelo = useRef(false);
  const tituloExito = useRef<HTMLHeadingElement>(null);
  const alertaError = useRef<HTMLDivElement>(null);

  const hoy = useMemo(() => hoyBogota(), []);
  const referencia = useMemo(() => {
    const [anio, mes, dia] = hoy.split("-").map(Number);
    return new Date(anio, mes - 1, dia);
  }, [hoy]);
  const minimo = useMemo(() => {
    const p = (n: number) => String(n).padStart(2, "0");
    const fecha = new Date(referencia.getFullYear() - 60, referencia.getMonth(), referencia.getDate());
    return `${fecha.getFullYear()}-${p(fecha.getMonth() + 1)}-${p(fecha.getDate())}`;
  }, [referencia]);

  useEffect(() => {
    if (!grupoInteres) return;
    setDatos((d) => (d.interesGrupo === grupoInteres ? d : { ...d, interesGrupo: grupoInteres }));
  }, [grupoInteres]);

  useEffect(() => {
    if (enviada) tituloExito.current?.focus();
  }, [enviada]);

  useEffect(() => {
    if (errorGeneral) alertaError.current?.focus();
  }, [errorGeneral]);

  const errores: ErroresSolicitud = intentado ? validarSolicitud(datos, referencia) : {};
  const conErrores = tieneErrores(errores);

  const poner = <K extends keyof DatosSolicitud>(campo: K, valor: DatosSolicitud[K]) =>
    setDatos((d) => ({ ...d, [campo]: valor }));

  const enviar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (enVuelo.current) return;
    setIntentado(true);
    setErrorGeneral(null);
    const actuales = validarSolicitud(datos, referencia);
    if (tieneErrores(actuales)) {
      const primero = (Object.keys(actuales) as CampoSolicitud[]).find((campo) => actuales[campo]);
      if (primero) document.getElementById(ID_CAMPO[primero])?.focus();
      return;
    }
    enVuelo.current = true;
    setEnviando(true);
    const respuesta = await enviarSolicitud(slug, construirCuerpoSolicitud(datos));
    enVuelo.current = false;
    setEnviando(false);
    if (respuesta.ok) {
      setEnviada(true);
      return;
    }
    setErrorGeneral(respuesta.mensaje);
  };

  const reiniciar = () => {
    setDatos({ ...SOLICITUD_VACIA, interesGrupo: grupoInteres ?? SIN_DIVISION });
    setIntentado(false);
    setErrorGeneral(null);
    setEnviada(false);
  };

  return (
    <section id="solicitud" className="cl-seccion cl-seccion--tinta" aria-labelledby="cl-solicitud-titulo">
      <div className="cl-envoltura cl-solicitud">
        <div className="cl-aparece">
          <div className="cl-cabecera">
            <p className="cl-kicker">Solicitud de ingreso</p>
            <h2 id="cl-solicitud-titulo" className="cl-titulo">
              Da el primer paso
            </h2>
            <p className="cl-intro">
              Completa el formulario y el equipo de {nombreClub} te contactará para contarte cómo seguir.
            </p>
          </div>

          <ol className="cl-pasos">
            <li className="cl-paso">
              <span className="cl-paso-num" aria-hidden="true">
                1
              </span>
              <div>
                <strong>Envías tus datos</strong>
                <p>Del deportista, de la persona de contacto y lo que te interesa.</p>
              </div>
            </li>
            <li className="cl-paso">
              <span className="cl-paso-num" aria-hidden="true">
                2
              </span>
              <div>
                <strong>El club revisa tu solicitud</strong>
                <p>Llega directo al módulo de pre-inscripciones del club.</p>
              </div>
            </li>
            <li className="cl-paso">
              <span className="cl-paso-num" aria-hidden="true">
                3
              </span>
              <div>
                <strong>Te contactan</strong>
                <p>Por teléfono o correo para agendar la clase de prueba o iniciar la inscripción.</p>
              </div>
            </li>
          </ol>

          <p className="cl-nota-legal">
            Tus datos se usan únicamente para que {nombreClub} responda a esta solicitud. Enviarla no genera cobros ni
            compromisos.
          </p>
        </div>

        <div className="cl-carta-form">
          {enviada ? (
            <div className="cl-exito" role="status" aria-live="polite">
              <span className="cl-exito-icono" aria-hidden="true">
                <CircleCheck size={30} />
              </span>
              <h3 ref={tituloExito} tabIndex={-1}>
                ¡Solicitud enviada!
              </h3>
              <p>
                Tu solicitud ya está en manos de <strong>{nombreClub}</strong>. El club revisa cada solicitud y te
                contactará al teléfono o correo que dejaste para agendar el siguiente paso.
              </p>
              <p>Si ya habías enviado esta solicitud antes, no necesitas repetirla.</p>
              <button type="button" className="cl-boton cl-boton--contorno" onClick={reiniciar}>
                Enviar otra solicitud
              </button>
            </div>
          ) : (
            <form onSubmit={enviar} noValidate>
              <div className="cl-form-cabeza">
                <h3>Cuéntanos sobre ti</h3>
                <p>Los campos con * son obligatorios. Te toma menos de dos minutos.</p>
              </div>

              {conErrores && (
                <div id="sol-resumen-errores" role="alert" className="cl-alerta cl-alerta--error">
                  Revisa los campos marcados para poder enviar tu solicitud.
                </div>
              )}
              {errorGeneral && (
                <div ref={alertaError} role="alert" tabIndex={-1} className="cl-alerta cl-alerta--error">
                  {errorGeneral}
                </div>
              )}

              <fieldset className="cl-bloque">
                <legend className="cl-bloque-leyenda">¿Qué te interesa?</legend>
                <div className="cl-tipos">
                  {TIPOS_SOLICITUD.map((tipo) => (
                    <label key={tipo.valor} className="cl-tipo">
                      <input
                        type="radio"
                        name="tipo"
                        value={tipo.valor}
                        checked={datos.tipo === tipo.valor}
                        onChange={() => poner("tipo", tipo.valor)}
                      />
                      <span className="cl-tipo-caja">
                        <strong>{tipo.titulo}</strong>
                        <span>{tipo.ayuda}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="cl-bloque">
                <legend className="cl-bloque-leyenda">Datos del deportista</legend>
                <div className="cl-rejilla cl-rejilla--dos">
                  <div className="cl-campo">
                    <label className="cl-etiqueta" htmlFor="sol-nombres">
                      Nombres *
                    </label>
                    <input
                      id="sol-nombres"
                      className="cl-control"
                      autoComplete="given-name"
                      maxLength={60}
                      placeholder="Ej.: María Isabel"
                      value={datos.nombres}
                      onChange={(e) => poner("nombres", e.target.value)}
                      aria-invalid={!!errores.nombres}
                      aria-describedby={errores.nombres ? ID_ERROR("nombres") : undefined}
                    />
                    <ErrorCampo campo="nombres" errores={errores} />
                  </div>

                  <div className="cl-campo">
                    <label className="cl-etiqueta" htmlFor="sol-apellidos">
                      Apellidos *
                    </label>
                    <input
                      id="sol-apellidos"
                      className="cl-control"
                      autoComplete="family-name"
                      maxLength={60}
                      placeholder="Ej.: Gómez Ruiz"
                      value={datos.apellidos}
                      onChange={(e) => poner("apellidos", e.target.value)}
                      aria-invalid={!!errores.apellidos}
                      aria-describedby={errores.apellidos ? ID_ERROR("apellidos") : undefined}
                    />
                    <ErrorCampo campo="apellidos" errores={errores} />
                  </div>

                  <div className="cl-campo">
                    <label className="cl-etiqueta" htmlFor="sol-nacimiento">
                      Fecha de nacimiento *
                    </label>
                    <input
                      id="sol-nacimiento"
                      className="cl-control"
                      type="date"
                      min={minimo}
                      max={hoy}
                      value={datos.nacimiento}
                      onChange={(e) => poner("nacimiento", e.target.value)}
                      aria-invalid={!!errores.nacimiento}
                      aria-describedby={
                        errores.nacimiento ? `${ID_ERROR("nacimiento")} sol-ayuda-nacimiento` : "sol-ayuda-nacimiento"
                      }
                    />
                    <p id="sol-ayuda-nacimiento" className="cl-ayuda">
                      El deportista debe tener entre 3 y 60 años.
                    </p>
                    <ErrorCampo campo="nacimiento" errores={errores} />
                  </div>

                  <div className="cl-campo">
                    <label className="cl-etiqueta" htmlFor="sol-experiencia">
                      Experiencia previa en cheerleading <em>(opcional)</em>
                    </label>
                    <select
                      id="sol-experiencia"
                      className="cl-control"
                      value={datos.experiencia}
                      onChange={(e) => poner("experiencia", e.target.value)}
                    >
                      <option value="">Sin experiencia previa</option>
                      {EXPERIENCIAS.map((opcion) => (
                        <option key={opcion} value={opcion}>
                          {opcion}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="cl-campo" style={{ gridColumn: "1 / -1" }}>
                    <label className="cl-etiqueta" htmlFor="sol-info">
                      Información deportiva adicional <em>(opcional)</em>
                    </label>
                    <textarea
                      id="sol-info"
                      className="cl-control"
                      rows={3}
                      maxLength={LIMITES.experiencia}
                      placeholder="Otros deportes, gimnasia, logros, condiciones que el club deba saber…"
                      value={datos.infoDeportiva}
                      onChange={(e) => poner("infoDeportiva", e.target.value)}
                      aria-invalid={!!errores.experiencia}
                      aria-describedby={errores.experiencia ? ID_ERROR("experiencia") : undefined}
                    />
                    <ErrorCampo campo="experiencia" errores={errores} />
                  </div>
                </div>
              </fieldset>

              <fieldset className="cl-bloque">
                <legend className="cl-bloque-leyenda">Persona de contacto</legend>
                <div className="cl-rejilla cl-rejilla--dos">
                  <div className="cl-campo">
                    <label className="cl-etiqueta" htmlFor="sol-contacto">
                      Nombre completo *
                    </label>
                    <input
                      id="sol-contacto"
                      className="cl-control"
                      autoComplete="name"
                      maxLength={120}
                      placeholder="Ej.: Laura Ruiz"
                      value={datos.contactoNombre}
                      onChange={(e) => poner("contactoNombre", e.target.value)}
                      aria-invalid={!!errores.contactoNombre}
                      aria-describedby={errores.contactoNombre ? ID_ERROR("contactoNombre") : undefined}
                    />
                    <ErrorCampo campo="contactoNombre" errores={errores} />
                  </div>

                  <div className="cl-campo">
                    <label className="cl-etiqueta" htmlFor="sol-parentesco">
                      Parentesco con el deportista *
                    </label>
                    <select
                      id="sol-parentesco"
                      className="cl-control"
                      value={datos.parentesco}
                      onChange={(e) => poner("parentesco", e.target.value)}
                      aria-invalid={!!errores.parentesco}
                      aria-describedby={errores.parentesco ? ID_ERROR("parentesco") : undefined}
                    >
                      <option value="">Selecciona…</option>
                      {PARENTESCOS.map((opcion) => (
                        <option key={opcion} value={opcion}>
                          {opcion}
                        </option>
                      ))}
                    </select>
                    <ErrorCampo campo="parentesco" errores={errores} />
                  </div>

                  <div className="cl-campo">
                    <label className="cl-etiqueta" htmlFor="sol-telefono">
                      Teléfono / WhatsApp *
                    </label>
                    <input
                      id="sol-telefono"
                      className="cl-control"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      maxLength={30}
                      placeholder="Ej.: 300 123 4567"
                      value={datos.telefono}
                      onChange={(e) => poner("telefono", e.target.value)}
                      aria-invalid={!!errores.telefono}
                      aria-describedby={errores.telefono ? ID_ERROR("telefono") : undefined}
                    />
                    <ErrorCampo campo="telefono" errores={errores} />
                  </div>

                  <div className="cl-campo">
                    <label className="cl-etiqueta" htmlFor="sol-correo">
                      Correo electrónico *
                    </label>
                    <input
                      id="sol-correo"
                      className="cl-control"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      maxLength={150}
                      placeholder="Ej.: nombre@correo.com"
                      value={datos.correo}
                      onChange={(e) => poner("correo", e.target.value)}
                      aria-invalid={!!errores.correo}
                      aria-describedby={errores.correo ? ID_ERROR("correo") : undefined}
                    />
                    <ErrorCampo campo="correo" errores={errores} />
                  </div>
                </div>
              </fieldset>

              <fieldset className="cl-bloque">
                <legend className="cl-bloque-leyenda">Tu solicitud</legend>
                <div className="cl-rejilla">
                  {grupos.length > 0 && (
                    <div className="cl-campo">
                      <label className="cl-etiqueta" htmlFor="sol-interes">
                        División o equipo de interés <em>(opcional)</em>
                      </label>
                      <select
                        id="sol-interes"
                        className="cl-control"
                        value={datos.interesGrupo}
                        onChange={(e) => poner("interesGrupo", e.target.value)}
                      >
                        <option value={SIN_DIVISION}>Aún no estoy seguro/a; el club me orienta</option>
                        {grupos.map((grupo) => (
                          <option key={grupo} value={grupo}>
                            {grupo}
                          </option>
                        ))}
                      </select>
                      <p className="cl-ayuda">Si elegiste un grupo arriba, ya lo dejamos seleccionado aquí.</p>
                    </div>
                  )}

                  <div className="cl-campo">
                    <label className="cl-etiqueta" htmlFor="sol-mensaje">
                      Mensaje adicional <em>(opcional)</em>
                    </label>
                    <textarea
                      id="sol-mensaje"
                      className="cl-control"
                      rows={3}
                      maxLength={LIMITES.mensaje}
                      placeholder="Horarios que te sirven, preguntas sobre el club, algo que debamos saber…"
                      value={datos.mensaje}
                      onChange={(e) => poner("mensaje", e.target.value)}
                      aria-invalid={!!errores.mensaje}
                      aria-describedby={errores.mensaje ? ID_ERROR("mensaje") : undefined}
                    />
                    <ErrorCampo campo="mensaje" errores={errores} />
                  </div>

                  <div
                    className="cl-trampa"
                    aria-hidden="true"
                  >
                    <label htmlFor="sol-website">No llenar este campo</label>
                    <input
                      id="sol-website"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={datos.sitioWeb ?? ""}
                      onChange={(e) => poner("sitioWeb", e.target.value)}
                    />
                  </div>

                  <div className="cl-campo">
                    <label className="cl-consentimiento" htmlFor="sol-consentimiento">
                      <input
                        id="sol-consentimiento"
                        type="checkbox"
                        checked={datos.consentimiento}
                        onChange={(e) => poner("consentimiento", e.target.checked)}
                        aria-invalid={!!errores.consentimiento}
                        aria-describedby={errores.consentimiento ? ID_ERROR("consentimiento") : undefined}
                      />
                      <span>
                        Autorizo a {nombreClub} a tratar los datos que dejo aquí (míos y del deportista, que puede ser
                        menor de edad) únicamente para contactarme sobre esta solicitud. Leí la{" "}
                        <a href={URL_POLITICA_DATOS} target="_blank" rel="noopener noreferrer">
                          política de tratamiento de datos personales
                        </a>
                        .
                      </span>
                    </label>
                    <ErrorCampo campo="consentimiento" errores={errores} />
                  </div>
                </div>
              </fieldset>

              <div className="cl-envio">
                <button type="submit" className="cl-boton cl-boton--acento cl-boton--grande cl-boton--ancho" disabled={enviando}>
                  {enviando ? (
                    <>
                      <span className="cl-girando" aria-hidden="true" />
                      Enviando solicitud…
                    </>
                  ) : (
                    <>
                      Enviar solicitud
                      <ArrowRight size={18} aria-hidden="true" />
                    </>
                  )}
                </button>
                <p className="cl-envio-nota" role="status" aria-live="polite">
                  {enviando ? "Estamos registrando tu solicitud." : "El club te responderá por teléfono o correo."}
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
