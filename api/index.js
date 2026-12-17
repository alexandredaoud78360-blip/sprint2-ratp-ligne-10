import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Sert directement tes fichiers HTML/CSS/JS du dossier public/
app.use(express.static(path.join(__dirname, '../public')));

// Table de correspondance entre tes slugs et les identifiants IDFM (MonitoringRef)
const STOP_IDS = {
  'boulogne-pont-de-saint-cloud': 'STIF:StopArea:SP:46214:',
  'boulogne-jean-jaures': 'STIF:StopArea:SP:46215:',
  'porte-d-auteuil': 'STIF:StopArea:SP:46380:',
  'michel-ange-molitor': 'STIF:StopArea:SP:46381:',
  'chardon-lagache': 'STIF:StopArea:SP:46382:',
  'mirabeau': 'STIF:StopArea:SP:46383:',
  'michel-ange-auteuil': 'STIF:StopArea:SP:46384:',
  'eglise-d-auteuil': 'STIF:StopArea:SP:46385:',
  'javel-andre-citroen': 'STIF:StopArea:SP:46386:',
  'charles-michels': 'STIF:StopArea:SP:46387:',
  'avenue-emile-zola': 'STIF:StopArea:SP:46388:',
  'la-motte-picquet-grenelle': 'STIF:StopArea:SP:46389:',
  'segur': 'STIF:StopArea:SP:46390:',
  'duroc': 'STIF:StopArea:SP:46391:',
  'vaneau': 'STIF:StopArea:SP:46392:',
  'sevres-babylone': 'STIF:StopArea:SP:46393:',
  'mabillon': 'STIF:StopArea:SP:46394:',
  'odeon': 'STIF:StopArea:SP:47066:',
  'cluny-la-sorbonne': 'STIF:StopArea:SP:46349:',
  'maubert-mutualite': 'STIF:StopArea:SP:46350:',
  'cardinal-lemoine': 'STIF:StopArea:SP:46351:',
  'jussieu': 'STIF:StopArea:SP:46348:',
  'gare-d-austerlitz': 'STIF:StopArea:SP:47879:'
};

function calculerMinutes(isoTime) {
  if (!isoTime) return '--';
  const diffMs = new Date(isoTime) - new Date();
  const min = Math.round(diffMs / 60000);
  if (min <= 0) return 'À quai';
  return `${min} min`;
}

// 1. Passages en temps réel : GET /api/station?slug=jussieu
// 1. Passages en temps réel via Navitia v2 : GET /api/station?slug=michel-ange-molitor
app.get('/api/station', async (req, res) => {
  const slug = req.query.slug || 'jussieu';
  const apiKey = process.env.PRIM_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'Clé PRIM_API_KEY manquante.' });
  }

  try {
    // 1. On trouve le vrai identifiant officiel de la station (stop_area)
    const query = encodeURIComponent(slug.replace(/-/g, ' '));
    const urlPlaces = `https://prim.iledefrance-mobilites.fr/marketplace/v2/navitia/places?q=${query}&type[]=stop_area&count=1`;
    const resPlaces = await fetch(urlPlaces, { headers: { apikey: apiKey } });
    if (!resPlaces.ok) throw new Error(`Erreur Navitia places HTTP ${resPlaces.status}`);
    const dataPlaces = await resPlaces.json();

    const stopAreaId = dataPlaces?.places?.[0]?.stop_area?.id;
    if (!stopAreaId) {
      throw new Error(`Station introuvable dans Navitia : ${slug}`);
    }

    // 2. On récupère les prochains départs temps réel de la Ligne 10 (C01380)
    const urlDepartures = `https://prim.iledefrance-mobilites.fr/marketplace/v2/navitia/stop_areas/${encodeURIComponent(stopAreaId)}/lines/line%3AIDFM%3AC01380/departures?count=10`;
    const resDep = await fetch(urlDepartures, { headers: { apikey: apiKey } });
    if (!resDep.ok) throw new Error(`Erreur Navitia departures HTTP ${resDep.status}`);
    const dataDep = await resDep.json();

    const directionA = [];
    const directionB = [];

    (dataDep.departures || []).forEach(dep => {
      const dest = dep?.display_informations?.direction || '';
      const rawDate = dep?.stop_date_time?.departure_date_time; // format YYYYMMDDTHHMMSS
      let isoTime = null;
      if (rawDate && rawDate.length >= 15) {
        isoTime = `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}T${rawDate.slice(9, 11)}:${rawDate.slice(11, 13)}:${rawDate.slice(13, 15)}`;
       isoTime = `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}T${rawDate.slice(9, 11)}:${rawDate.slice(11, 13)}:${rawDate.slice(13, 15)}+01:00`;}

      const item = {
        destination: dest,
        attente: calculerMinutes(isoTime)
      };

      if (dest.toLowerCase().includes('boulogne')) {
        directionA.push(item);
      } else {
        directionB.push(item);
      }
    });

    res.json({
      station: slug,
      source: 'PRIM_NAVITIA_LIVE',
      directionA: directionA.slice(0, 2),
      directionB: directionB.slice(0, 2),
      trafic: {
        perturbe: false,
        titre: 'Trafic normal',
        detail: 'Données temps réel PRIM actives.'
      }
    });
  } catch (err) {
    console.error('Erreur /api/station :', err);
    res.status(502).json({ error: err.message });
  }
});

