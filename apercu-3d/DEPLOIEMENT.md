# Aperçu 3D des quais de la ligne 10

Sources complètes de l'aperçu 3D : 23 stations, vue voyageur, voyageurs autour, changement de quai, marche et écrans cliquables en grand. Tests inclus.

## Où il est en ligne

Sur le site d'origine : https://sprint2-ratp-ligne-10.vercel.app/ . Vercel ne construit rien : il sert les fichiers déjà prêts de `public/` à la racine du dépôt, et les horaires viennent toujours de `api/index.js`.

## Mettre à jour la 3D en ligne

Depuis ce dossier :

1. `bun install`
2. Dans `vite.config.ts`, ajouter dans `tanstackStart` : `pages: [{ path: "/" }], prerender: { enabled: true, autoStaticPathsDiscovery: false }`
3. `bun run build`
4. Copier le contenu de `dist/client/` (sauf `_headers`) dans `public/` à la racine du dépôt, en remplaçant `index.html`, `assets/` et `ecrans/`.

## Lancer sur son ordinateur

`bun install`, puis `bun run dev`. Tests : `bun run test --maxWorkers=2`.

Aucune clé n'est incluse. Sans `PRIM_API_KEY`, la version de développement relaie les horaires du site en ligne.
