// Portage TypeScript de lib/ligne10.js du dépôt sprint2-ratp-ligne-10 : règles de la ligne 10, sans appel réseau.
import type { Station } from "./stations";

export const LINE_ID = "line:IDFM:C01380";

// Dans un sens donné, le terminus d'arrivée n'a aucun départ : il n'est pas proposé.
export const TERMINUS = { A: "boulogne-pont-de-saint-cloud", B: "gare-d-austerlitz" } as const;

export type Quai = "A" | "B";

// Quai A = vers Boulogne, Quai B = vers Gare d'Austerlitz.
export function desserte(station: Pick<Station, "slug" | "sens">) {
  return {
    directionA: station.sens !== "austerlitz-only" && station.slug !== TERMINUS.A,
    directionB: station.sens !== "boulogne-only" && station.slug !== TERMINUS.B,
  };
}

export function stationsDuQuai(stations: readonly Station[], quai: Quai): Station[] {
  return stations.filter((station) => quai === "A" ? desserte(station).directionA : desserte(station).directionB);
}

export function parseNavitiaDateTime(value: string | null | undefined): Date | null {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/.exec(value || "");
  if (!match) return null;
  const [y, mo, d, h, mi, s] = match.slice(1).map(Number) as [number, number, number, number, number, number];
  const target = Date.UTC(y, mo - 1, d, h, mi, s);
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  // Résout l'offset Europe/Paris à la date concernée (hiver ou été).
  let candidate = target;
  for (let i = 0; i < 2; i++) {
    const p: Record<string, number> = {};
    for (const part of formatter.formatToParts(new Date(candidate))) {
      if (part.type !== "literal") p[part.type] = Number(part.value);
    }
    const represented = Date.UTC(p["year"] ?? 0, (p["month"] ?? 1) - 1, p["day"] ?? 1, p["hour"] ?? 0, p["minute"] ?? 0, p["second"] ?? 0);
    candidate = target - (represented - candidate);
  }
  return new Date(candidate);
}

// null = pas d'heure exploitable, ou métro déjà parti (il ne doit plus être affiché).
export function minutesUntil(value: string | null | undefined, now = Date.now()): string | null {
  const date = parseNavitiaDateTime(value);
  if (!date) return null;
  const secondes = (date.getTime() - now) / 1000;
  if (secondes < -30) return null;
  if (secondes <= 30) return "À quai";
  return `${Math.max(1, Math.round(secondes / 60))} min`;
}

export function normalizeText(value: unknown): string {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function classifyDirection(destination: unknown): Quai | null {
  const value = normalizeText(destination);
  if (value.includes("boulogne")) return "A";
  if (value.includes("austerlitz")) return "B";
  return null; // Une destination inconnue n'est jamais attribuée arbitrairement.
}

export function texteSimple(value: unknown): string {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

type Message = { text?: string; channel?: { types?: string[] } };
export type Disruption = {
  status?: string;
  severity?: { effect?: string };
  cause?: string;
  tags?: string[];
  messages?: Message[];
  impacted_objects?: { pt_object?: { id?: string; embedded_type?: string } }[];
};

// Effets Navitia qui changent réellement la circulation des métros.
const EFFETS_TRAFIC = new Set(["NO_SERVICE", "REDUCED_SERVICE", "SIGNIFICANT_DELAYS", "DETOUR", "MODIFIED_SERVICE"]);
const EQUIPEMENT = /ascenseur|escalator|escalier mecanique/;

// Une panne d'ascenseur ou un incident d'une autre ligne n'est pas une perturbation de la ligne 10.
export function estPerturbationTrafic(disruption: Disruption, lineId = LINE_ID): boolean {
  if (disruption?.status !== "active") return false;
  if (!EFFETS_TRAFIC.has(disruption?.severity?.effect ?? "")) return false;
  const textes = [disruption.cause, ...(disruption.tags || []), ...(disruption.messages || []).map((m) => m?.text)];
  if (EQUIPEMENT.test(normalizeText(textes.join(" ")))) return false;
  const objets = (disruption.impacted_objects || []).flatMap((o) => (o?.pt_object ? [o.pt_object] : []));
  if (objets.length && objets.every((o) => o.embedded_type === "line" && o.id !== lineId)) return false;
  return true;
}

export function titrePerturbation(disruption: Disruption): string {
  const messages = (disruption?.messages || []).filter((m) => m?.text);
  const titre = messages.find((m) => m.channel?.types?.includes("title")) || messages[0];
  return texteSimple(titre?.text) || "Perturbation en cours sur la Ligne 10.";
}

// Les bus de nuit (N12, N13…) ne sont proposés que la nuit.
export function estNuit(now = new Date()): boolean {
  const heure = Number(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23",
  }).format(now));
  return heure < 5;
}

export type NavitiaLine = {
  id?: string; code?: string; color?: string; text_color?: string;
  physical_modes?: { id?: string }[]; commercial_mode?: { id?: string; name?: string };
};
type Pastille = { num: string; bg: string; color: string };

export function classerCorrespondances(lines: NavitiaLine[] | undefined, { nuit = false } = {}) {
  const groupes: Record<"metro" | "rer" | "bus", Pastille[]> = { metro: [], rer: [], bus: [] };
  const seen = new Set<string>();
  for (const line of lines || []) {
    const mode = normalizeText(`${line.physical_modes?.[0]?.id || ""} ${line.commercial_mode?.id || ""} ${line.commercial_mode?.name || ""}`);
    const code = line.code;
    let type: "metro" | "rer" | "bus" | null = null;
    if (mode.includes("metro")) type = "metro";
    else if (mode.includes("rapidtransit") || /\brer\b/.test(mode)) type = "rer";
    else if (mode.includes("bus")) type = "bus";
    if (!code || !type || line.id === LINE_ID || (type === "metro" && code === "10")) continue;
    if (type === "bus" && !nuit && /^N\d+$/i.test(code)) continue;
    const key = `${type}-${code}`;
    if (seen.has(key)) continue;
    seen.add(key);
    groupes[type].push({
      num: code,
      bg: line.color ? `#${line.color}` : "#6ec4e8",
      color: line.text_color ? `#${line.text_color}` : "#060e1d",
    });
  }
  return { metro: groupes.metro, rer: groupes.rer, bus: groupes.bus.slice(0, 9) };
}
