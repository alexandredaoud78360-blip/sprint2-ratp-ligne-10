// Sélection de la station à partir de l'URL.
const params = new URLSearchParams(window.location.search);
// Aperçu 3D : la page est intégrée dans un quai modélisé, sans le menu du bas.
if (params.get('embed')) document.documentElement.classList.add('embed');
const slugDemande = params.get('station') || 'boulogne-pont-de-saint-cloud';
const stationActuelle = (typeof STATIONS_LIGNE_10 !== 'undefined'
  ? STATIONS_LIGNE_10.find(station => station.slug === slugDemande) || STATIONS_LIGNE_10[0]
  : { slug: 'boulogne-pont-de-saint-cloud', nom: 'Boulogne – Pont de Saint-Cloud', sens: 'both' });
// Une station inconnue dans l'adresse retombe sur la première station de la ligne.
const slug = stationActuelle.slug;

// Quai A = vers Boulogne, Quai B = vers Gare d'Austerlitz.
// Une station n'est proposée que sur le quai qui la dessert ; le terminus d'arrivée n'a pas de départ.
const TERMINUS = { A: 'boulogne-pont-de-saint-cloud', B: 'gare-d-austerlitz' };
function estDesservie(station, quai) {
  if (!station || station.slug === TERMINUS[quai]) return false;
  return quai === 'A' ? station.sens !== 'austerlitz-only' : station.sens !== 'boulogne-only';
}

