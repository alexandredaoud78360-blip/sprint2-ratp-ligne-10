# Aperçu 3D des quais de la ligne 10

Copie complète de la version Lovable du 20 décembre 2026 : 23 stations, vue voyageur, voyageurs autour, changement de quai, marche et écrans cliquables en grand. Les sources et les tests sont inclus.

Les fichiers d'origine du site d'écrans restent à la racine du dépôt, sans modification. Ce dossier contient une deuxième application indépendante.

## Lancer sur son ordinateur

Depuis ce dossier : `bun install`, puis `bun run dev`. Ouvrir l'adresse indiquée par Vite.

Tests : `bun run test --maxWorkers=2`.

## Mettre la 3D sur Vercel sans remplacer le site actuel

Créer un deuxième projet Vercel depuis le même dépôt GitHub, branche main. Choisir `apercu-3d` comme Root Directory. Les commandes sont précisées dans vercel.json ; Nitro cible Vercel dans vite.config.ts. Le projet actuel reste consacré aux écrans.

Aucune clé n'est incluse. Sans PRIM_API_KEY, les horaires sont relayés depuis le site actuel https://sprint2-ratp-ligne-10.vercel.app. Ne pas supprimer ce site tant que cette source est utilisée. Si PRIM_API_KEY est ajoutée dans les variables privées du nouveau projet Vercel, il interroge directement PRIM.

L'envoi du dossier sur GitHub ne change pas le site Vercel actuel. Il faut créer/configurer ce deuxième projet pour publier la version 3D.

## Fidélité

Les dispositions et décors reposent sur les descriptions des stations ; la modélisation reste une interprétation simplifiée, pas un relevé architectural exact.
