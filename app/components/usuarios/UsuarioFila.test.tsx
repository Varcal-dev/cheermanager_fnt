import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import UsuarioFila from "./UsuarioFila";
import type { Usuario } from "@/app/usuarios/types";

const h = vi.hoisted(() => ({ soporte: null as { club: string; por: string } | null }));
vi.mock("@/lib/api", () => ({ datosSoporte: () => h.soporte }));

const usuario = { id: 1, username: "ana", email: "ana@club.test", rol: "Administrador", activo: true } as Usuario;

function mostrar(esUsuarioActual: boolean) {
  const nada = () => {};
  render(
    <table>
      <tbody>
        <UsuarioFila
          usuario={usuario}
          expandido
          esUsuarioActual={esUsuarioActual}
          permissions={["restablecer_clave_usuario"]}
          onToggleExpandido={nada}
          onEditar={nada}
          onGenerarClave={nada}
          onAlternarActivo={nada}
          onEliminar={nada}
        />
      </tbody>
    </table>,
  );
}

const botonClave = () => screen.queryByRole("button", { name: /Generar clave temporal/ });

describe("UsuarioFila: clave temporal", () => {
  afterEach(() => {
    h.soporte = null;
  });

  it("se ofrece para la cuenta de otra persona", () => {
    mostrar(false);
    expect(botonClave()).not.toBeNull();
  });

  it("no se ofrece para la cuenta propia", () => {
    mostrar(true);
    expect(botonClave()).toBeNull();
  });

  it("en soporte sí se ofrece para la del administrador del club", () => {
    h.soporte = { club: "Club", por: "root@cheer.test" };
    mostrar(true);
    expect(botonClave()).not.toBeNull();
  });
});
