// Disposition réelle des quais de la ligne 10, relevée sur les pages Wikipédia de chaque station.
// Quai A = direction Boulogne, Quai B = direction Gare d'Austerlitz.
import type { Quai } from "./regles";

export type Bande =
  | { type: "voie"; role: "A" | "B" | "rare" | "garage" | "raccord" | "autre-ligne" | "rampe"; grille?: boolean }
  | { type: "quai"; largeur: number; ecrans: Quai[]; ilot?: boolean; ferme?: boolean }
  | { type: "mur" };

// piedroitsDroits : bas des murs vertical ; haute : voûte plus haute que la moyenne.
export type Section = { couverture: "voute" | "plat" | "metal"; bandes: Bande[]; piedroitsDroits?: boolean; haute?: boolean };

export type Decor = {
  style: string;
  carrelage: "biseaute" | "plat" | "peint";
  eclairage: { type: "bandeau" | "rampe" | "tube" | "poteaux" | "indirect"; couleur: string; transversal?: boolean };
  sieges: { modele: "Motte" | "Akiko" | "banquette"; couleur: string; nom: string };
  nom: "faience" | "plaque" | "manuscrit";
  pubs: "miel" | "metal" | "blanc" | "jaune" | "aucun";
  accent?: string; // tympans, poutres ou murs colorés
  plafondSombre?: boolean;
  mosaiques?: boolean;
  cadreNom?: string; // entourage du nom en faïence
  consoles?: boolean; // consoles courbes qui portent les rampes (« Ouï-dire »)
  lueurs?: string[]; // lumière indirecte colorée projetée sur la voûte
  frise?: boolean; // exposition Citroën : frise sur les armoires, panneau à écrans tactiles
};

export type ConfigQuais = {
  disposition: string;
  sections: Section[];
  decor: Decor;
  courbe?: boolean;
  sorties: string[]; // noms des accès, affichés sur les panneaux bleus
  faits: string[];
  wiki: string;
};

const V = (role: Extract<Bande, { type: "voie" }>["role"], grille = false): Bande => ({ type: "voie", role, grille });
const Q = (ecrans: Quai[], largeur = 4, extra: { ilot?: boolean; ferme?: boolean } = {}): Bande => ({ type: "quai", largeur, ecrans, ...extra });

// Configuration standard du métro de Paris : deux quais latéraux séparés par deux voies.
const STANDARD = (couverture: Section["couverture"] = "voute", extra: Partial<Section> = {}): Section[] => [
  { couverture, bandes: [Q(["A"]), V("A"), V("B"), Q(["B"])], ...extra },
];

const BLANC = "#f4f1ea";
const C = { rouge: "#c8102e", bleu: "#1f4fa3", orange: "#e8730c", jaune: "#f2c200", vert: "#2e8b57", bordeaux: "#7b1e3a", argent: "#b9bec4", gris: "#8b9097" };
const wiki = (titre: string) => `https://fr.wikipedia.org/wiki/${encodeURI(titre.replace(/ /g, "_"))}_(métro_de_Paris)`;

const gaudin = (sieges: Decor["sieges"], extra: Partial<Decor> = {}): Decor => ({
  style: "Renouveau du métro (bandeaux « Gaudin »)", carrelage: "biseaute",
  eclairage: { type: "bandeau", couleur: BLANC }, sieges, nom: "faience", pubs: "miel", ...extra,
});
const motte = (couleur: string, nom: string): Decor["sieges"] => ({ modele: "Motte", couleur, nom });
const akiko = (couleur: string, nom: string): Decor["sieges"] => ({ modele: "Akiko", couleur, nom });

