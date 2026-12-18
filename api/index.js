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

// Table de correspondance entre tes slugs et les vrais identifiants IDFM (Navitia v2)
const STOP_IDS = {
  // ↓ Remplace ces 4 lignes avec les 4 premières du haut de ton terminal si besoin :
  'boulogne-pont-de-saint-cloud': 'STIF:StopArea:SP:46214:',
  'boulogne-jean-jaures': 'STIF:StopArea:SP:46215:',
  'avenue-emile-zola': 'STIF:StopArea:SP:46388:',
  'cardinal-lemoine': 'STIF:StopArea:SP:46351:',

  // ↓ Les 19 vrais identifiants Navitia officiels confirmés :
  'porte-d-auteuil': 'stop_area:IDFM:71169',
  'michel-ange-molitor': 'stop_area:IDFM:73658',
  'chardon-lagache': 'stop_area:IDFM:71141',
  'mirabeau': 'stop_area:IDFM:71162',
  'michel-ange-auteuil': 'stop_area:IDFM:71206',
  'eglise-d-auteuil': 'stop_area:IDFM:71166',
  'javel-andre-citroen': 'stop_area:IDFM:71150',
  'charles-michels': 'stop_area:IDFM:71156',
  'la-motte-picquet-grenelle': 'stop_area:IDFM:71199',
  'segur': 'stop_area:IDFM:71157',
  'duroc': 'stop_area:IDFM:71159',
  'vaneau': 'stop_area:IDFM:71170',
  'sevres-babylone': 'stop_area:IDFM:71203',
  'mabillon': 'stop_area:IDFM:73639',
  'odeon': 'stop_area:IDFM:73618',
  'cluny-la-sorbonne': 'stop_area:IDFM:73619',
  'maubert-mutualite': 'stop_area:IDFM:71190',
  'jussieu': 'stop_area:IDFM:71148',
  'gare-d-austerlitz': 'stop_area:IDFM:71135'
};

// Convertit 'stop_area:IDFM:71141' ou 'STIF:StopArea:SP:47066:' en 'stop_area:IDFM:...' pour Navitia v2
function getNavitiaStopAreaId(slug) {
  const rawId = STOP_IDS[slug];
  if (!rawId) return null;
  const match = rawId.match(/(\d+)/);
  return match ? `stop_area:IDFM:${match[1]}` : null;
}

function calculerMinutes(isoTime) {
  if (!isoTime) return '--';
  const diffMs = new Date(isoTime) - new Date();
  const min = Math.round(diffMs / 60000);
  if (min <= 0) return 'À quai';
  return `${min} min`;
}

// 1. Passages en temps réel via Navitia v2 (sans appel /places) : GET /api/station?slug=odeon
app.get('/api/station', async (req, res) => {
  const slug = req.query.slug || 'jussieu';
  const apiKey = process.env.PRIM_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'Clé PRIM_API_KEY manquante.' });
  }

  const stopAreaId = getNavitiaStopAreaId(slug);
  if (!stopAreaId) {
    return res.status(404).json({ error: `Station inconnue : ${slug}` });
  }

  try {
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
        isoTime = `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}T${rawDate.slice(9, 11)}:${rawDate.slice(11, 13)}:${rawDate.slice(13, 15)}+01:00`;
      }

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

// 2. État du trafic Ligne 10 via Navitia v2 line_reports : GET /api/trafic
app.get('/api/trafic', async (req, res) => {
  const apiKey = process.env.PRIM_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Clé PRIM_API_KEY manquante.' });
  }

  try {
    const url = 'https://prim.iledefrance-mobilites.fr/marketplace/v2/navitia/lines/line%3AIDFM%3AC01380/line_reports';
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
    const disruptions = data.disruptions || [];
    const actives = disruptions.filter(d => d.status === 'active');

    const perturbations = actives.map(d => ({
      titre: d.messages?.[0]?.text || 'Perturbation en cours sur la Ligne 10.'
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

// 3. Correspondances (Métro / Bus) via Navitia v2 (sans appel /places) : GET /api/correspondances?slug=odeon
app.get('/api/correspondances', async (req, res) => {
  const slug = req.query.slug || 'boulogne-pont-de-saint-cloud';
  const apiKey = process.env.PRIM_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'Clé PRIM_API_KEY manquante.' });
  }

  const stopAreaId = getNavitiaStopAreaId(slug);
  if (!stopAreaId) {
    return res.json({ metro: [], bus: [] });
  }

  try {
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