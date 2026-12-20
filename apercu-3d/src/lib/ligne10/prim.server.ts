// Portage de api/index.js du dépôt sprint2-ratp-ligne-10 : relais vers PRIM (Navitia) avec mémoire tampon.
// Sans clé PRIM_API_KEY dans cet aperçu, les mêmes routes du site en ligne servent de source.
import { STATION_BY_SLUG } from "./stations";
import {
  LINE_ID, classerCorrespondances, classifyDirection, desserte, estNuit, estPerturbationTrafic,
  minutesUntil, titrePerturbation, type Disruption, type NavitiaLine,
} from "./regles";

const API_BASE = "https://prim.iledefrance-mobilites.fr/marketplace/v2/navitia";
const SITE_EN_LIGNE = "https://sprint2-ratp-ligne-10.vercel.app";
const CACHE_TTL = { departures: 25_000, traffic: 75_000, correspondances: 12 * 60 * 60 * 1000 };

type Entry = { data: unknown; updatedAt: string; expiresAt: number };
const cache = new Map<string, Entry>();

class ApiError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

async function fetchJson(key: string, url: string, headers: Record<string, string>, ttl: number) {
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return { data: cached.data, stale: false, updatedAt: cached.updatedAt };
  try {
    const response = await fetch(url, { headers: { Accept: "application/json", ...headers }, signal: AbortSignal.timeout(8_000) });
    if (!response.ok) throw new ApiError(`La source a répondu HTTP ${response.status}`, response.status);
    const data: unknown = await response.json();
    const updatedAt = new Date().toISOString();
    cache.set(key, { data, updatedAt, expiresAt: Date.now() + ttl });
    return { data, stale: false, updatedAt };
  } catch (error) {
    // En cas de panne/quota, conserver une dernière réponse valide pendant 10 minutes.
    if (cached && Date.now() - Date.parse(cached.updatedAt) <= 10 * 60 * 1000) {
      return { data: cached.data, stale: true, updatedAt: cached.updatedAt };
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError("Impossible de joindre la source des horaires.", 502);
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function erreur(error: unknown) {
  console.error(error);
  const status = error instanceof ApiError ? error.status : 502;
  return json({ error: error instanceof ApiError ? error.message : "Erreur API.", status }, status);
}

// Sans clé PRIM : on relaie la réponse déjà préparée par le site en ligne.
async function relaisSiteEnLigne(chemin: string, ttl: number) {
  const result = await fetchJson(`site:${chemin}`, `${SITE_EN_LIGNE}${chemin}`, {}, ttl);
  return json(result.data);
}

export async function repondreStation(slugDemande: string | null) {
  const slug = slugDemande || "boulogne-pont-de-saint-cloud";
  const station = STATION_BY_SLUG.get(slug);
  if (!station) return json({ error: `Station inconnue : ${slug}` }, 404);
  const apiKey = process.env["PRIM_API_KEY"];
  try {
    if (!apiKey) return await relaisSiteEnLigne(`/api/station?slug=${encodeURIComponent(slug)}`, 15_000);
    const url = `${API_BASE}/stop_areas/${encodeURIComponent(station.stopAreaId)}/lines/${encodeURIComponent(LINE_ID)}/departures?count=20`;
    const result = await fetchJson(`departures:${slug}`, url, { apikey: apiKey }, CACHE_TTL.departures);
    const sens = desserte(station);
    const directionA = [];
    const directionB = [];
    type Departure = { display_informations?: { direction?: string }; stop_date_time?: { departure_date_time?: string } };
    for (const departure of (result.data as { departures?: Departure[] }).departures || []) {
      const destination = departure.display_informations?.direction;
      const direction = classifyDirection(destination);
      const rawDate = departure.stop_date_time?.departure_date_time;
      const attente = minutesUntil(rawDate);
      if (!direction || !attente) continue;
      const item = { destination, attente, departureDateTime: rawDate };
      if (direction === "A" && sens.directionA) directionA.push(item);
      if (direction === "B" && sens.directionB) directionB.push(item);
    }
    return json({
      station: slug, source: "PRIM_NAVITIA_LIVE",
      directionA: directionA.slice(0, 2), directionB: directionB.slice(0, 2),
      desserte: sens, updatedAt: result.updatedAt, stale: result.stale,
    });
  } catch (error) {
    return erreur(error);
  }
}

export async function repondreTrafic() {
  const apiKey = process.env["PRIM_API_KEY"];
  try {
    if (!apiKey) return await relaisSiteEnLigne("/api/trafic", 60_000);
    const url = `${API_BASE}/lines/${encodeURIComponent(LINE_ID)}/line_reports`;
    const result = await fetchJson("traffic:line-10", url, { apikey: apiKey }, CACHE_TTL.traffic);
    const perturbations = ((result.data as { disruptions?: Disruption[] }).disruptions || [])
      .filter((item) => estPerturbationTrafic(item))
      .map((item) => ({ titre: titrePerturbation(item) }));
    return json({
      ligne: "M10", etat: perturbations.length ? "perturbe" : "normal",
      perturbations, updatedAt: result.updatedAt, stale: result.stale,
    });
  } catch (error) {
    return erreur(error);
  }
}

export async function repondreCorrespondances(slugDemande: string | null) {
  const slug = slugDemande || "boulogne-pont-de-saint-cloud";
  const station = STATION_BY_SLUG.get(slug);
  if (!station) return json({ error: `Station inconnue : ${slug}` }, 404);
  const apiKey = process.env["PRIM_API_KEY"];
  try {
    if (!apiKey) return await relaisSiteEnLigne(`/api/correspondances?slug=${encodeURIComponent(slug)}`, 15 * 60_000);
    const url = `${API_BASE}/stop_areas/${encodeURIComponent(station.stopAreaId)}/lines?count=50`;
    const result = await fetchJson(`correspondances:${slug}`, url, { apikey: apiKey }, CACHE_TTL.correspondances);
    const lignes = classerCorrespondances((result.data as { lines?: NavitiaLine[] }).lines, { nuit: estNuit() });
    return json({ ...lignes, updatedAt: result.updatedAt, stale: result.stale });
  } catch (error) {
    return erreur(error);
  }
}