export const QUAIS: Record<string, ConfigQuais> = {
  "boulogne-pont-de-saint-cloud": {
    disposition: "Un quai central entre deux voies, sous un plafond plat",
    sections: [{ couverture: "plat", bandes: [V("B"), Q(["B"], 6, { ilot: true }), V("B")] }],
    decor: { style: "Années 1980, murs peints en dégradé", carrelage: "peint", eclairage: { type: "poteaux", couleur: C.orange }, sieges: motte(C.orange, "orange"), nom: "plaque", pubs: "metal", accent: "#c0432b" },
    sorties: ["Route de la Reine", "Rue du Port – Musée Albert-Kahn"],
    faits: ["Terminus ouest : les deux voies partent vers Gare d'Austerlitz.", "Construite en tranchée couverte, sans voûte.", "Murs peints du blanc cassé au bordeaux, banquettes rondes carrelées surmontées de poteaux orange à tubes lumineux."],
    wiki: wiki("Boulogne - Pont de Saint-Cloud"),
  },
  "boulogne-jean-jaures": {
    disposition: "Un seul quai central, étroit, entre les deux voies",
    sections: [{ couverture: "plat", bandes: [V("A"), Q(["A", "B"], 4.4, { ilot: true }), V("B")] }],
    decor: { style: "Variante « Andreu-Motte » à luminaires rouges", carrelage: "plat", eclairage: { type: "rampe", couleur: C.rouge, transversal: true }, sieges: akiko(C.bordeaux, "bordeaux"), nom: "plaque", pubs: "metal", accent: C.bordeaux, plafondSombre: true },
    sorties: ["Boulevard Jean-Jaurès", "Rue du Château"],
    faits: ["Quai unique à cause de la rue étroite en surface.", "Plafond laissé dans l'ombre, recouvert d'un flocage noir.", "Les deux sens se prennent sur le même quai."],
    wiki: wiki("Boulogne - Jean Jaurès"),
  },
  "porte-d-auteuil": {
    disposition: "Trois voies et deux quais en îlot sous une large voûte",
    sections: [{ couverture: "voute", bandes: [V("A"), Q(["A"], 4, { ilot: true }), V("rare"), Q([], 4, { ilot: true }), V("garage")] }],
    decor: gaudin(akiko(C.bordeaux, "bordeaux"), { cadreNom: "#6b4226" }),
    sorties: ["Boulevard Murat – Parc des Princes", "Hippodrome"],
    faits: ["Ancien terminus de la ligne : d'où ses trois voies.", "Les métros s'arrêtent sur la voie nord, vers Boulogne.", "Nom de la station en faïence, entouré de céramique marron.", "Le quai sud sert surtout au garage des trains."],
    wiki: wiki("Porte d'Auteuil"),
  },
  "michel-ange-molitor": {
    disposition: "Un quai en îlot entre deux voies, desservi vers Austerlitz seulement",
    sections: [{ couverture: "voute", bandes: [V("rare"), Q(["B"], 4.6, { ilot: true }), V("B")] }],
    decor: { style: "Carrelage blanc et bandeau-tube suspendu", carrelage: "biseaute", eclairage: { type: "tube", couleur: BLANC }, sieges: akiko(C.bordeaux, "bordeaux"), nom: "plaque", pubs: "metal" },
    sorties: ["Rue Molitor"],
    faits: ["Située sur la partie sud de la boucle d'Auteuil.", "La voie sud reçoit les métros venant de Boulogne.", "La voie nord ne sert qu'à de rares trains venant de Porte d'Auteuil."],
    wiki: wiki("Michel-Ange - Molitor"),
  },
  "michel-ange-auteuil": {
    disposition: "Un quai en îlot entre deux voies, desservi vers Boulogne seulement",
    sections: [{ couverture: "voute", bandes: [V("raccord", true), Q(["A"], 4.6, { ilot: true }), V("A")] }],
    decor: { style: "Carrelage blanc et bandeau-tube décentré", carrelage: "biseaute", eclairage: { type: "tube", couleur: BLANC }, sieges: akiko(C.bordeaux, "bordeaux"), nom: "plaque", pubs: "metal" },
    sorties: ["Place Jean-Lorrain", "Rue d'Auteuil"],
    faits: ["Seule la voie sud accueille des voyageurs.", "L'autre voie est un raccordement avec la ligne 9, isolé derrière une grille.", "Décor presque identique à Michel-Ange – Molitor."],
    wiki: wiki("Michel-Ange - Auteuil"),
  },
  "chardon-lagache": {
    disposition: "Une seule voie et un seul quai latéral, en courbe",
    sections: [{ couverture: "voute", bandes: [V("B"), Q(["B"], 4.2)] }],
    decor: gaudin(akiko(C.orange, "orange"), { nom: "plaque", pubs: "blanc" }),
    courbe: true,
    sorties: ["Rue Chardon-Lagache – Hôpital Sainte-Périne"],
    faits: ["Partie sud de la boucle d'Auteuil : métros vers Austerlitz uniquement.", "Le quai est du côté extérieur de la courbe.", "Plaques et publicités seulement du côté du quai."],
    wiki: wiki("Chardon-Lagache"),
  },
  "eglise-d-auteuil": {
    disposition: "Une seule voie et un seul quai latéral, en courbe",
    sections: [{ couverture: "voute", bandes: [Q(["A"], 4.2), V("A")] }],
    decor: gaudin(motte(C.orange, "orange"), { nom: "plaque", pubs: "metal" }),
    courbe: true,
    sorties: ["Place Théodore-Rivière", "Rue Wilhem"],
    faits: ["Partie nord de la boucle d'Auteuil : métros vers Boulogne uniquement.", "Le quai est du côté intérieur de la courbe.", "Même disposition que Chardon-Lagache, sur l'autre branche."],
    wiki: wiki("Église d'Auteuil"),
  },
  mirabeau: {
    disposition: "Un quai latéral, une voie à quai et une voie en rampe qui passe sans s'arrêter",
    sections: [{ couverture: "voute", bandes: [V("rampe"), V("B"), Q(["B"], 4.2)] }],
    decor: { style: "Éclairage indirect par projecteurs", carrelage: "biseaute", eclairage: { type: "indirect", couleur: BLANC }, sieges: motte(C.bleu, "bleus"), nom: "plaque", pubs: "blanc" },
    sorties: ["Avenue de Versailles", "Rue Mirabeau"],
    faits: ["Les métros vers Boulogne traversent la station sur une rampe, sans arrêt.", "La voûte monte par paliers pour suivre cette rampe.", "Les arcades du mur de la rampe sont peintes en gris clair."],
    wiki: wiki("Mirabeau"),
  },
  "javel-andre-citroen": {
    disposition: "Deux quais latéraux séparés par deux voies",
    sections: STANDARD(),
    decor: gaudin(motte(C.argent, "argentés"), { nom: "plaque", pubs: "metal", frise: true }),
    sorties: ["Quai André-Citroën", "Rue de la Convention"],
    faits: ["Configuration standard du métro de Paris.", "Sièges argentés depuis 2018, en hommage à Citroën.", "Une frise sur l'histoire de la marque décore les armoires au bout des quais.", "Un panneau à trois écrans tactiles est fixé au mur du quai vers Boulogne."],
    wiki: wiki("Javel - André Citroën"),
  },
  "charles-michels": {
    disposition: "Deux quais latéraux sous un plafond métallique",
    sections: STANDARD("metal"),
    decor: { style: "Tablier métallique à poutres argentées", carrelage: "biseaute", eclairage: { type: "indirect", couleur: BLANC }, sieges: akiko(C.jaune, "jaunes"), nom: "plaque", pubs: "metal", accent: C.argent },
    sorties: ["Place Charles-Michels", "Rue des Entrepreneurs"],
    faits: ["Construite à fleur de sol : pas de voûte, mais des poutres qui portent la rue.", "Voûtains en briques peints en blanc entre les poutres.", "Éclairage en partie indirect, projeté sur les murs."],
    wiki: wiki("Charles Michels"),
  },
  "avenue-emile-zola": {
    disposition: "Deux quais latéraux sous un plafond métallique",
    sections: STANDARD("metal"),
    decor: { style: "Tablier métallique à poutres bleu foncé", carrelage: "biseaute", eclairage: { type: "tube", couleur: BLANC }, sieges: akiko(C.bleu, "bleus"), nom: "plaque", pubs: "metal", accent: "#1b2f6b" },
    sorties: ["Rue Fondary", "Rue du Commerce"],
    faits: ["Poutres peintes en bleu foncé, sièges assortis.", "Seule station de ce type éclairée par des bandeaux-tubes suspendus.", "Construite à fleur de sol, sans voûte."],
    wiki: wiki("Avenue Émile Zola"),
  },
  "la-motte-picquet-grenelle": {
    disposition: "Deux demi-stations : un quai latéral vers Boulogne, un quai central partagé avec la ligne 8 vers Austerlitz",
    sections: [
      { couverture: "voute", bandes: [Q(["A"], 4.2), V("A")] },
      { couverture: "voute", bandes: [V("B"), Q(["B"], 5, { ilot: true }), V("autre-ligne")] },
    ],
    decor: { style: "« Andreu-Motte » orange", carrelage: "biseaute", eclairage: { type: "rampe", couleur: C.orange }, sieges: motte(C.orange, "orange"), nom: "faience", pubs: "miel" },
    sorties: ["Rue du Commerce", "Avenue de La Motte-Picquet"],
    faits: ["Vers Austerlitz, on change de quai à quai avec la ligne 8.", "Vers Boulogne : voie unique dans une demi-station séparée par un mur.", "Ce quai mesure 105 m, cas unique sur la ligne."],
    wiki: wiki("La Motte-Picquet - Grenelle"),
  },
  segur: {
    disposition: "Deux quais latéraux séparés par deux voies",
    sections: STANDARD(),
    decor: gaudin(motte(C.rouge, "rouges")),
    sorties: ["Avenue de Suffren – UNESCO", "Boulevard Garibaldi"],
    faits: ["Configuration standard, voûte elliptique.", "Nom de la station en faïence, cadres publicitaires couleur miel."],
    wiki: wiki("Ségur"),
  },
  duroc: {
    disposition: "Deux quais latéraux séparés par deux voies",
    sections: STANDARD(),
    decor: gaudin(motte(C.bleu, "bleus")),
    sorties: ["Rue de Sèvres", "Place Léon-Paul-Fargue"],
    faits: ["Configuration standard, voûte elliptique.", "Sièges « coque » bleus, à la place d'anciens sièges verts."],
    wiki: wiki("Duroc"),
  },
  vaneau: {
    disposition: "Deux quais latéraux séparés par deux voies",
    sections: STANDARD("voute", { piedroitsDroits: true, haute: true }),
    decor: gaudin(motte(C.bleu, "bleus")),
    sorties: ["Rue de Sèvres"],
    faits: ["Voûte un peu plus haute que la moyenne du réseau.", "Le bas des murs est vertical au lieu d'être courbe."],
    wiki: wiki("Vaneau"),
  },
  "sevres-babylone": {
    disposition: "Deux quais latéraux séparés par deux voies",
    sections: STANDARD(),
    decor: gaudin(motte(C.vert, "verts")),
    sorties: ["Rue de Sèvres", "Rue Velpeau – Le Bon Marché"],
    faits: ["Configuration standard, voûte elliptique.", "Sièges « Motte » verts."],
    wiki: wiki("Sèvres - Babylone"),
  },
  mabillon: {
    disposition: "Deux quais latéraux séparés par deux voies, en courbe",
    sections: STANDARD(),
    decor: gaudin(motte(C.rouge, "rouges")),
    courbe: true,
    sorties: ["Rue de Montfaucon", "Rue du Four"],
    faits: ["Station construite en courbe.", "Nom en faïence et cadres couleur miel à motifs végétaux."],
    wiki: wiki("Mabillon"),
  },
  odeon: {
    disposition: "Deux quais latéraux séparés par deux voies",
    sections: STANDARD(),
    decor: { style: "« Ouï-dire » jaune", carrelage: "plat", eclairage: { type: "rampe", couleur: C.jaune }, sieges: akiko(C.jaune, "jaunes"), nom: "plaque", pubs: "jaune", consoles: true, lueurs: ["#d946a8", "#3b82f6", "#22c55e", "#f59e0b"] },
    sorties: ["Rue de l'École-de-Médecine", "Carrefour de l'Odéon"],
    faits: ["Bandeaux d'éclairage jaunes portés par des consoles en forme de faux.", "Lumière indirecte multicolore projetée sur la voûte.", "Quais en très légère courbe."],
    wiki: wiki("Odéon"),
  },
  "cluny-la-sorbonne": {
    disposition: "Deux quais latéraux séparés par trois voies : cas unique à Paris",
    sections: [{ couverture: "voute", piedroitsDroits: true, bandes: [Q(["A"]), V("A"), V("raccord"), V("B"), Q(["B"])] }],
    decor: { style: "Voûte blanche ornée des mosaïques « Les Oiseaux » de Jean Bazaine", carrelage: "plat", eclairage: { type: "indirect", couleur: "#c9ccd1" }, sieges: { modele: "banquette", couleur: C.gris, nom: "grises" }, nom: "manuscrit", pubs: "aucun", mosaiques: true },
    sorties: ["Boulevard Saint-Michel", "Boulevard Saint-Germain – Musée du Moyen-Âge"],
    faits: ["La voie centrale, sans quai, amorce un raccordement avec la ligne 4.", "Signatures en mosaïque d'anciens étudiants de la Sorbonne sur la voûte.", "Nom en lettres rouges d'allure manuscrite, sans publicité sur les murs."],
    wiki: wiki("Cluny - La Sorbonne"),
  },
  "maubert-mutualite": {
    disposition: "Deux quais latéraux séparés par deux voies",
    sections: STANDARD(),
    decor: gaudin(akiko(C.orange, "orange"), { accent: "#f59a1b" }),
    sorties: ["Rue Lagrange", "Place Maubert – Palais de la Mutualité"],
    faits: ["Deux tubes lumineux orangés suivent la voûte au centre de la station.", "Nom en faïence, cadres publicitaires couleur miel."],
    wiki: wiki("Maubert - Mutualité"),
  },
  "cardinal-lemoine": {
    disposition: "Deux quais latéraux séparés par deux voies",
    sections: STANDARD("voute", { piedroitsDroits: true }),
    decor: gaudin(motte(C.bleu, "bleus")),
    sorties: ["Rue du Cardinal-Lemoine", "Rue Monge"],
    faits: ["Le bas des murs est vertical au lieu d'être courbe.", "Nom en faïence, cadres publicitaires couleur miel."],
    wiki: wiki("Cardinal Lemoine"),
  },
  jussieu: {
    disposition: "Deux quais latéraux, à côté de la ligne 7",
    sections: STANDARD(),
    decor: { style: "« Andreu-Motte » bleu", carrelage: "plat", eclairage: { type: "rampe", couleur: C.bleu }, sieges: motte(C.bleu, "bleus"), nom: "plaque", pubs: "metal", accent: C.bleu },
    sorties: ["Place Jussieu"],
    faits: ["Trois passages dans le mur relient le quai vers Austerlitz à la ligne 7.", "Les deux lignes sont au même niveau, côte à côte.", "Tympans recouverts de carrelage bleu."],
    wiki: wiki("Jussieu"),
  },
  "gare-d-austerlitz": {
    disposition: "Deux quais latéraux séparés par deux voies",
    sections: [{ couverture: "voute", bandes: [Q(["A"]), V("A"), V("A"), Q([], 4)] }],
    decor: { style: "« Andreu-Motte » rouge", carrelage: "plat", eclairage: { type: "rampe", couleur: C.rouge }, sieges: motte(C.rouge, "rouges"), nom: "plaque", pubs: "metal" },
    sorties: ["Grandes Lignes – RER C", "Boulevard de l'Hôpital"],
    faits: ["Terminus est : tous les départs vont vers Boulogne.", "Décor « Andreu-Motte » rouge posé entre 1974 et 1984, avec du carrelage blanc plat."],
    wiki: wiki("Gare d'Austerlitz"),
  },
};
