import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  desserte, minutesUntil, estPerturbationTrafic, titrePerturbation, classerCorrespondances, LINE_ID
} from '../lib/ligne10.js';

const STATIONS = JSON.parse(readFileSync(new URL('../data/stations-ligne-10.json', import.meta.url), 'utf8'));
const station = slug => STATIONS.find(s => s.slug === slug);

test('une station à sens unique n’est proposée que dans le sens desservi', () => {
  assert.deepEqual(desserte(station('michel-ange-molitor')), { directionA: false, directionB: true });
  assert.deepEqual(desserte(station('chardon-lagache')), { directionA: false, directionB: true });
  assert.deepEqual(desserte(station('michel-ange-auteuil')), { directionA: true, directionB: false });
  assert.deepEqual(desserte(station('odeon')), { directionA: true, directionB: true });
});

test('un terminus n’est pas proposé dans le sens où il est l’arrivée', () => {
  assert.deepEqual(desserte(station('boulogne-pont-de-saint-cloud')), { directionA: false, directionB: true });
  assert.deepEqual(desserte(station('gare-d-austerlitz')), { directionA: true, directionB: false });
});

test('la liste des stations du navigateur correspond à celle du serveur', () => {
  const source = readFileSync(new URL('../public/js/stations.js', import.meta.url), 'utf8');
  const navigateur = new Function(`${source}; return STATIONS_LIGNE_10;`)();
  assert.deepEqual(
    navigateur.map(s => [s.slug, s.sens]),
    STATIONS.map(s => [s.slug, s.sens])
  );
});

test('minutes : à quai sous 30 secondes, jamais un métro déjà parti', () => {
  const now = Date.UTC(2026, 11, 20, 14, 0, 0); // 15:00:00 à Paris (hiver)
  assert.equal(minutesUntil('20261220T150500', now), '5 min');
  assert.equal(minutesUntil('20261220T150040', now), '1 min');
  assert.equal(minutesUntil('20261220T150020', now), 'À quai');
  assert.equal(minutesUntil('20261220T145800', now), null);
  assert.equal(minutesUntil('', now), null);
  // Heure d'été : 15:05 à Paris = 13:05 UTC.
  assert.equal(minutesUntil('20260701T150500', Date.UTC(2026, 6, 1, 13, 0, 0)), '5 min');
});

test('trafic : une panne d’ascenseur ou une autre ligne ne rend pas la ligne 10 perturbée', () => {
  const ligne10 = [{ pt_object: { id: LINE_ID, embedded_type: 'line' } }];
  const retard = { status: 'active', severity: { effect: 'SIGNIFICANT_DELAYS' }, impacted_objects: ligne10,
    messages: [{ text: '<p>Trafic ralenti</p>', channel: { types: ['web'] } }, { text: 'Métro 10 : trafic ralenti', channel: { types: ['title'] } }] };
  assert.equal(estPerturbationTrafic(retard), true);
  assert.equal(titrePerturbation(retard), 'Métro 10 : trafic ralenti');
  assert.equal(estPerturbationTrafic({ ...retard, status: 'future' }), false);
  assert.equal(estPerturbationTrafic({ ...retard, severity: { effect: 'OTHER_EFFECT' } }), false);
  assert.equal(estPerturbationTrafic({ ...retard, messages: [{ text: "Panne d'un ascenseur" }] }), false);
  assert.equal(estPerturbationTrafic({ ...retard,
    impacted_objects: [{ pt_object: { id: 'line:IDFM:C01727', embedded_type: 'line' } }] }), false);
});

test('correspondances : RER affichés, ligne 10 et bus de nuit écartés le jour', () => {
  const lines = [
    { id: LINE_ID, code: '10', physical_modes: [{ id: 'physical_mode:Metro' }] },
    { id: 'l4', code: '4', physical_modes: [{ id: 'physical_mode:Metro' }], color: 'A0006E', text_color: 'FFFFFF' },
    { id: 'lc', code: 'C', physical_modes: [{ id: 'physical_mode:RapidTransit' }] },
    { id: 'b63', code: '63', physical_modes: [{ id: 'physical_mode:Bus' }] },
    { id: 'b63bis', code: '63', physical_modes: [{ id: 'physical_mode:Bus' }] },
    { id: 'n12', code: 'N12', physical_modes: [{ id: 'physical_mode:Bus' }] }
  ];
  const jour = classerCorrespondances(lines);
  assert.deepEqual(jour.metro.map(l => l.num), ['4']);
  assert.deepEqual(jour.rer.map(l => l.num), ['C']);
  assert.deepEqual(jour.bus.map(l => l.num), ['63']);
  assert.deepEqual(classerCorrespondances(lines, { nuit: true }).bus.map(l => l.num), ['63', 'N12']);
});
