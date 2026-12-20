import { describe, expect, it } from "vitest";
import { QUAIS } from "@/lib/ligne10/quais";
import { desserte, stationsDuQuai, estPerturbationTrafic, minutesUntil, LINE_ID } from "@/lib/ligne10/regles";
import { STATIONS } from "@/lib/ligne10/stations";

const station = (slug: string) => STATIONS.find((s) => s.slug === slug)!;

describe("règles de la ligne 10", () => {
  it("le choix Quai A ou Quai B liste uniquement ses stations desservies", () => {
    const a = stationsDuQuai(STATIONS, "A").map((s) => s.slug);
    const b = stationsDuQuai(STATIONS, "B").map((s) => s.slug);
    expect(a).toContain("odeon");
    expect(b).toContain("odeon");
    for (const slug of ["michel-ange-molitor", "chardon-lagache", "mirabeau", "boulogne-pont-de-saint-cloud"]) expect(a).not.toContain(slug);
    for (const slug of ["porte-d-auteuil", "michel-ange-auteuil", "eglise-d-auteuil", "gare-d-austerlitz"]) expect(b).not.toContain(slug);
    expect(a).toContain("gare-d-austerlitz");
    expect(b).toContain("boulogne-pont-de-saint-cloud");
  });
  it("une station à sens unique n'est proposée que dans le sens desservi", () => {
    expect(desserte(station("michel-ange-molitor"))).toEqual({ directionA: false, directionB: true });
    expect(desserte(station("michel-ange-auteuil"))).toEqual({ directionA: true, directionB: false });
    expect(desserte(station("odeon"))).toEqual({ directionA: true, directionB: true });
  });

  it("un terminus n'est pas proposé dans le sens où il est l'arrivée", () => {
    expect(desserte(station("boulogne-pont-de-saint-cloud"))).toEqual({ directionA: false, directionB: true });
    expect(desserte(station("gare-d-austerlitz"))).toEqual({ directionA: true, directionB: false });
  });

  it("minutes : à quai sous 30 secondes, jamais un métro déjà parti", () => {
    const now = Date.UTC(2026, 11, 20, 14, 0, 0); // 15:00:00 à Paris
    expect(minutesUntil("20261220T150500", now)).toBe("5 min");
    expect(minutesUntil("20261220T150020", now)).toBe("À quai");
    expect(minutesUntil("20261220T145800", now)).toBeNull();
    expect(minutesUntil("20260701T150500", Date.UTC(2026, 6, 1, 13, 0, 0))).toBe("5 min");
  });

  it("trafic : une panne d'ascenseur ne rend pas la ligne perturbée", () => {
    const retard = { status: "active", severity: { effect: "SIGNIFICANT_DELAYS" }, messages: [{ text: "Trafic ralenti" }], impacted_objects: [{ pt_object: { id: LINE_ID, embedded_type: "line" } }] };
    expect(estPerturbationTrafic(retard)).toBe(true);
    expect(estPerturbationTrafic({ ...retard, messages: [{ text: "Panne d'un ascenseur" }] })).toBe(false);
  });
});

describe("quais modélisés", () => {
  it("chaque station a un modèle, et ses écrans sont exactement les sens desservis", () => {
    for (const s of STATIONS) {
      const config = QUAIS[s.slug];
      expect(config, s.slug).toBeDefined();
      const ecrans = config!.sections.flatMap((sec) => sec.bandes.flatMap((b) => (b.type === "quai" ? b.ecrans : []))).sort();
      const sens = desserte(s);
      expect(ecrans, s.slug).toEqual([...(sens.directionA ? ["A"] : []), ...(sens.directionB ? ["B"] : [])]);
    }
  });
});
