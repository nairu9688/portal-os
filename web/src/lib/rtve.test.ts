import { describe, expect, it } from "vitest";
import { dateRtve, editionsCompletes } from "./rtve";

describe("Telediario", () => {
  it("lit les dates de l'API RTVE", () => {
    expect(new Date(dateRtve("18-12-2026 14:55:00")).getHours()).toBe(14);
    expect(dateRtve("n'importe quoi")).toBe(0);
  });

  it("garde les éditions complètes, de la plus récente à la plus ancienne", () => {
    const e = editionsCompletes([
      { id: "1", title: "Fragmento", publicationDate: "18-12-2026 17:00:00", type: { name: "Fragmento" } },
      { id: "2", title: "Telediario - 15 horas - 18/12/26", publicationDate: "18-12-2026 14:55:00", duration: 2167000, type: { name: "Completo" } },
      { id: "3", title: "Telediario - 21 horas - 18/12/26", publicationDate: "18-12-2026 20:55:00", duration: 2800000, type: { name: "Completo" } },
      { id: "4", title: "Telediario 1 en 4'", publicationDate: "18-12-2026 15:10:00", duration: 240000, type: { name: "Completo" } },
    ]);
    expect(e.map((x) => x.id)).toEqual(["3", "2"]);
    expect(e[1].duree).toBe(2167);
    expect(e[0].url).toBe("https://ztnr.rtve.es/ztnr/3.mpd");
  });
});
