// Sélection de la station à partir de l'URL.
const params = new URLSearchParams(window.location.search);
const slug = params.get('station') || 'boulogne-pont-de-saint-cloud';
const stationActuelle = (typeof STATIONS_LIGNE_10 !== 'undefined'
  ? STATIONS_LIGNE_10.find(station => station.slug === slug) || STATIONS_LIGNE_10[0]
  : { slug: 'boulogne-pont-de-saint-cloud', nom: 'Boulogne – Pont de Saint-Cloud', sens: 'both' });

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

function afficherPassages(liste, indisponible = false) {
  const nonDesservi = (pageQuaiA && stationActuelle.sens === 'austerlitz-only')
    || (pageQuaiB && stationActuelle.sens === 'boulogne-only');
  const premier = document.getElementById('temps-1');
  const second = document.getElementById('temps-2');
  if (!premier || !second) return;
  if (nonDesservi) {
    premier.textContent = '—';
    second.textContent = '—';
    return;
  }
  // Aucun horaire de démonstration : "--" signifie qu'aucune donnée fiable n'est disponible.
  premier.textContent = indisponible ? '--' : (liste[0]?.attente || '--').replace(/\s*min/i, '');
  second.textContent = indisponible ? '--' : (liste[1]?.attente || '--').replace(/\s*min/i, '');
}

async function chargerDonneesStation() {
  if (!pageQuai) return;
  try {
    const response = await fetch(`/api/station?slug=${encodeURIComponent(stationActuelle.slug)}`);
    if (!response.ok) throw new Error(`API horaires HTTP ${response.status}`);
    const data = await response.json();
    afficherPassages(pageQuaiA ? data.directionA : data.directionB);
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
    { href: `quai-a.html${suffix}`, label: 'Quai A', page: 'quai-a.html' },
    { href: `quai-b.html${suffix}`, label: 'Quai B', page: 'quai-b.html' },
    { href: `ligne.html${suffix}`, label: 'Ligne', page: 'ligne.html' },
    { href: `station.html${suffix}`, label: 'Station', page: 'station.html' }
  ];
  nav.innerHTML = links.map(link =>
    `<a href="${link.href}" class="${currentPage === link.page ? 'actif' : ''}">${link.label}</a>`
  ).join('');

  const stationList = typeof STATIONS_LIGNE_10 !== 'undefined' ? STATIONS_LIGNE_10 : [];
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

// Informations statiques des sorties et lieux à proximité : inchangées.
