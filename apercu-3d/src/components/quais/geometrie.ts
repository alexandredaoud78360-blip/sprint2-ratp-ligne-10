// Calculs de forme d'une station : placement des bandes (voies, quais), profil de la couverture,
// ouvertures des murs du fond, sièges et mobilier. Aucun import React ni three.js : testable seul.
import type { Bande, Section } from "@/lib/ligne10/quais";

export const LONGUEUR = 75; // longueur réelle des quais de la ligne 10, en mètres
export const VOIE = 3.3;
export const MUR = 0.8;
export const HAUT_QUAI = 1.05;
export const Z_ECRAN = 4;
export const ECRAN = { largeur: 3, y: HAUT_QUAI + 2.2 };
export const HAUT_PORTE = 2.35;
export const SIEGES_Z = [-27, -14, 14, 27];
export const POTEAUX_Z = [-33, -20.5, -8, 1, 20.5, 33];

export type BandePlacee = { bande: Bande; x0: number; x1: number; cx: number; gauche: Bande | null; droite: Bande | null };
export type SectionPlacee = { couverture: Section["couverture"]; x0: number; x1: number; cx: number; demi: number; hauteur: number; ex: number; bandes: BandePlacee[] };
export type Plan = { sections: SectionPlacee[]; largeur: number };

const largeur = (b: Bande) => (b.type === "voie" ? VOIE : b.type === "mur" ? MUR : b.largeur);
const EY = 0.8;

export function disposer(sections: Section[]): Plan {
  const total = sections.reduce((s, sec) => s + sec.bandes.reduce((t, b) => t + largeur(b), 0), 0) + MUR * (sections.length - 1);
  let x = -total / 2;
  const out: SectionPlacee[] = [];
  for (const sec of sections) {
    const x0 = x;
    const bandes: BandePlacee[] = sec.bandes.map((bande, i) => {
      const b0 = x;
      x += largeur(bande);
      return { bande, x0: b0, x1: x, cx: (b0 + x) / 2, gauche: sec.bandes[i - 1] ?? null, droite: sec.bandes[i + 1] ?? null };
    });
    const w = x - x0;
    out.push({
      couverture: sec.couverture, x0, x1: x, cx: (x0 + x) / 2, demi: w / 2, bandes,
      hauteur: sec.couverture === "voute" ? Math.min(6.6, 4.9 + w * 0.05) + (sec.haute ? 0.5 : 0) : 4.7,
      // < 1 : murs presque verticaux en bas, comme les voûtes du métro ; plus petit = bas de mur vertical.
      ex: sec.piedroitsDroits ? 0.4 : 0.55,
    });
    x += MUR;
  }
  return { sections: out, largeur: total };
}

// Points du profil (x local, y), du pied gauche au pied droit en passant par le sommet.
export function profil(sec: SectionPlacee, pas = 36): [number, number][] {
  const a = sec.demi;
  if (sec.couverture !== "voute") {
    const h = sec.hauteur;
    return [[-a, 0], [-a, h / 2], [-a, h], [-a / 2, h], [0, h], [a / 2, h], [a, h], [a, h / 2], [a, 0]];
  }
  const pts: [number, number][] = [];
  for (let i = 0; i <= pas; i++) {
    const t = Math.PI - (i / pas) * Math.PI;
    const c = Math.cos(t);
    pts.push([a * Math.sign(c) * Math.abs(c) ** sec.ex, sec.hauteur * Math.sin(t) ** EY]);
  }
  return pts;
}

// Hauteur libre sous la couverture à l'abscisse locale x.
export function hauteurA(sec: SectionPlacee, xLocal: number): number {
  if (sec.couverture !== "voute") return sec.hauteur;
  const c = Math.min(1, Math.abs(xLocal) / sec.demi) ** (1 / sec.ex);
  return sec.hauteur * Math.sqrt(1 - c * c) ** EY;
}

// Abscisse locale (positive) du mur à la hauteur y.
export function murA(sec: SectionPlacee, y: number): number {
  if (sec.couverture !== "voute") return sec.demi;
  const s = Math.min(1, y / sec.hauteur) ** (1 / EY);
  return sec.demi * Math.sqrt(1 - s * s) ** sec.ex;
}

export const estQuaiOuvert = (b: BandePlacee) => b.bande.type === "quai" && !b.bande.ferme;
export const estIlot = (b: BandePlacee) => b.gauche?.type === "voie" && b.droite?.type === "voie";
// Côté du mur pour un quai latéral : là où il n'y a pas de voie.
export const coteMur = (b: BandePlacee) => (b.gauche?.type === "voie" ? 1 : -1);

