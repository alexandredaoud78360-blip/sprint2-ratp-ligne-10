# sprint2-ratp-ligne-10
# 🚇 Sprint 2 RATP — Affichage dynamique Ligne 10

Application web d'information voyageurs en temps réel pour la **Ligne 10 du métro parisien** (*Boulogne – Pont de Saint-Cloud ↔ Gare d'Austerlitz*), conçue pour être lisible à 5 mètres et accessible en ligne.

## ✨ Fonctionnalités (écrans disponibles)
- **Accueil (`index.html`)** : accès rapide aux écrans et sélection d'une des 23 stations.
- **Quai A (`quai-a.html`)** : prochains passages en temps réel direction *Boulogne – Pont de Saint-Cloud*.
- **Quai B (`quai-b.html`)** : prochains passages en temps réel direction *Gare d'Austerlitz*.
- **Ligne & Info trafic (`ligne.html`)** : plan de la Ligne 10 et perturbations en direct.
- **Station & Sorties (`station.html`)** : sorties numérotées, lieux à proximité et correspondances métro/bus.

## Note sur les quotas API (HTTP 429)
L'API Île-de-France Mobilités (PRIM / Navitia) impose une limite de requêtes. En cas de dépassement temporaire (`HTTP 429` / `502`), l'interface bascule proprement sur un état de repli (*« Info trafic indisponible »*) sans bloquer l'affichage. Les appels redondants à `/places` ont été supprimés au profit du dictionnaire local `STOP_IDS` afin de diviser le volume de requêtes par deux.

Toutes les pages acceptent le paramètre d'URL `?station=<slug>` (ex. `?station=odeon`, `?station=porte-d-auteuil`) ou le sélecteur en bas d'écran.

---

## 📊 Schéma de flux des données

```mermaid
flowchart TB
    subgraph CLIENT ["🖥️ Navigateur (Front-end)"]
        U["Voyageur<br/>Ouvre ?station=odeon"]
        F["public/js/app.js<br/>Lit le slug dans l'URL"]
        S[("INFOS_STATIONS<br/>(Données locales)<br/>Sorties & lieux à proximité")]
        DOM["Écrans HTML / CSS<br/>Quai A • Quai B • Ligne • Station<br/>(Rafraîchissement auto 30s / 60s)"]
    end

    subgraph SERVER ["🔒 Serveur relais (Back-end Vercel — api/index.js)"]
        R1["Route GET /api/station<br/>(Horaires temps réel)"]
        R2["Route GET /api/trafic<br/>(État du trafic)"]
        R3["Route GET /api/correspondances<br/>(Métro & Bus)"]
        CLEAN["Nettoyage des données<br/>• Ajout fuseau +01:00 (Europe/Paris)<br/>• Calcul des minutes restantes<br/>• Dédoublonnage avec Set"]
    end

    subgraph API ["🌐 APIs officielles IDFM (avec clé secrète PRIM_API_KEY)"]
        N2["Navitia v2 : /departures<br/>(Prochains départs Ligne 10 via STOP_IDS)"]
        N3["Navitia v2 : /lines<br/>(Correspondances & couleurs)"]
        P1["PRIM SIRI Lite : /general-message<br/>(Perturbations C01380)"]
    end

    U -->|"1. Choisit une station"| F
    F -->|"Lecture immédiate"| S
    S --> DOM

    F -->|"2. fetch /api/station?slug=..."| R1
    F -->|"2. fetch /api/trafic"| R2
    F -->|"2. fetch /api/correspondances?slug=..."| R3

    R1 -->|"3. Ajoute PRIM_API_KEY + STOP_IDS"| N2
    R2 -->|"3. Ajoute PRIM_API_KEY"| P1
    R3 -->|"3. Ajoute PRIM_API_KEY"| N3

    N2 -->|"4. JSON brut"| CLEAN
    P1 -->|"4. JSON brut"| CLEAN
    N3 -->|"4. JSON brut"| CLEAN

    CLEAN -->|"5. JSON propre"| F
    F -->|"6. Met à jour l'écran"| DOM