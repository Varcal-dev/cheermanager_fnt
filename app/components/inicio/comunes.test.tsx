import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PestanaResumen } from "@/app/components/inicio/comunes";

describe("PestanaResumen", () => {
  it("mientras carga muestra la pirámide de carga", () => {
    render(<PestanaResumen estado={{ data: null, cargando: true }} fallo="falló">{() => <p>ok</p>}</PestanaResumen>);
    expect(screen.getByRole("status")).toHaveTextContent("Armando la pirámide");
  });

  it("si la carga falló muestra el error con reintento", () => {
    const reintentar = vi.fn();
    render(
      <PestanaResumen estado={{ data: null, cargando: false, error: true, reintentar }} fallo="No se pudo cargar X">
        {() => <p>ok</p>}
      </PestanaResumen>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudo cargar X");
    fireEvent.click(screen.getByRole("button", { name: /reintentar/i }));
    expect(reintentar).toHaveBeenCalledTimes(1);
  });

  it("con datos muestra el contenido", () => {
    render(<PestanaResumen estado={{ data: { n: 1 }, cargando: false }} fallo="falló">{(d) => <p>n={d.n}</p>}</PestanaResumen>);
    expect(screen.getByText("n=1")).toBeInTheDocument();
  });
});
