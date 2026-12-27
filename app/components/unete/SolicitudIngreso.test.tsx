import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BotonInteresGrupo } from "@/app/components/unete/BotonInteresGrupo";
import { SolicitudIngreso } from "@/app/components/unete/SolicitudIngreso";
import { SolicitudProvider } from "@/app/components/unete/SolicitudProvider";

const GRUPOS = ["Junior Level 2", "Senior Coed"];

function montar() {
  return render(
    <SolicitudProvider>
      <ul>
        <li>
          <BotonInteresGrupo grupo="Senior Coed" />
        </li>
      </ul>
      <SolicitudIngreso slug="ratels-all-stars" nombreClub="Ratels All Stars" grupos={GRUPOS} />
    </SolicitudProvider>,
  );
}

async function llenarFormulario(usuario: ReturnType<typeof userEvent.setup>) {
  await usuario.type(screen.getByLabelText(/^Nombres/), "Sofía Camila");
  await usuario.type(screen.getByLabelText(/^Apellidos/), "Rojas Díaz");
  fireEvent.change(screen.getByLabelText(/^Fecha de nacimiento/), { target: { value: "2014-05-20" } });
  await usuario.type(screen.getByLabelText(/^Nombre completo/), "Marcela Díaz");
  await usuario.selectOptions(screen.getByLabelText(/^Parentesco/), "Madre");
  await usuario.type(screen.getByLabelText(/^Teléfono/), "300 123 4567");
  await usuario.type(screen.getByLabelText(/^Correo electrónico/), "marcela@ejemplo.com");
  await usuario.click(screen.getByLabelText(/Autorizo a Ratels All Stars/));
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as typeof window.matchMedia;
});

afterEach(() => vi.unstubAllGlobals());

describe("SolicitudIngreso", () => {
  it("no envía nada y explica qué falta cuando el formulario está vacío", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const usuario = userEvent.setup();
    montar();

    await usuario.click(screen.getByRole("button", { name: /enviar solicitud/i }));

    expect(await screen.findByText("Escribe los nombres del deportista.")).toBeInTheDocument();
    expect(screen.getByText("Escribe un correo electrónico válido.")).toBeInTheDocument();
    expect(screen.getByText("Debes autorizar el tratamiento de los datos personales.")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/revisa los campos marcados/i);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Nombres/)).toHaveFocus();
  });

  it("envía al endpoint público del club el cuerpo que espera el backend y confirma la recepción", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const usuario = userEvent.setup();
    montar();
    await llenarFormulario(usuario);

    await usuario.click(screen.getByRole("radio", { name: /inscripción/i }));
    await usuario.selectOptions(screen.getByLabelText(/^División o equipo/), "Junior Level 2");
    await usuario.type(screen.getByLabelText(/^Mensaje adicional/), "Preferimos los sábados.");
    await usuario.click(screen.getByRole("button", { name: /enviar solicitud/i }));

    expect(await screen.findByRole("heading", { name: "¡Solicitud enviada!" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, opciones] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/public\/clubes\/ratels-all-stars\/interesados$/);
    expect(opciones.method).toBe("POST");
    expect(JSON.parse(opciones.body)).toEqual({
      tipo: "INSCRIPCION",
      contactoNombre: "Marcela Díaz",
      contactoCorreo: "marcela@ejemplo.com",
      contactoTelefono: "300 123 4567",
      deportistaNombre: "Sofía Camila Rojas Díaz",
      deportistaNacimiento: "2014-05-20",
      mensaje: "División o equipo de interés: Junior Level 2\nParentesco con el deportista: Madre\n\nPreferimos los sábados.",
      consentimiento: true,
      website: "",
    });
    expect(screen.queryByRole("button", { name: /enviar solicitud/i })).not.toBeInTheDocument();
  });

  it("muestra el mensaje del backend si rechaza la solicitud y conserva lo escrito", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: "Los textos legales cambiaron. Recarga la pagina e intenta de nuevo." }), {
          status: 400,
        }),
      ),
    );
    const usuario = userEvent.setup();
    montar();
    await llenarFormulario(usuario);

    await usuario.click(screen.getByRole("button", { name: /enviar solicitud/i }));

    expect(await screen.findByText(/Los textos legales cambiaron/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Nombres/)).toHaveValue("Sofía Camila");
    expect(screen.queryByRole("heading", { name: "¡Solicitud enviada!" })).not.toBeInTheDocument();
  });

  it("avisa cuando el límite de intentos (429) bloquea el envío", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: "Demasiados intentos. Intenta de nuevo en una hora." }), { status: 429 }),
      ),
    );
    const usuario = userEvent.setup();
    montar();
    await llenarFormulario(usuario);

    await usuario.click(screen.getByRole("button", { name: /enviar solicitud/i }));

    expect(await screen.findByText("Demasiados intentos. Intenta de nuevo en una hora.")).toBeInTheDocument();
  });

  it("preselecciona el grupo al pulsar «Me interesa este grupo» y permite enviar otra solicitud después", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 201 })));
    const usuario = userEvent.setup();
    montar();

    await usuario.click(screen.getByRole("button", { name: /información sobre el grupo Senior Coed/i }));
    expect(screen.getByLabelText(/^División o equipo/)).toHaveValue("Senior Coed");

    await llenarFormulario(usuario);
    await usuario.click(screen.getByRole("button", { name: /enviar solicitud/i }));
    await screen.findByRole("heading", { name: "¡Solicitud enviada!" });

    await usuario.click(screen.getByRole("button", { name: /enviar otra solicitud/i }));
    await waitFor(() => expect(screen.getByRole("button", { name: /enviar solicitud/i })).toBeInTheDocument());
    expect(screen.getByLabelText(/^Nombres/)).toHaveValue("");
    expect(screen.getByLabelText(/^División o equipo/)).toHaveValue("Senior Coed");
    expect(screen.queryByText("Escribe los nombres del deportista.")).not.toBeInTheDocument();
  });
});
