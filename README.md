# sprint2-ratp-ligne-10

Application web d'information voyageurs pour la ligne 10 du métro parisien.

## Données et API

- Les 23 stations, leurs identifiants Navitia et leurs sens de desserte sont centralisés dans `data/stations-ligne-10.json`.
- Les horaires sont demandés à PRIM/Navitia par le serveur uniquement sur les écrans de quai.
- Les informations trafic utilisent actuellement Navitia `line_reports`. SIRI Lite reste une piste à comparer avec les réponses réelles avant toute migration.
- Les correspondances sont mises en cache plus longtemps car elles changent peu fréquemment.

## Cache et quotas

Le serveur applique un cache à durée de vie limitée et regroupe les requêtes simultanées identiques. Les durées initiales sont de 25 secondes pour les départs, 75 secondes pour le trafic et 12 heures pour les correspondances. Une dernière réponse valide peut être servie pendant 10 minutes en cas de panne amont.

**Limite de déploiement :** ce cache est en mémoire par instance d'exécution. Sur Vercel, plusieurs instances peuvent donc avoir des caches distincts. Un cache partagé externe (par exemple Redis/Upstash) nécessitera une configuration et des variables d'environnement dédiées ; il n'est pas activé automatiquement ici.

Les erreurs HTTP amont sont conservées dans la réponse du relais (notamment 429 et 428) plutôt que systématiquement transformées en 502. Un 428 n'est pas un dépassement de quota et doit être diagnostiqué séparément.

## Horaires et directions

Les horodatages Navitia sans fuseau sont interprétés dans `Europe/Paris`, avec prise en compte des changements heure d'hiver/heure d'été. Les destinations inconnues ne sont pas classées arbitrairement dans une direction. Les stations à sens unique sont filtrées à partir du référentiel local. Un métro déjà parti n'est plus affiché, et « À quai » n'apparaît qu'à moins de 30 secondes du départ.

Aucun horaire fictif n'est affiché lorsqu'une API échoue ou ne fournit aucun départ.

## Configuration

Définir `PRIM_API_KEY` dans l'environnement du serveur (localement dans `.env`, ou dans les variables d'environnement du déploiement). Ne jamais publier cette clé dans le dépôt.

## Identifiants stations

Le fichier local est une copie de travail des identifiants déjà utilisés par le projet. Il reste nécessaire de les confronter au référentiel IDFM/PRIM en production avant de considérer cette liste comme certifiée.

## Sens de desserte

À l'ouest, la ligne 10 forme une boucle à sens unique. Une station n'est proposée que sur le quai qui la dessert : elle disparaît de la liste et du menu de l'autre quai, et son adresse directe bascule sur le bon quai. Le terminus d'arrivée d'un sens (Boulogne – Pont de Saint-Cloud en Quai A, Gare d'Austerlitz en Quai B) est traité de la même façon.

## Trafic et correspondances

Le bandeau trafic ne retient que les incidents qui changent la circulation des métros de la ligne 10 : les pannes d'ascenseur ou d'escalier mécanique et les incidents d'autres lignes sont ignorés. Les correspondances affichent métro, RER et bus ; les bus de nuit ne sont proposés qu'entre minuit et 5 h.

## Lancer et tester

```
npm install
npm start      # http://localhost:3000
npm test       # règles de la ligne 10 (lib/ligne10.js)
```
