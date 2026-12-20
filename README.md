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

Les horodatages Navitia sans fuseau sont interprétés dans `Europe/Paris`, avec prise en compte des changements heure d'hiver/heure d'été. Les destinations inconnues ne sont pas classées arbitrairement dans une direction. Les stations à sens unique sont filtrées à partir du référentiel local.

Aucun horaire fictif n'est affiché lorsqu'une API échoue ou ne fournit aucun départ.

## Configuration

Définir `PRIM_API_KEY` dans l'environnement du serveur (localement dans `.env`, ou dans les variables d'environnement du déploiement). Ne jamais publier cette clé dans le dépôt.

## Identifiants stations

Le fichier local est une copie de travail des identifiants déjà utilisés par le projet. Il reste nécessaire de les confronter au référentiel IDFM/PRIM en production avant de considérer cette liste comme certifiée.

## Interface

Les fichiers HTML et CSS ne sont pas modifiés dans cette branche : le design, les couleurs, la mise en page et les animations sont conservés.
