import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EditarDeportistaDialog, { desdeDeportista } from "./EditarDeportistaDialog";
import type { Deportista } from "@/app/deportistas/types";

const h = vi.hoisted(() => ({
  put: vi.fn(),
  aviso: vi.fn(),
  error: vi.fn(),
  exito: vi.fn(),
}));
vi.mock("@/lib/api", () => ({ api: { put: h.put } }));
vi.mock("react-toastify", () => ({ toast: { warn: h.aviso, error: h.error, success: h.exito } }));

const deportista = {
  deportistaId: 7,
  personaId: 50,
  nombre: "Ana",
  apellidos: "Perez",
  numeroDocumento: "123",
  tipoDocumento: "CC",
  direccion: "",
  telefono: "",
  fechaNacimiento: "2012-03-25",
  generoId: 1,
  genero: "Femenino",
  altura: 150,
  peso: 40,
  fechaRegistro: "2024-01-10",
  contactoEmergencia: "",
  estadoId: 1,
  estadoNombre: "Activo",
  nivelActualId: 2,
  nivelNombre: "Nivel 2",
  convenioId: null,
  convenioNombre: null,
  grupos: [],
  version: 2,
  personaVersion: 4,
} as Deportista;

function abrir() {
  const onOpenChange = vi.fn();
  const onGuardado = vi.fn();
  render(
    <EditarDeportistaDialog
      open
      onOpenChange={onOpenChange}
      deportista={deportista}
      niveles={[]}
      generos={[]}
      estados={[]}
      onGuardado={onGuardado}
    />,
  );
  return { onOpenChange, onGuardado };
}

describe("EditarDeportistaDialog: concurrencia optimista", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("el formulario conserva las versiones que leyó", () => {
    const form = desdeDeportista(deportista);
    expect(form.version).toBe(2);
    expect(form.personaVersion).toBe(4);
  });

  it("al guardar devuelve las versiones al servidor", async () => {
    h.put.mockResolvedValue({});
    const { onGuardado } = abrir();

    fireEvent.click(screen.getByRole("button", { name: /Guardar cambios/ }));

    await waitFor(() => expect(onGuardado).toHaveBeenCalled());
    expect(h.put).toHaveBeenCalledWith(
      "/api/deportistas/7",
      expect.objectContaining({ version: 2, personaVersion: 4 }),
      expect.anything(),
    );
  });

  it("ante un 409 avisa, cierra y recarga la lista en vez de mostrar un error genérico", async () => {
    h.put.mockRejectedValue({ response: { status: 409, data: { message: "Otro usuario modifico este registro" } } });
    const { onOpenChange, onGuardado } = abrir();

    fireEvent.click(screen.getByRole("button", { name: /Guardar cambios/ }));

    await waitFor(() => expect(onGuardado).toHaveBeenCalled());
    expect(h.aviso).toHaveBeenCalledWith("Otro usuario modifico este registro");
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(h.error).not.toHaveBeenCalled();
    expect(h.exito).not.toHaveBeenCalled();
  });
});
