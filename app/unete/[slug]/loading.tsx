import "@/app/components/unete/club-publico.css";

/** Mientras llega la ficha del club desde la API: la portada en esqueleto. */
export default function CargandoClub() {
  return (
    <div className="cl-carga" role="status" aria-live="polite" aria-busy="true">
      <span className="cl-sr">Cargando la página del club…</span>
      <div
        className="cl-envoltura"
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          gap: "1.15rem",
          minHeight: "min(94svh, 56rem)",
          paddingTop: "8.5rem",
          paddingBottom: "2.5rem",
        }}
      >
        <div className="cl-hueso" style={{ width: "9rem", height: "0.8rem" }} />
        <div className="cl-hueso" style={{ width: "min(34rem, 92%)", height: "clamp(3rem, 9vw, 5.5rem)" }} />
        <div className="cl-hueso" style={{ width: "min(26rem, 80%)", height: "1rem" }} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.7rem", marginTop: "0.5rem" }}>
          <div className="cl-hueso" style={{ width: "12rem", height: "3rem", borderRadius: "999px" }} />
          <div className="cl-hueso" style={{ width: "11rem", height: "3rem", borderRadius: "999px" }} />
        </div>
      </div>
    </div>
  );
}
