import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { readFileSync } from 'fs';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(express.static(path.join(__dirname, '../public')));

const STATIONS = JSON.parse(readFileSync(path.join(__dirname, '../data/stations-ligne-10.json'), 'utf8'));
const STATION_BY_SLUG = new Map(STATIONS.map(station => [station.slug, station]));
const LINE_ID = 'line:IDFM:C01380';
const API_BASE = 'https://prim.iledefrance-mobilites.fr/marketplace/v2/navitia';
const CACHE_TTL = { departures: 25_000, traffic: 75_000, correspondances: 12 * 60 * 60 * 1000 };
const cache = new Map();
const inFlight = new Map();

class ApiError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

function cacheRead(key) {
  const item = cache.get(key);
  if (!item) return null;
  return { ...item, fresh: item.expiresAt > Date.now() };
}

async function fetchNavitiaJson(key, url, apiKey, ttl) {
  const cached = cacheRead(key);
  if (cached?.fresh) return { data: cached.data, stale: false, updatedAt: cached.updatedAt };
  if (inFlight.has(key)) return inFlight.get(key);

  const request = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json', apikey: apiKey },
        signal: controller.signal
      });
      if (!response.ok) {
        const message = `PRIM a répondu HTTP ${response.status}`;
        throw new ApiError(message, response.status);
      }
      const data = await response.json();
      const updatedAt = new Date().toISOString();
      cache.set(key, { data, updatedAt, expiresAt: Date.now() + ttl });
      return { data, stale: false, updatedAt };
    } catch (error) {
      const latest = cacheRead(key);
      // En cas de panne/quota, conserver une dernière réponse valide pendant 10 minutes.
      if (latest && Date.now() - Date.parse(latest.updatedAt) <= 10 * 60 * 1000) {
        return { data: latest.data, stale: true, updatedAt: latest.updatedAt };
      }
      if (error instanceof ApiError) throw error;
      throw new ApiError(error.name === 'AbortError' ? 'Délai de réponse PRIM dépassé.' : 'Impossible de joindre PRIM.', 502);
    } finally {
      clearTimeout(timeout);
      inFlight.delete(key);
    }
  })();
  inFlight.set(key, request);
  return request;
}

function parseNavitiaDateTime(value) {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/.exec(value || '');
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match;
  const target = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  // Résout l'offset Europe/Paris à la date concernée (hiver ou été).
  let candidate = target;
  for (let i = 0; i < 2; i++) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(candidate))
      .filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
    const represented = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    candidate = target - (represented - candidate);
  }
  return new Date(candidate);
}

function minutesUntil(value) {
  const date = parseNavitiaDateTime(value);
  if (!date) return null;
  const minutes = Math.round((date.getTime() - Date.now()) / 60_000);
  return minutes <= 0 ? 'À quai' : `${minutes} min`;
}

function normalizeText(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function classifyDirection(destination) {
  const value = normalizeText(destination);
  if (value.includes('boulogne')) return 'A';
  if (value.includes('austerlitz')) return 'B';
  return null; // Une destination inconnue n'est jamais attribuée arbitrairement.
}

function sendApiError(res, error) {
  const status = Number.isInteger(error.status) ? error.status : 502;
  res.set('Cache-Control', 'no-store');
  res.status(status).json({ error: error.message || 'Erreur API.', status });
}

app.get('/api/station', async (req, res) => {
  const slug = String(req.query.slug || 'jussieu');
  const station = STATION_BY_SLUG.get(slug);
  if (!station) return res.status(404).json({ error: `Station inconnue : ${slug}` });
  const apiKey = process.env.PRIM_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Clé PRIM_API_KEY manquante.' });

  try {
    const url = `${API_BASE}/stop_areas/${encodeURIComponent(station.stopAreaId)}/lines/${encodeURIComponent(LINE_ID)}/departures?count=20`;
    const result = await fetchNavitiaJson(`departures:${slug}`, url, apiKey, CACHE_TTL.departures);
    const directionA = [];
    const directionB = [];
    for (const departure of result.data.departures || []) {
      const direction = classifyDirection(departure?.display_informations?.direction);
      const rawDate = departure?.stop_date_time?.departure_date_time;
      const attente = minutesUntil(rawDate);
      if (!direction || !attente) continue;
      const item = { destination: departure.display_informations.direction, attente, departureDateTime: rawDate };
      if (direction === 'A' && station.sens !== 'austerlitz-only') directionA.push(item);
      if (direction === 'B' && station.sens !== 'boulogne-only') directionB.push(item);
    }
    res.set('Cache-Control', 'no-store');
    res.json({
      station: slug, source: 'PRIM_NAVITIA_LIVE',
      directionA: directionA.slice(0, 2), directionB: directionB.slice(0, 2),
      desserte: { directionA: station.sens !== 'austerlitz-only', directionB: station.sens !== 'boulogne-only' },
      updatedAt: result.updatedAt, stale: result.stale
    });
  } catch (error) {
    console.error('Erreur /api/station :', error);
    sendApiError(res, error);
  }
});

app.get('/api/trafic', async (_req, res) => {
  const apiKey = process.env.PRIM_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Clé PRIM_API_KEY manquante.' });
  try {
    const url = `${API_BASE}/lines/${encodeURIComponent(LINE_ID)}/line_reports`;
    const result = await fetchNavitiaJson('traffic:line-10', url, apiKey, CACHE_TTL.traffic);
    const disruptions = result.data.disruptions || [];
    const active = disruptions.filter(item => item.status === 'active');
    const perturbations = active.map(item => ({
      titre: item.messages?.find(message => message?.text)?.text || 'Perturbation en cours sur la Ligne 10.'
    }));
    res.set('Cache-Control', 'no-store');
    res.json({
      ligne: 'M10', etat: perturbations.length ? 'perturbe' : 'normal',
      perturbations, updatedAt: result.updatedAt, stale: result.stale
    });
  } catch (error) {
    console.error('Erreur /api/trafic :', error);
    sendApiError(res, error);
  }
});

app.get('/api/correspondances', async (req, res) => {
  const slug = String(req.query.slug || 'boulogne-pont-de-saint-cloud');
  const station = STATION_BY_SLUG.get(slug);
  if (!station) return res.status(404).json({ error: `Station inconnue : ${slug}` });
  const apiKey = process.env.PRIM_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Clé PRIM_API_KEY manquante.' });
  try {
    const url = `${API_BASE}/stop_areas/${encodeURIComponent(station.stopAreaId)}/lines?count=50`;
    const result = await fetchNavitiaJson(`correspondances:${slug}`, url, apiKey, CACHE_TTL.correspondances);
    const metro = [];
    const bus = [];
    const seen = new Set();
    for (const line of result.data.lines || []) {
      const mode = (line.physical_modes?.[0]?.id || '').toLowerCase();
      const code = line.code;
      const key = `${mode}-${code}`;
      if (!code || code === '10' || seen.has(key)) continue;
      seen.add(key);
      const item = {
        num: code,
        bg: line.color ? `#${line.color}` : '#6ec4e8',
        color: line.text_color ? `#${line.text_color}` : '#060e1d'
      };
      if (mode.includes('metro')) metro.push(item);
      else if (mode.includes('bus')) bus.push(item);
    }
    res.set('Cache-Control', 'no-store');
    res.json({ metro, bus: bus.slice(0, 9), updatedAt: result.updatedAt, stale: result.stale });
  } catch (error) {
    console.error('Erreur /api/correspondances :', error);
    sendApiError(res, error);
  }
});

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => console.log(`Serveur lancé sur http://localhost:${PORT}`));
}

export default app;