// 2. État du trafic Ligne 10 : GET /api/trafic
app.get('/api/trafic', async (req, res) => {
  const apiKey = process.env.PRIM_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Clé PRIM_API_KEY manquante.' });
  }

  try {
    const url = 'https://prim.iledefrance-mobilites.fr/marketplace/general-message?LineRef=STIF%3ALine%3A%3AC01380%3A';
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'apikey': apiKey
      }
    });

    if (!response.ok) {
      throw new Error(`Erreur PRIM trafic HTTP ${response.status}`);
    }

    const data = await response.json();
    const infos = data?.Siri?.ServiceDelivery?.GeneralMessageDelivery?.[0]?.InfoMessage || [];

    const perturbations = infos.map(info => ({
      titre: info?.Content?.Message?.[0]?.MessageText?.value || 'Perturbation en cours sur la Ligne 10.'
    }));

    res.json({
      ligne: 'M10',
      etat: perturbations.length > 0 ? 'perturbe' : 'normal',
      perturbations
    });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// 3. Correspondances (Métro / Bus) via Navitia v2 : GET /api/correspondances?slug=odeon
app.get('/api/correspondances', async (req, res) => {
  const slug = req.query.slug || 'boulogne-pont-de-saint-cloud';
  const apiKey = process.env.PRIM_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'Clé PRIM_API_KEY manquante.' });
  }

  try {
    const query = encodeURIComponent(slug.replace(/-/g, ' '));
    const urlPlaces = `https://prim.iledefrance-mobilites.fr/marketplace/v2/navitia/places?q=${query}&type[]=stop_area&count=1`;

    const resPlaces = await fetch(urlPlaces, { headers: { apikey: apiKey } });
    if (!resPlaces.ok) throw new Error('Erreur recherche station Navitia');
    const dataPlaces = await resPlaces.json();

    const stopAreaId = dataPlaces?.places?.[0]?.stop_area?.id;
    if (!stopAreaId) {
      return res.json({ metro: [], bus: [] });
    }

    const urlLines = `https://prim.iledefrance-mobilites.fr/marketplace/v2/navitia/stop_areas/${encodeURIComponent(stopAreaId)}/lines?count=50`;
    const resLines = await fetch(urlLines, { headers: { apikey: apiKey } });
    if (!resLines.ok) throw new Error('Erreur récupération lignes Navitia');
    const dataLines = await resLines.json();

    const metro = [];
    const bus = [];
    const dejaVu = new Set();

    (dataLines.lines || []).forEach(ligne => {
      const mode = (ligne.physical_modes?.[0]?.id || '').toLowerCase();
      const code = ligne.code;
      const bg = ligne.color ? `#${ligne.color}` : '#6ec4e8';
      const color = ligne.text_color ? `#${ligne.text_color}` : '#060e1d';

      if (!code || code === '10' || dejaVu.has(`${mode}-${code}`)) return;
      dejaVu.add(`${mode}-${code}`);

      if (mode.includes('metro')) {
        metro.push({ num: code, bg, color });
      } else if (mode.includes('bus')) {
        bus.push({ num: code, bg, color });
      }
    });

    res.json({ metro, bus: bus.slice(0, 9) });
  } catch (err) {
    console.error('Erreur /api/correspondances :', err);
    res.status(500).json({ error: 'Impossible de charger les correspondances.' });
  }
});

// En local on démarre le serveur, sur Vercel on exporte l'app
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`Serveur lancé sur http://localhost:${PORT}`);
  });
}

export default app;