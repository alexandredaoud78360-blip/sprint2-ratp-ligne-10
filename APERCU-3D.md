# Aperçu 3D des quais

L'aperçu 3D est la page d'accueil du site : https://sprint2-ratp-ligne-10.vercel.app/

- `public/index.html`, `public/assets/` : version prête à servir de l'aperçu 3D, produite à partir des sources du dossier `apercu-3d/`.
- `public/ecrans/` : les écrans d'origine (accueil, quai A, quai B, ligne, station). Les anciennes adresses (`/quai-a.html`, etc.) y renvoient automatiquement.
- `api/`, `lib/`, `data/` : inchangés, ils fournissent toujours les horaires.

Pour mettre à jour la 3D après une modification des sources : voir `apercu-3d/DEPLOIEMENT.md`.
