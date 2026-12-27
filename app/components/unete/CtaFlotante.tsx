"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";

/** En móvil: acceso rápido al formulario cuando ya se pasó la portada y todavía no se ve la solicitud. */
export function CtaFlotante() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const seccion = document.getElementById("solicitud");
    const raiz = document.getElementById("inicio");
    const contenedor = raiz?.closest("main");
    const desplazable = contenedor instanceof HTMLElement ? contenedor : null;

    let pasoPortada = false;
    let solicitudALaVista = false;
    let alFinal = false;
    const aplicar = () => setVisible(pasoPortada && !solicitudALaVista && !alFinal);

    const alHacerScroll = () => {
      const y = desplazable ? desplazable.scrollTop : window.scrollY;
      pasoPortada = y > 560;
      const alturaVisible = desplazable ? desplazable.clientHeight : window.innerHeight;
      const alturaTotal = desplazable ? desplazable.scrollHeight : document.documentElement.scrollHeight;
      alFinal = y + alturaVisible >= alturaTotal - 160;
      aplicar();
    };

    const observador =
      seccion && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entrada]) => {
              solicitudALaVista = entrada.isIntersecting;
              aplicar();
            },
            { root: desplazable, threshold: 0.1 },
          )
        : null;
    if (seccion && observador) observador.observe(seccion);

    const objetivo: HTMLElement | Window = desplazable ?? window;
    alHacerScroll();
    objetivo.addEventListener("scroll", alHacerScroll, { passive: true });
    return () => {
      objetivo.removeEventListener("scroll", alHacerScroll);
      observador?.disconnect();
    };
  }, []);

  return (
    <div className="cl-cta-flotante" data-visible={visible} aria-hidden={!visible}>
      <a href="#solicitud" className="cl-boton cl-boton--acento cl-boton--grande" tabIndex={visible ? 0 : -1}>
        Solicitar ingreso
        <ArrowRight size={18} aria-hidden="true" />
      </a>
    </div>
  );
}
