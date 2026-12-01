import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api";
import { configurarVisibilidadUnete, obtenerVisibilidadUnete } from "@/app/lib/interesados";

describe("visibilidad del club en Únete", () => {
  afterEach(() => vi.restoreAllMocks());

  it("consulta si el club aparece", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: { visible: true } });
    await expect(obtenerVisibilidadUnete()).resolves.toBe(true);
    expect(get).toHaveBeenCalledWith("/api/interesados/visibilidad");
  });

  it("el club la activa y la retira", async () => {
    const put = vi.spyOn(api, "put").mockResolvedValueOnce({ data: { visible: true } }).mockResolvedValueOnce({ data: { visible: false } });
    await expect(configurarVisibilidadUnete(true)).resolves.toBe(true);
    await expect(configurarVisibilidadUnete(false)).resolves.toBe(false);
    expect(put).toHaveBeenNthCalledWith(1, "/api/interesados/visibilidad", { visible: true });
    expect(put).toHaveBeenNthCalledWith(2, "/api/interesados/visibilidad", { visible: false });
  });
});
