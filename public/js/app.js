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

// Affichage du nom de la station sur tous les écrans
const elNomStation = document.getElementById('station-nom');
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

  // Trouve tous les blocs qui contiennent "-- min" (ou qui ont déjà été remplis)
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

chargerDonneesStation();
setInterval(chargerDonneesStation, 30000);
// Injection automatique de la barre de navigation entre les écrans
document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(window.location.search);
  const station = params.get("station");
  const suffix = station ? `?station=${encodeURIComponent(station)}` : "";
  const pageActuelle = window.location.pathname.split("/").pop() || "index.html";

  const nav = document.createElement("nav");
  nav.className = "nav-ecrans";

  const liens = [
    { href: `index.html${suffix}`, label: "Accueil", page: "index.html" },
    { href: `quai-a.html${suffix}`, label: "Quai A", page: "quai-a.html" },
    { href: `quai-b.html${suffix}`, label: "Quai B", page: "quai-b.html" },
    { href: `ligne.html${suffix}`, label: "Ligne", page: "ligne.html" },
    { href: `station.html${suffix}`, label: "Station", page: "station.html" }
  ];

  nav.innerHTML = liens
    .map(l => `<a href="${l.href}" class="${pageActuelle === l.page ? "actif" : ""}">${l.label}</a>`)
    .join("");

  document.body.appendChild(nav);
});
// Injection automatique de la barre de navigation + sélecteur de station
document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(window.location.search);
  const stationActuelle = params.get("station") || "";
  const suffix = stationActuelle ? `?station=${encodeURIComponent(stationActuelle)}` : "";
  const pageActuelle = window.location.pathname.split("/").pop() || "index.html";

  const nav = document.createElement("nav");
  nav.className = "nav-ecrans";

  // 1. Liens vers les écrans
  const liens = [
    { href: `index.html${suffix}`, label: "Accueil", page: "index.html" },
    { href: `quai-a.html${suffix}`, label: "Quai A", page: "quai-a.html" },
    { href: `quai-b.html${suffix}`, label: "Quai B", page: "quai-b.html" },
    { href: `ligne.html${suffix}`, label: "Ligne", page: "ligne.html" },
    { href: `station.html${suffix}`, label: "Station", page: "station.html" }
  ];

  nav.innerHTML = liens
    .map(l => `<a href="${l.href}" class="${pageActuelle === l.page ? "actif" : ""}">${l.label}</a>`)
    .join("");

  // 2. Menu déroulant pour changer de station (utilise la liste de stations.js si dispo)
  const listeStations = typeof STATIONS !== "undefined" ? STATIONS : [];
  if (listeStations.length > 0) {
    const select = document.createElement("select");
    select.className = "nav-select-station";
    select.setAttribute("aria-label", "Choisir une station");

    select.innerHTML =
      `<option value="">— Station —</option>` +
      listeStations
        .map(s => {
          const val = s.slug || s.id || s.nom;
          const label = s.nom || s.name || val;
          return `<option value="${val}" ${stationActuelle === val ? "selected" : ""}>${label}</option>`;
        })
        .join("");

    select.addEventListener("change", (e) => {
      const nouvelleStation = e.target.value;
      const url = new URL(window.location.href);
      if (nouvelleStation) {
        url.searchParams.set("station", nouvelleStation);
      } else {
        url.searchParams.delete("station");
      }
      window.location.href = url.toString();
    });

    nav.appendChild(select);
  }

  document.body.appendChild(nav);
});