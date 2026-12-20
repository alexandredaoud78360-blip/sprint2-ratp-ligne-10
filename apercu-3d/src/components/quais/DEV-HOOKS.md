# Aides aux essais (mode développement uniquement)

En vue voyageur, `window.__quai` existe dans l'aperçu de développement, jamais sur le site publié :

- `__quai.aller(x, z, lacet = 0, tangage = 0)` : place le voyageur (ramené dans le quai courant, hors obstacles) et oriente son regard. `lacet` 0 regarde vers -z (vers l'écran), positif tourne à gauche ; `tangage` positif regarde vers le haut.
- `__quai.position()` : `{ x, z, lacet, tangage }` courants.
- `__quai.zone()` : le quai courant (`x0`, `x1`, `z0`, `z1`, `depart`, `ecrans`).

Lien direct vers une station : `/?station=<slug>`.
