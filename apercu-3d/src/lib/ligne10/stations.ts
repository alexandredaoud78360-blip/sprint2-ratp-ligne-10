// Copie de data/stations-ligne-10.json du dépôt sprint2-ratp-ligne-10 (ordre Boulogne → Austerlitz).
export type Sens = "both" | "boulogne-only" | "austerlitz-only";
export type Station = { slug: string; name: string; sens: Sens; stopAreaId: string };

export const STATIONS: Station[] = [
  {
    "slug": "boulogne-pont-de-saint-cloud",
    "name": "Boulogne – Pont de Saint-Cloud",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:70721"
  },
  {
    "slug": "boulogne-jean-jaures",
    "name": "Boulogne – Jean Jaurès",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71147"
  },
  {
    "slug": "porte-d-auteuil",
    "name": "Porte d'Auteuil",
    "sens": "boulogne-only",
    "stopAreaId": "stop_area:IDFM:71169"
  },
  {
    "slug": "michel-ange-molitor",
    "name": "Michel-Ange – Molitor",
    "sens": "austerlitz-only",
    "stopAreaId": "stop_area:IDFM:73658"
  },
  {
    "slug": "michel-ange-auteuil",
    "name": "Michel-Ange – Auteuil",
    "sens": "boulogne-only",
    "stopAreaId": "stop_area:IDFM:71206"
  },
  {
    "slug": "chardon-lagache",
    "name": "Chardon-Lagache",
    "sens": "austerlitz-only",
    "stopAreaId": "stop_area:IDFM:71141"
  },
  {
    "slug": "eglise-d-auteuil",
    "name": "Église d'Auteuil",
    "sens": "boulogne-only",
    "stopAreaId": "stop_area:IDFM:71166"
  },
  {
    "slug": "mirabeau",
    "name": "Mirabeau",
    "sens": "austerlitz-only",
    "stopAreaId": "stop_area:IDFM:71162"
  },
  {
    "slug": "javel-andre-citroen",
    "name": "Javel – André Citroën",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71150"
  },
  {
    "slug": "charles-michels",
    "name": "Charles Michels",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71156"
  },
  {
    "slug": "avenue-emile-zola",
    "name": "Avenue Émile Zola",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71158"
  },
  {
    "slug": "la-motte-picquet-grenelle",
    "name": "La Motte-Picquet – Grenelle",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71199"
  },
  {
    "slug": "segur",
    "name": "Ségur",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71157"
  },
  {
    "slug": "duroc",
    "name": "Duroc",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71159"
  },
  {
    "slug": "vaneau",
    "name": "Vaneau",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71170"
  },
  {
    "slug": "sevres-babylone",
    "name": "Sèvres – Babylone",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71203"
  },
  {
    "slug": "mabillon",
    "name": "Mabillon",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:73639"
  },
  {
    "slug": "odeon",
    "name": "Odéon",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:73618"
  },
  {
    "slug": "cluny-la-sorbonne",
    "name": "Cluny – La Sorbonne",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:73619"
  },
  {
    "slug": "maubert-mutualite",
    "name": "Maubert – Mutualité",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71190"
  },
  {
    "slug": "cardinal-lemoine",
    "name": "Cardinal Lemoine",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71153"
  },
  {
    "slug": "jussieu",
    "name": "Jussieu",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71148"
  },
  {
    "slug": "gare-d-austerlitz",
    "name": "Gare d'Austerlitz",
    "sens": "both",
    "stopAreaId": "stop_area:IDFM:71135"
  }
];

export const STATION_BY_SLUG = new Map(STATIONS.map((s) => [s.slug, s]));
