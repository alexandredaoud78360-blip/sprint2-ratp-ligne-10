import { describe, expect, it } from "vitest";
import { disposer, ouvertures } from "@/components/quais/geometrie";
import { contraindre, quaiAvecEcran, zonesDeMarche } from "@/components/quais/marche";
import { peupler } from "@/components/quais/voyageurs";
import { QUAIS } from "@/lib/ligne10/quais";

const plan = (slug: string) => disposer(QUAIS[slug]!.sections);

describe("marche sur les quais", () => {
  it("arrive sur le quai avec écran, jamais sur le quai sans départ de Porte d’Auteuil", () => {
    const zones = zonesDeMarche(plan("porte-d-auteuil"));
    expect(zones.some((z) => z.ecrans.length === 0)).toBe(true);
    expect(zones[quaiAvecEcran(zones, "A")]!.ecrans).toEqual(["A"]);
    expect(zones[quaiAvecEcran(zones, "B")]!.ecrans).toEqual(["A"]);
    for (const config of Object.values(QUAIS)) {
      const toutes = zonesDeMarche(disposer(config.sections));
      for (const q of ["A", "B"] as const) expect(toutes[quaiAvecEcran(toutes, q)]!.ecrans.length).toBeGreaterThan(0);
    }
  });
  it("propose un quai par quai ouvert, avec ses directions", () => {
    expect(zonesDeMarche(plan("odeon")).map((z) => z.ecrans)).toEqual([["A"], ["B"]]);
    expect(zonesDeMarche(plan("michel-ange-molitor")).map((z) => z.ecrans)).toEqual([["B"]]);
    expect(zonesDeMarche(plan("la-motte-picquet-grenelle")).map((z) => z.ecrans)).toEqual([["A"], ["B"]]);
  });

  it("ne laisse pas descendre sur la voie ni traverser un obstacle", () => {
    const zone = zonesDeMarche(plan("odeon"))[0]!;
    const versLaVoie = contraindre(zone, zone.x1 + 5, 0, []);
    expect(versLaVoie.x).toBe(zone.x1);
    const bout = contraindre(zone, zone.depart.x, 500, []);
    expect(bout.z).toBe(zone.z1);
    const obstacle = { x: zone.depart.x, z: 0, r: 0.5 };
    const p = contraindre(zone, zone.depart.x, 0.1, [obstacle]);
    expect(Math.hypot(p.x - obstacle.x, p.z - obstacle.z)).toBeGreaterThanOrEqual(0.79);
  });
});

describe("voyageurs", () => {
  it("place tout le monde sur un quai, dans chaque station", () => {
    for (const [slug, config] of Object.entries(QUAIS)) {
      const p = plan(slug);
      const zones = zonesDeMarche(p);
      const gens = peupler(slug, p, config.decor);
      expect(gens.length, slug).toBeGreaterThan(5);
      for (const g of gens.filter((x) => x.pose !== "assis")) {
        expect(zones.some((z) => g.x >= z.x0 - 0.01 && g.x <= z.x1 + 0.01), `${slug} x=${g.x}`).toBe(true);
      }
      // Même station, mêmes voyageurs.
      expect(peupler(slug, p, config.decor)).toEqual(gens);
    }
  });
});

describe("murs du fond", () => {
  it("ouvre un tunnel par groupe de voies et une sortie par quai ouvert", () => {
    const odeon = ouvertures(plan("odeon").sections[0]!);
    expect(odeon.tunnels).toHaveLength(1);
    expect(odeon.portes).toHaveLength(2);
    const auteuil = ouvertures(plan("porte-d-auteuil").sections[0]!);
    expect(auteuil.tunnels).toHaveLength(3);
    for (const config of Object.values(QUAIS)) {
      for (const sec of disposer(config.sections).sections) {
        const o = ouvertures(sec);
        // Les ouvertures ne se chevauchent pas.
        for (const porte of o.portes) for (const t of o.tunnels) expect(porte.cx + porte.largeur / 2 <= t.x0 || porte.cx - porte.largeur / 2 >= t.x1).toBe(true);
      }
    }
  });
});
