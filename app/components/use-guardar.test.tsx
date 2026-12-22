import { describe, expect, it } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useGuardar } from "./use-guardar";

describe("useGuardar", () => {
  it("un segundo clic mientras guarda no repite la operación", async () => {
    const { result } = renderHook(() => useGuardar());
    let llamadas = 0;
    let terminar: () => void = () => {};
    const lenta = () =>
      new Promise<string>((resolver) => {
        llamadas++;
        terminar = () => resolver("ok");
      });

    let primera!: Promise<string | undefined>;
    let segunda!: Promise<string | undefined>;
    act(() => {
      primera = result.current.ejecutar(lenta);
      segunda = result.current.ejecutar(lenta);
    });
    expect(result.current.guardando).toBe(true);
    await expect(segunda).resolves.toBeUndefined();
    await act(async () => {
      terminar();
      await primera;
    });
    expect(llamadas).toBe(1);
    expect(result.current.guardando).toBe(false);
  });

  it("tras un error permite volver a guardar", async () => {
    const { result } = renderHook(() => useGuardar());
    await act(async () => {
      await expect(result.current.ejecutar(() => Promise.reject(new Error("falla")))).rejects.toThrow("falla");
    });
    expect(result.current.guardando).toBe(false);
    await act(async () => {
      await expect(result.current.ejecutar(async () => "ok")).resolves.toBe("ok");
    });
  });
});
