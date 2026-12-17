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
  'jussieu': 'STIF:StopArea:SP:46348:',
  'odeon': 'STIF:StopArea:SP:47066:',
  'gare-d-austerlitz': 'STIF:StopArea:SP:47879:',
  'boulogne-pont-de-saint-cloud': 'STIF:StopArea:SP:46214:'
};

function calculerMinutes(isoTime) {
  if (!isoTime) return '--';
  const diffMs = new Date(isoTime) - new Date();
  const min = Math.round(diffMs / 60000);
  if (min <= 0) return 'À quai';
  return `${min} min`;
}

// Endpoint appelé par ton front : GET /api/station?slug=jussieu
app.get('/api/station', async (req, res) => {
  const slug = req.query.slug || 'jussieu';
  const monitoringRef = STOP_IDS[slug];

  if (!monitoringRef || !process.env.PRIM_API_KEY) {
    return res.status(400).json({
      error: 'Clé PRIM_API_KEY manquante dans .env ou slug non mappé',
      slug
    });
  }

  const url = `https://prim.iledefrance-mobilites.fr/marketplace/stop-monitoring?MonitoringRef=${encodeURIComponent(monitoringRef)}`;

  try {
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'apikey': process.env.PRIM_API_KEY
      }
    });

    if (!response.ok) {
      throw new Error(`Erreur PRIM HTTP ${response.status}`);
    }

    const data = await response.json();
    const visites = data?.Siri?.ServiceDelivery?.StopMonitoringDelivery?.[0]?.MonitoredStopVisit || [];

    const passagesLigne10 = visites.filter(v =>
      v.MonitoredVehicleJourney?.LineRef?.value?.includes('C01380')
    );

    const directionA = [];
    const directionB = [];

    passagesLigne10.forEach(visit => {
      const journey = visit.MonitoredVehicleJourney;
      const dest = journey?.DestinationName?.[0]?.value || '';
      const heureAttendue = journey?.MonitoredCall?.ExpectedDepartureTime || journey?.MonitoredCall?.ExpectedArrivalTime;
      const item = {
        destination: dest,
        attente: calculerMinutes(heureAttendue)
      };

      if (dest.toLowerCase().includes('boulogne')) {
        directionA.push(item);
      } else {
        directionB.push(item);
      }
    });

    res.json({
      station: slug,
      source: 'PRIM_LIVE',
      directionA: directionA.slice(0, 2),
      directionB: directionB.slice(0, 2),
      trafic: {
        perturbe: false,
        titre: 'Trafic normal',
        detail: 'Données temps réel PRIM actives.'
      }
    });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Serveur lancé sur http://localhost:${PORT}`);
});