function majHorloge() {
  const element = document.getElementById('horloge');
  if (element) element.textContent = new Date().toLocaleTimeString('fr-FR', {
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
}
majHorloge();
setInterval(majHorloge, 1000);

const titreStation = document.getElementById('station-nom') || document.getElementById('nom-station');
if (titreStation) titreStation.textContent = stationActuelle.nom;

const page = window.location.pathname;
const pageQuaiA = page.includes('quai-a');
const pageQuaiB = page.includes('quai-b');
const pageQuai = pageQuaiA || pageQuaiB;
const quaiActuel = pageQuaiA ? 'A' : (pageQuaiB ? 'B' : null);

// Écran de quai ouvert pour une station que ce sens ne dessert pas : on bascule sur l'autre quai.
const mauvaisQuai = pageQuai && !estDesservie(stationActuelle, quaiActuel);
if (mauvaisQuai) {
  window.location.replace(`${pageQuaiA ? 'quai-b.html' : 'quai-a.html'}?station=${encodeURIComponent(slug)}${params.get('embed') ? '&embed=1' : ''}`);
}

// Écrit un temps d'attente : le chiffre seul suivi de "min", ou un texte ("À quai", "--") sans "min".
function ecrireTemps(element, attente) {
  const minutes = /^(\d+)\s*min$/i.exec(attente || '');
  const unite = element.closest('.ef-quai-temps-wrap')?.querySelector('.ef-quai-min');
  element.textContent = minutes ? minutes[1] : (attente || '--');
  element.classList.toggle('ef-quai-texte', !minutes && Boolean(attente) && attente !== '--');
  if (unite) unite.style.display = minutes ? '' : 'none';
}

function afficherPassages(liste, indisponible = false) {
  const premier = document.getElementById('temps-1');
  const second = document.getElementById('temps-2');
  if (premier && second) {
    // Aucun horaire de démonstration : "--" signifie qu'aucune donnée fiable n'est disponible.
    ecrireTemps(premier, indisponible ? '--' : liste[0]?.attente);
    ecrireTemps(second, indisponible ? '--' : liste[1]?.attente);
    return;
  }

  // Compatibilité avec les anciens écrans qui utilisent des pastilles "-- min".
  const pastilles = Array.from(document.querySelectorAll('span, div, p, strong, b')).filter(element =>
    element.children.length === 0 &&
    (element.textContent.trim() === '-- min' || element.dataset.pastilleTemps === 'true')
  );
  pastilles.forEach((element, index) => {
    element.dataset.pastilleTemps = 'true';
    element.textContent = indisponible ? '-- min' : (liste[index]?.attente || '-- min');
  });
}

async function chargerDonneesStation() {
  if (!pageQuai || mauvaisQuai) return;
  try {
    const response = await fetch(`/api/station?slug=${encodeURIComponent(stationActuelle.slug)}`);
    if (!response.ok) throw new Error(`API horaires HTTP ${response.status}`);
    const data = await response.json();
    afficherPassages((pageQuaiA ? data.directionA : data.directionB) || []);
  } catch (error) {
    console.warn('Horaires indisponibles :', error);
    afficherPassages([], true);
  }
}

function afficherTrafic(data, unavailable = false) {
  const bandeau = document.getElementById('bandeau-trafic');
  const alerte = document.getElementById('alerte-trafic');
  let message;
  if (unavailable) message = 'Info trafic indisponible';
  else if (data?.etat === 'perturbe' && data.perturbations?.length) {
    message = `Trafic perturbé : ${data.perturbations[0].titre}`;
  } else message = 'Trafic normal sur la Ligne 10';

  if (bandeau) {
    bandeau.className = unavailable ? 'bandeau-trafic' : (data?.etat === 'perturbe' ? 'bandeau-trafic perturbe' : 'bandeau-trafic normal');
    bandeau.textContent = message;
  }
  if (alerte) alerte.textContent = message;
}

async function chargerTrafic() {
  const bandeau = document.getElementById('bandeau-trafic');
  const alerte = document.getElementById('alerte-trafic');
  if (!bandeau && !alerte) return;
  try {
    const response = await fetch('/api/trafic');
    if (!response.ok) throw new Error(`API trafic HTTP ${response.status}`);
    afficherTrafic(await response.json());
  } catch (error) {
    console.warn('Informations trafic indisponibles :', error);
    afficherTrafic(null, true);
  }
}

if (pageQuai) {
  chargerDonneesStation();
  setInterval(chargerDonneesStation, 30_000);
}
chargerTrafic();
setInterval(chargerTrafic, 60_000);

// Barre de navigation et sélecteur de station (présentation existante conservée).
document.addEventListener('DOMContentLoaded', () => {
  const suffix = `?station=${encodeURIComponent(slug)}`;
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  const nav = document.createElement('nav');
  nav.className = 'nav-ecrans';
  const links = [
    { href: `index.html${suffix}`, label: 'Accueil', page: 'index.html' },
    estDesservie(stationActuelle, 'A') && { href: `quai-a.html${suffix}`, label: 'Quai A', page: 'quai-a.html' },
    estDesservie(stationActuelle, 'B') && { href: `quai-b.html${suffix}`, label: 'Quai B', page: 'quai-b.html' },
    { href: `ligne.html${suffix}`, label: 'Ligne', page: 'ligne.html' },
    { href: `station.html${suffix}`, label: 'Station', page: 'station.html' }
  ].filter(Boolean);
  nav.innerHTML = links.map(link =>
    `<a href="${link.href}" class="${currentPage === link.page ? 'actif' : ''}">${link.label}</a>`
  ).join('');

  // Sur un écran de quai, la liste ne contient que les stations desservies dans ce sens.
  const stationList = (typeof STATIONS_LIGNE_10 !== 'undefined' ? STATIONS_LIGNE_10 : [])
    .filter(station => !quaiActuel || estDesservie(station, quaiActuel));
  if (stationList.length) {
    const select = document.createElement('select');
    select.className = 'nav-select-station';
    select.setAttribute('aria-label', 'Choisir une station');
    select.innerHTML = stationList.map(station =>
      `<option value="${station.slug}" ${slug === station.slug ? 'selected' : ''}>${station.nom}</option>`
    ).join('');
    select.addEventListener('change', event => {
      const url = new URL(window.location.href);
      url.searchParams.set('station', event.target.value);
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
  let rer = [];
  let bus = info.bus;

  try {
    const res = await fetch(`/api/correspondances?slug=${encodeURIComponent(slug)}`);
    if (res.ok) {
      const apiData = await res.json();
      if (apiData.metro?.length || apiData.rer?.length || apiData.bus?.length) {
        metro = apiData.metro || [];
        rer = apiData.rer || [];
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

  const htmlRer = rer.length
    ? `<div class="ef-corresp-metro"><span class="ef-rer-sm">RER</span>` +
      rer.map(r => `<span class="ef-ligne13-sm ef-ligne-rer-sm" style="background:${r.bg};color:${r.color || '#060e1d'};">${r.num}</span>`).join('') +
      `</div>`
    : '';

  const htmlBus = bus.length
    ? `<div class="ef-bus-label">BUS</div><div class="ef-bus-grid">` +
      bus.map(b => `<span class="ef-bus-badge" style="background:${b.bg};color:${b.color};">${b.num}</span>`).join('') +
      `</div>`
    : '';

  elCorresp.innerHTML = (htmlMetro || htmlRer || htmlBus)
    ? htmlMetro + htmlRer + htmlBus
    : '<span style="font-size:24px;font-weight:600;">Aucune correspondance directe</span>';
}

afficherInfosStation();
