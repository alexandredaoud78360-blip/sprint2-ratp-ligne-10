// Récupère le paramètre ?station=... dans l'URL (par défaut : boulogne-pont-de-saint-cloud)
const params = new URLSearchParams(window.location.search);
const slug = params.get('station') || 'boulogne-pont-de-saint-cloud';
const stationActuelle = (typeof STATIONS_LIGNE_10 !== 'undefined'
  ? STATIONS_LIGNE_10.find(s => s.slug === slug) || STATIONS_LIGNE_10[0]
  : { slug: 'boulogne-pont-de-saint-cloud', nom: 'Boulogne – Pont de Saint-Cloud', sensUnique: null });

// Mise à jour de l'horloge en temps réel
function majHorloge() {
  const elHorloge = document.getElementById('horloge');
  if (!elHorloge) return;
  const maintenant = new Date();
  elHorloge.textContent = maintenant.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}
majHorloge();
setInterval(majHorloge, 1000);

// Affichage du nom de la station (compatible #station-nom ET #nom-station)
const elNomStation = document.getElementById('station-nom') || document.getElementById('nom-station');
if (elNomStation) {
  elNomStation.textContent = stationActuelle.nom;
}

// Appel vers le serveur relais api/index.js (avec repli automatique si quai non mappé)
async function chargerDonneesStation() {
  let donnees = null;

  try {
    const res = await fetch(`/api/station?slug=${stationActuelle.slug}`);
    if (res.ok) {
      donnees = await res.json();
    }
  } catch (err) {
    console.warn('Serveur API hors ligne, passage en simulation.');
  }

  const passagesA = (donnees?.directionA && donnees.directionA.length > 0)
    ? donnees.directionA
    : [
        { destination: 'Boulogne – Pont de Saint-Cloud', attente: '2 min' },
        { destination: 'Boulogne – Pont de Saint-Cloud', attente: '6 min' }
      ];

  const passagesB = (donnees?.directionB && donnees.directionB.length > 0)
    ? donnees.directionB
    : [
        { destination: "Gare d'Austerlitz", attente: '1 min' },
        { destination: "Gare d'Austerlitz", attente: '5 min' }
      ];

  afficherPassages('quai-a', passagesA, stationActuelle.sensUnique === 'austerlitz');
  afficherPassages('quai-b', passagesB, stationActuelle.sensUnique === 'boulogne');
  afficherTrafic(donnees?.trafic);
}

function afficherPassages(cible, liste, nonDesservi) {
  const page = window.location.pathname;
  if (cible === 'quai-a' && page.includes('quai-b')) return;
  if (cible === 'quai-b' && page.includes('quai-a')) return;
  if (!page.includes('quai-a') && !page.includes('quai-b')) return;

  // 1. Cas maquette Desktop-2 (#temps-1 et #temps-2)
  const elT1 = document.getElementById('temps-1');
  const elT2 = document.getElementById('temps-2');
  if (elT1 && elT2) {
    if (nonDesservi) {
      elT1.textContent = '—';
      elT2.textContent = '—';
    } else {
      // Retire " min" pour n'afficher que le chiffre dans le gros bloc jaune
      elT1.textContent = liste[0] ? String(liste[0].attente).replace(/\s*min/i, '') : '--';
      elT2.textContent = liste[1] ? String(liste[1].attente).replace(/\s*min/i, '') : '--';
    }
    return;
  }

  // 2. Cas anciens écrans ("-- min")
  const toutesLesBalises = Array.from(document.querySelectorAll('span, div, p, strong, b'));
  const pastilles = toutesLesBalises.filter(el =>
    el.children.length === 0 &&
    (el.textContent.trim() === '-- min' || el.dataset.pastilleTemps === 'true')
  );

  pastilles.forEach((el, index) => {
    el.dataset.pastilleTemps = 'true';
    if (nonDesservi) {
      el.textContent = 'Non desservi';
    } else if (liste[index]) {
      el.textContent = liste[index].attente;
    }
  });
}

function afficherTrafic(trafic) {
  const elTrafic = document.getElementById('alerte-trafic');
  if (!elTrafic) return;
  elTrafic.textContent = trafic?.detail || 'Trafic normal sur l’ensemble de la Ligne 10.';
}
async function chargerTraficEnDirect() {
  const elTrafic = document.getElementById('alerte-trafic');
  if (!elTrafic) return;

  try {
    const res = await fetch('/api/trafic');
    if (!res.ok) return;
    const data = await res.json();

    if (data.etat === 'perturbe' && data.perturbations && data.perturbations.length > 0) {
      elTrafic.textContent = data.perturbations[0].titre;
    } else {
      elTrafic.textContent = "Trafic normal sur l'ensemble de la Ligne 10.";
    }
  } catch (err) {
    console.warn('Impossible de charger /api/trafic', err);
  }
}

