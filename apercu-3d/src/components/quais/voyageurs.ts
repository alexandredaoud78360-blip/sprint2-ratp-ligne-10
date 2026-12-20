// Les voyageurs qui attendent sur les quais : positions et tenues tirées au sort de façon stable
// (même station, mêmes voyageurs). Aucun import React ni three.js : testable seul.
import type { Decor } from "@/lib/ligne10/quais";
import { HAUT_QUAI, POTEAUX_Z, Z_ECRAN, estIlot, estQuaiOuvert, groupesSieges, mobilier, type Plan } from "./geometrie";
import { zonesDeMarche } from "./marche";

export type Personne = {
  pose: "debout" | "assis" | "marche";
  x: number; z: number; y: number; cap: number; taille: number;
  haut: string; bas: string; peau: string; cheveux: string;
  manteau: boolean; cheveuxLongs: boolean; sac: "aucun" | "dos" | "main";
  phase: number; z0: number; z1: number;
};

const HAUTS = ["#1f2937", "#111827", "#374151", "#4b5563", "#7c2d12", "#1e3a5f", "#3f3f46", "#5b3a29", "#0f3d3e", "#8a8f98", "#b91c1c", "#c9b79c", "#2f4f2f", "#6d28d9"];
const BAS = ["#111827", "#1e293b", "#27272a", "#374151", "#1e3a8a", "#3b3024", "#52525b"];
const PEAUX = ["#f1c9a5", "#e0ac84", "#c68e63", "#a8734a", "#7d5236", "#5a3a26", "#f5d6bd"];
const CHEVEUX = ["#1a1310", "#2c1d14", "#4a3020", "#6b4a2e", "#b08a55", "#8c8c8c", "#d9d9d9", "#141414"];

function hasard(graine: string) {
  let a = 2166136261;
  for (let i = 0; i < graine.length; i++) a = Math.imul(a ^ graine.charCodeAt(i), 16777619);
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function peupler(slug: string, plan: Plan, decor: Decor): Personne[] {
  const rnd = hasard(slug);
  const pris = <T,>(liste: T[]) => liste[Math.floor(rnd() * liste.length)] as T;
  const tenue = () => {
    const sac = rnd();
    return {
      taille: 1.56 + rnd() * 0.32, haut: pris(HAUTS), bas: pris(BAS), peau: pris(PEAUX), cheveux: pris(CHEVEUX),
      manteau: rnd() < 0.4, cheveuxLongs: rnd() < 0.4, sac: sac < 0.3 ? ("dos" as const) : sac < 0.5 ? ("main" as const) : ("aucun" as const),
      phase: rnd() * 6.28,
    };
  };
  const out: Personne[] = [];
  const zones = zonesDeMarche(plan);
  let n = 0;
  for (const sec of plan.sections) {
    for (const b of sec.bandes) {
      if (!estQuaiOuvert(b) || b.bande.type !== "quai") continue;
      const zone = zones[n++];
      if (!zone) continue;
      const sert = b.bande.ecrans.length > 0;
      const ilot = estIlot(b);
      const sieges = groupesSieges(b, sec);
      const m = mobilier(b, sec);
      const hauteurAssise = decor.sieges.modele === "banquette" ? 0.48 : decor.sieges.modele === "Motte" ? 0.47 : 0.42;

      // Assis : une place sur quatre environ, là où des métros partent.
      for (const g of sieges) {
        for (const dz of [-0.99, -0.33, 0.33, 0.99]) {
          if (rnd() > (sert ? 0.24 : 0.06)) continue;
          out.push({ ...tenue(), pose: "assis", x: g.x + g.face * 0.02, z: g.z + dz, y: HAUT_QUAI + hauteurAssise, cap: (g.face * Math.PI) / 2, sac: "aucun", z0: 0, z1: 0 });
        }
      }

      // Allées laissées libres pour ceux qui longent le quai.
      const allees = !sert ? [] : ilot ? [b.cx - 1.15, b.cx + 1.15].map((x) => Math.min(zone.x1, Math.max(zone.x0, x))) : [zone.x0 + 0.35, zone.x0 + 1.05];

      // Debout : face à la voie le plus souvent, en laissant libres l'écran, les sièges et le point de départ.
      const voulus = sert ? 10 : 3;
      const debout: Personne[] = [];
      for (let essai = 0; essai < 200 && debout.length < voulus; essai++) {
        const x = zone.x0 + 0.15 + rnd() * (zone.x1 - zone.x0 - 0.3);
        const z = -33 + rnd() * 66;
        const gene =
          (Math.abs(z - zone.depart.z) < 2.6 && Math.abs(x - zone.depart.x) < 1.6) ||
          (Math.abs(z - Z_ECRAN) < 3.2 && z > Z_ECRAN - 0.6) ||
          sieges.some((g) => Math.abs(z - g.z) < 2.1 && Math.abs(x - g.x) < 1.25) ||
          m.poubelles.some((p) => Math.hypot(x - p.x, z - p.z) < 0.8) ||
          (m.distributeur !== null && Math.hypot(x - m.distributeur.x, z - m.distributeur.z) < 1.5) ||
          (m.armoire !== null && Math.hypot(x - m.armoire.x, z - m.armoire.z) < 1.6) ||
          (decor.eclairage.type === "poteaux" && ilot && POTEAUX_Z.some((pz) => Math.hypot(x - b.cx, z - pz) < 1.3)) ||
          allees.some((ax) => Math.abs(x - ax) < 0.42) ||
          debout.some((p) => Math.hypot(x - p.x, z - p.z) < 0.95);
        if (gene) continue;
        // Vers la voie la plus proche, avec un peu de liberté ; un sur quatre regarde ailleurs.
        const versVoie = ilot ? (x < b.cx ? -1 : 1) : b.gauche?.type === "voie" ? -1 : 1;
        const cap = rnd() < 0.25 ? rnd() * 6.28 : (versVoie * Math.PI) / 2 + (rnd() - 0.5) * 1.1;
        debout.push({ ...tenue(), pose: "debout", x, z, y: HAUT_QUAI, cap, z0: 0, z1: 0 });
      }
      out.push(...debout);

      // Deux voyageurs qui longent le quai.
      allees.forEach((x, i) => {
        const z0 = -31 + rnd() * 6, z1 = 25 + rnd() * 6;
        out.push({ ...tenue(), pose: "marche", x, z: z0 + rnd() * (z1 - z0), y: HAUT_QUAI, cap: i ? 0 : Math.PI, z0, z1 });
      });
    }
  }
  return out;
}