// Abscisse du mur d'un quai latéral à la hauteur y, bornée par le bord du quai.
export function xMur(b: BandePlacee, sec: SectionPlacee, y: number): number {
  const cote = coteMur(b);
  return sec.cx + cote * Math.min(murA(sec, y), Math.abs((cote === 1 ? b.x1 : b.x0) - sec.cx));
}

// Groupes de quatre sièges : dos à dos au centre d'un îlot, contre le mur sur un quai latéral.
export function groupesSieges(b: BandePlacee, sec: SectionPlacee): { x: number; z: number; face: number }[] {
  if (!estQuaiOuvert(b)) return [];
  if (estIlot(b)) return SIEGES_Z.flatMap((z) => [{ x: b.cx - 0.32, z, face: -1 }, { x: b.cx + 0.32, z, face: 1 }]);
  const cote = coteMur(b);
  return SIEGES_Z.map((z) => ({ x: xMur(b, sec, HAUT_QUAI + 0.6) - cote * 0.45, z, face: -cote }));
}

export type Tunnel = { x0: number; x1: number; h: number; hs: number };
export type Porte = { cx: number; largeur: number };

// Ouvertures dans les murs du fond : bouches de tunnel au droit des voies, portes de sortie au bout des quais.
export function ouvertures(sec: SectionPlacee): { tunnels: Tunnel[]; portes: Porte[] } {
  const tunnels: Tunnel[] = [];
  let debut: BandePlacee | null = null;
  sec.bandes.forEach((b, i) => {
    const voie = b.bande.type === "voie" && b.bande.role !== "rampe";
    if (voie && !debut) debut = b;
    const suivante = sec.bandes[i + 1];
    const fin = !suivante || suivante.bande.type !== "voie" || suivante.bande.role === "rampe";
    if (voie && debut && fin) {
      const x0 = (debut as BandePlacee).x0 + 0.2, x1 = b.x1 - 0.2;
      const h = Math.min(4.4, hauteurA(sec, Math.abs((x0 + x1) / 2 - sec.cx)) - 0.35);
      const bord = Math.min(hauteurA(sec, Math.abs(x0 - sec.cx)), hauteurA(sec, Math.abs(x1 - sec.cx))) - 0.25;
      tunnels.push({ x0, x1, h, hs: Math.max(1.2, Math.min(h * 0.65, bord)) });
      debut = null;
    }
  });
  const portes: Porte[] = [];
  for (const b of sec.bandes) {
    if (!estQuaiOuvert(b)) continue;
    let g = b.x0 + 0.5, d = b.x1 - 0.5;
    if (!estIlot(b)) {
      // Le linteau et le panneau doivent tenir sous la voûte.
      const mur = xMur(b, sec, HAUT_QUAI + HAUT_PORTE + 0.75) - coteMur(b) * 0.2;
      if (coteMur(b) === 1) { d = Math.min(b.x1 - 0.1, mur); g = Math.max(g, d - 2.1); }
      else { g = Math.max(b.x0 + 0.1, mur); d = Math.min(d, g + 2.1); }
    } else {
      const l = Math.min(2.1, d - g);
      g = b.cx - l / 2; d = b.cx + l / 2;
    }
    if (d - g >= 1.2) portes.push({ cx: (g + d) / 2, largeur: d - g });
  }
  return { tunnels, portes };
}

export type Mobilier = { poubelles: { x: number; z: number }[]; distributeur: { x: number; z: number; face: number } | null; armoire: { x: number; z: number; face: number } | null };

// Poubelles, distributeur et armoires techniques d'un quai ouvert.
export function mobilier(b: BandePlacee, sec: SectionPlacee): Mobilier {
  if (!estQuaiOuvert(b) || b.bande.type !== "quai") return { poubelles: [], distributeur: null, armoire: null };
  const sert = b.bande.ecrans.length > 0;
  if (estIlot(b)) {
    return {
      poubelles: [-18, -4, 23.5].map((z) => ({ x: b.cx, z })),
      distributeur: sert && b.x1 - b.x0 >= 5 ? { x: b.cx, z: -12, face: 1 } : null,
      armoire: null,
    };
  }
  const cote = coteMur(b);
  return {
    poubelles: [-8.5, 9.5, 21.5].map((z) => ({ x: xMur(b, sec, HAUT_QUAI + 0.9) - cote * 0.32, z })),
    distributeur: sert ? { x: xMur(b, sec, HAUT_QUAI + 1.9) - cote * 0.45, z: -20.5, face: -cote } : null,
    armoire: { x: xMur(b, sec, HAUT_QUAI + 1.95) - cote * 0.3, z: 31.5, face: -cote },
  };
}