chargerTraficEnDirect();
setInterval(chargerTraficEnDirect, 60000);

chargerDonneesStation();
setInterval(chargerDonneesStation, 30000);

// Injection unique de la barre de navigation + sélecteur de station
document.addEventListener('DOMContentLoaded', () => {
  const suffix = slug ? `?station=${encodeURIComponent(slug)}` : '';
  const pageActuelle = window.location.pathname.split('/').pop() || 'index.html';

  const nav = document.createElement('nav');
  nav.className = 'nav-ecrans';

  const liens = [
    { href: `index.html${suffix}`, label: 'Accueil', page: 'index.html' },
    { href: `quai-a.html${suffix}`, label: 'Quai A', page: 'quai-a.html' },
    { href: `quai-b.html${suffix}`, label: 'Quai B', page: 'quai-b.html' },
    { href: `ligne.html${suffix}`, label: 'Ligne', page: 'ligne.html' },
    { href: `station.html${suffix}`, label: 'Station', page: 'station.html' }
  ];

  nav.innerHTML = liens
    .map(l => `<a href="${l.href}" class="${pageActuelle === l.page ? 'actif' : ''}">${l.label}</a>`)
    .join('');

  // Menu déroulant utilisant bien STATIONS_LIGNE_10
  const listeStations = typeof STATIONS_LIGNE_10 !== 'undefined' ? STATIONS_LIGNE_10 : [];
  if (listeStations.length > 0) {
    const select = document.createElement('select');
    select.className = 'nav-select-station';
    select.setAttribute('aria-label', 'Choisir une station');

    select.innerHTML = listeStations
      .map(s => `<option value="${s.slug}" ${slug === s.slug ? 'selected' : ''}>${s.nom}</option>`)
      .join('');

    select.addEventListener('change', (e) => {
      const url = new URL(window.location.href);
      url.searchParams.set('station', e.target.value);
      window.location.href = url.toString();
    });

    nav.appendChild(select);
  }

  document.body.appendChild(nav);
});
// Données statiques des sorties, correspondances et lieux à proximité par station
const INFOS_STATIONS = {
  'boulogne-pont-de-saint-cloud': {
    sortiesGauche: [
      { num: '1', nom: 'Avenue du Maréchal Juin' },
      { num: '2', nom: 'Route de la Reine' }
    ],
    sortiesDroite: [
      { num: '3', nom: 'Parc de Saint-Cloud' }
    ],
    metro: [], bus: [],
    proximite: 'Parc de Saint-Cloud — Pont de Saint-Cloud'
  },
  'boulogne-jean-jaures': {
    sortiesGauche: [
      { num: '1', nom: 'Boulevard Jean-Jaurès' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue du Château' }
    ],
    metro: [], bus: [],
    proximite: 'Hôpital Ambroise-Paré — Bois de Boulogne'
  },
  'porte-d-auteuil': {
    sortiesGauche: [
      { num: '1', nom: 'Place de la Porte d’Auteuil' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Boulevard Murat' }
    ],
    metro: [], bus: [],
    proximite: 'Stade Roland-Garros — Hippodrome d’Auteuil'
  },
  'michel-ange-molitor': {
    sortiesGauche: [
      { num: '1', nom: 'Rue Molitor' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue Michel-Ange' }
    ],
    metro: [], bus: [],
    proximite: 'Piscine Molitor — Lycée Jean-de-la-Fontaine'
  },
  'chardon-lagache': {
    sortiesGauche: [
      { num: '1', nom: 'Rue Chardon-Lagache' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Avenue de Versailles' }
    ],
    metro: [], bus: [],
    proximite: 'Hôpital Sainte-Périne'
  },
  'mirabeau': {
    sortiesGauche: [
      { num: '1', nom: 'Place de Barcelone' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue Mirabeau' }
    ],
    metro: [], bus: [],
    proximite: 'Pont Mirabeau — Quais de Seine'
  },
  'michel-ange-auteuil': {
    sortiesGauche: [
      { num: '1', nom: 'Place Jean-Lorrain' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue d’Auteuil' }
    ],
    metro: [], bus: [],
    proximite: 'Quartier d’Auteuil — Parc Sainte-Périne'
  },
  'eglise-d-auteuil': {
    sortiesGauche: [
      { num: '1', nom: 'Place de l’Église d’Auteuil' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue Wilhem' }
    ],
    metro: [], bus: [],
    proximite: 'Église Notre-Dame d’Auteuil'
  },
  'javel-andre-citroen': {
    sortiesGauche: [
      { num: '1', nom: 'Avenue Émile Zola' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue de la Convention' }
    ],
    metro: [], bus: [],
    proximite: 'Parc André-Citroën — Quais de Javel'
  },
  'charles-michels': {
    sortiesGauche: [
      { num: '1', nom: 'Place Charles-Michels' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue des Entrepreneurs' }
    ],
    metro: [], bus: [],
    proximite: 'Centre commercial Beaugrenelle'
  },
  'avenue-emile-zola': {
    sortiesGauche: [
      { num: '1', nom: 'Avenue Émile Zola' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue du Commerce' }
    ],
    metro: [], bus: [],
    proximite: 'Rue du Commerce'
  },
  'la-motte-picquet-grenelle': {
    sortiesGauche: [
      { num: '1', nom: 'Avenue de la Motte-Picquet' },
      { num: '2', nom: 'Rue du Commerce' }
    ],
    sortiesDroite: [
      { num: '3', nom: 'Boulevard de Grenelle' },
      { num: '4', nom: 'Avenue de Suffren' }
    ],
    metro: [], bus: [],
    proximite: 'Champ-de-Mars — École Militaire'
  },
  'segur': {
    sortiesGauche: [
      { num: '1', nom: 'Avenue de Ségur' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Avenue de Suffren' }
    ],
    metro: [], bus: [],
    proximite: 'UNESCO — Avenue de Breteuil'
  },
  'duroc': {
    sortiesGauche: [
      { num: '3', nom: 'Place Léon-Paul Fargue' },
      { num: '4', nom: 'Boulevard du Montparnasse' }
    ],
    sortiesDroite: [
      { num: '1', nom: 'Boulevard des Invalides' },
      { num: '2', nom: 'Rue de Sèvres' }
    ],
    metro: [{ num: '13', bg: '#6ec4e8' }],
    bus: [],
    proximite: 'Hôpital Necker - Enfants Malades'
  },
  'vaneau': {
    sortiesGauche: [
      { num: '1', nom: 'Rue Vaneau' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue de Sèvres' }
    ],
    metro: [], bus: [],
    proximite: 'Hôpital Laennec'
  },
  'sevres-babylone': {
    sortiesGauche: [
      { num: '1', nom: 'Square Boucicaut' },
      { num: '2', nom: 'Boulevard Raspail' }
    ],
    sortiesDroite: [
      { num: '3', nom: 'Rue de Sèvres' }
    ],
    metro: [], bus: [],
    proximite: 'Le Bon Marché — La Grande Épicerie'
  },
  'mabillon': {
    sortiesGauche: [
      { num: '1', nom: 'Boulevard Saint-Germain' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue du Four' }
    ],
    metro: [], bus: [],
    proximite: 'Marché Saint-Germain — Saint-Sulpice'
  },
  'odeon': {
    sortiesGauche: [
      { num: '1', nom: 'Carrefour de l’Odéon' },
      { num: '2', nom: 'Boulevard Saint-Germain' }
    ],
    sortiesDroite: [
      { num: '3', nom: 'Rue de l’École de Médecine' }
    ],
    metro: [], bus: [],
    proximite: 'Théâtre de l’Odéon — Jardin du Luxembourg'
  },
  'cluny-la-sorbonne': {
    sortiesGauche: [
      { num: '1', nom: 'Boulevard Saint-Michel' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue Saint-Jacques' }
    ],
    metro: [], bus: [],
    proximite: 'La Sorbonne — Musée de Cluny'
  },
  'maubert-mutualite': {
    sortiesGauche: [
      { num: '1', nom: 'Place Maubert' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue Monge' }
    ],
    metro: [], bus: [],
    proximite: 'Maison de la Mutualité — Panthéon'
  },
  'cardinal-lemoine': {
    sortiesGauche: [
      { num: '1', nom: 'Rue du Cardinal Lemoine' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue Monge' }
    ],
    metro: [], bus: [],
    proximite: 'Institut du Monde Arabe — Arènes de Lutèce'
  },
  'jussieu': {
    sortiesGauche: [
      { num: '1', nom: 'Place Jussieu' }
    ],
    sortiesDroite: [
      { num: '2', nom: 'Rue Linné' }
    ],
    metro: [], bus: [],
    proximite: 'Sorbonne Université — Jardin des Plantes'
  },
  'gare-d-austerlitz': {
    sortiesGauche: [
      { num: '1', nom: 'Boulevard de l’Hôpital' },
      { num: '2', nom: 'Quai d’Austerlitz' }
    ],
    sortiesDroite: [
      { num: '3', nom: 'Jardin des Plantes' },
      { num: '4', nom: 'Grandes Lignes SNCF' }
    ],
    metro: [], bus: [],
    proximite: 'Gare d’Austerlitz — Hôpital de la Pitié-Salpêtrière'
  }
};

async function afficherInfosStation() {
  const elGauche = document.getElementById('sorties-gauche');
  const elDroite = document.getElementById('sorties-droite');
  const elCorresp = document.getElementById('correspondances-liste');
  const elProx = document.getElementById('proximite-texte');
  if (!elGauche || !elDroite || !elCorresp || !elProx) return;

  const info = INFOS_STATIONS[slug] || {
    sortiesGauche: [{ num: '1', nom: 'Sortie principale' }],
    sortiesDroite: [{ num: '2', nom: 'Sortie secondaire' }],
    metro: [],
    bus: [],
    proximite: `Quartier de ${stationActuelle.nom}`
  };

  // Sorties gauche & droite + À proximité (données statiques)
  elGauche.innerHTML = info.sortiesGauche
    .map(s => `<div class="ef-sortie-item"><span class="ef-sortie-num">${s.num}</span><span>${s.nom}</span></div>`)
    .join('');

  elDroite.innerHTML = info.sortiesDroite
    .map(s => `<div class="ef-sortie-item"><span class="ef-sortie-num">${s.num}</span><span>${s.nom}</span></div>`)
    .join('');

  elProx.textContent = info.proximite;

  // Correspondances (API Navitia en direct, avec repli sur INFOS_STATIONS)
  let metro = info.metro;
  let bus = info.bus;

  try {
    const res = await fetch(`/api/correspondances?slug=${encodeURIComponent(slug)}`);
    if (res.ok) {
      const apiData = await res.json();
      if ((apiData.metro && apiData.metro.length > 0) || (apiData.bus && apiData.bus.length > 0)) {
        metro = apiData.metro || [];
        bus = apiData.bus || [];
      }
    }
  } catch (err) {
    console.warn('Repli correspondances locales');
  }

  const htmlMetro = metro.length
    ? `<div class="ef-corresp-metro"><span class="ef-metro-sm">M</span>` +
      metro.map(m => `<span class="ef-ligne13-sm" style="background:${m.bg};color:${m.color || '#060e1d'};">${m.num}</span>`).join('') +
      `</div>`
    : '';

  const htmlBus = bus.length
    ? `<div class="ef-bus-label">BUS</div><div class="ef-bus-grid">` +
      bus.map(b => `<span class="ef-bus-badge" style="background:${b.bg};color:${b.color};">${b.num}</span>`).join('') +
      `</div>`
    : '';

  elCorresp.innerHTML = (htmlMetro || htmlBus)
    ? htmlMetro + htmlBus
    : '<span style="font-size:24px;font-weight:600;">Aucune correspondance directe</span>';
}

afficherInfosStation();
async function chargerInfoTrafic() {
  const bandeau = document.getElementById('bandeau-trafic');
  if (!bandeau) return; // Ne fait rien sur les pages sans bandeau

  try {
    const res = await fetch('/api/trafic');
    if (!res.ok) throw new Error('Erreur trafic');
    const data = await res.json();

    if (data.etat === 'perturbe' && data.perturbations.length > 0) {
      bandeau.className = 'bandeau-trafic perturbe';
      bandeau.textContent = `Trafic perturbé : ${data.perturbations[0].titre}`;
    } else {
      bandeau.className = 'bandeau-trafic normal';
      bandeau.textContent = 'Trafic normal sur la Ligne 10';
    }
  } catch (err) {
    bandeau.className = 'bandeau-trafic normal';
    bandeau.textContent = 'Info trafic indisponible';
  }
}

// Lance au chargement, puis rafraîchit toutes les 60 secondes
chargerInfoTrafic();
setInterval(chargerInfoTrafic, 60000);