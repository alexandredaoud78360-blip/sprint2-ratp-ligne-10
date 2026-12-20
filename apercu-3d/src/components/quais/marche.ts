// Où un voyageur peut marcher : une zone par quai ouvert, et les obstacles à contourner.
// Aucun import React ni three.js : testable seul.
import type { Quai } from "@/lib/ligne10/regles";
import {
  HAUT_QUAI, LONGUEUR, POTEAUX_Z, Z_ECRAN, coteMur, estIlot, estQuaiOuvert, groupesSieges, mobilier, xMur,
  type Plan,
} from "./geometrie";

export type Zone = { ecrans: Quai[]; x0: number; x1: number; z0: number; z1: number; depart: { x: number; z: number } };
export type Obstacle = { x: number; z: number; r: number };

// Les quais sans départ restent dans le décor, jamais dans la navigation voyageur.
export function quaiAvecEcran(zones: readonly Zone[], direction: Quai): number {
  const index = zones.findIndex((zone) => zone.ecrans.includes(direction));
  return index >= 0 ? index : Math.max(0, zones.findIndex((zone) => zone.ecrans.length > 0));
}

const BORD = 0.45; // on ne s'approche pas plus du bord du quai
export const RAYON = 0.3; // encombrement du voyageur

export function zonesDeMarche(plan: Plan): Zone[] {
  return plan.sections.flatMap((sec) =>
    sec.bandes.filter(estQuaiOuvert).map((b) => {
      let x0 = b.x0 + BORD, x1 = b.x1 - BORD;
      if (!estIlot(b)) {
        // Sous une voûte, le mur avance à hauteur de tête.
        const mur = xMur(b, sec, HAUT_QUAI + 1.75) - coteMur(b) * 0.3;
        if (coteMur(b) === 1) x1 = Math.min(x1, mur);
        else x0 = Math.max(x0, mur);
      }
      const ecrans = b.bande.type === "quai" ? b.bande.ecrans : [];
      return { ecrans, x0, x1, z0: -LONGUEUR / 2 + 0.8, z1: LONGUEUR / 2 - 0.8, depart: { x: (x0 + x1) / 2, z: Z_ECRAN + 7 } };
    }),
  );
}

// Tout ce qu'on ne traverse pas sur les quais, hors voyageurs : sièges, poteaux, mobilier.
export function obstaclesFixes(plan: Plan, poteaux: boolean): Obstacle[] {
  const out: Obstacle[] = [];
  for (const sec of plan.sections) {
    for (const b of sec.bandes) {
      if (!estQuaiOuvert(b)) continue;
      for (const g of groupesSieges(b, sec)) for (const dz of [-1, 0, 1]) out.push({ x: g.x, z: g.z + dz, r: 0.55 });
      const m = mobilier(b, sec);
      for (const p of m.poubelles) out.push({ ...p, r: 0.3 });
      if (m.distributeur) out.push({ x: m.distributeur.x, z: m.distributeur.z, r: 0.7 });
      if (m.armoire) for (const dz of [-0.5, 0.5]) out.push({ x: m.armoire.x, z: m.armoire.z + dz, r: 0.5 });
      if (poteaux && estIlot(b)) for (const z of POTEAUX_Z) out.push({ x: b.cx, z, r: 0.85 });
    }
  }
  return out;
}

// Position autorisée la plus proche : dans la zone, hors des obstacles.
export function contraindre(zone: Zone, x: number, z: number, obstacles: Obstacle[]): { x: number; z: number } {
  for (const o of obstacles) {
    const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), min = o.r + RAYON;
    if (d < min) {
      const k = d > 1e-4 ? min / d : 0;
      x = k ? o.x + dx * k : o.x + min;
      z = k ? o.z + dz * k : o.z;
    }
  }
  return { x: Math.min(zone.x1, Math.max(zone.x0, x)), z: Math.min(zone.z1, Math.max(zone.z0, z)) };
}
