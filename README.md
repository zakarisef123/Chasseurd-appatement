# Ismaïl Oujdi Immobilier — site + CRM

Site multipage et CRM intégré (`/crm/`) d'Ismaïl Oujdi, conseiller immobilier indépendant (mandataire, réseau Les Porteclés) à Cherbourg-en-Cotentin et dans le Nord-Cotentin.
HTML/CSS/JS sans framework, un générateur Python pour les pages, une fonction Netlify (`netlify/functions/api.mjs`, stockage Netlify Blobs) pour le CRM en ligne, et un serveur Node équivalent (`server.js`) pour un hébergement classique.

## Le site (une URL par service)

| URL | Rôle |
|---|---|
| `/` | Accueil orienté vendeurs : recherche « Vendre / Acheter », parcours guidés, prise de rendez-vous, biens du moment, ventes récentes, communes |
| `/acheter/` | Recherche intelligente en langage naturel (« maison jardin Tourlaville 250 000 »), liste et carte côte à côte, filtres, favoris, alerte e-mail |
| `/carte/` | Carte interactive du Nord-Cotentin : tous les biens (à vendre / vendus), limites des 151 communes, prix moyens au m², vue plan / satellite |
| `/annonce/?id=…` | Fiche bien : galerie plein écran (balayage sur mobile), vidéo et visite virtuelle, autour du bien, DPE, simulateur de financement, réservation de visite, biens similaires, bien précédent / suivant |
| `/secteurs/<commune>/` | 12 pages communes (Cherbourg, Tourlaville, La Hague, Valognes…) : ambiance, prix indicatif, carte, biens du secteur, FAQ, communes voisines |
| `/estimation/` | Estimation en ligne en 4 étapes (fourchette indicative) puis rendez-vous d'estimation à domicile |
| `/vendre/` | Vendre avec Ismaïl : méthode, mandat, accompagnement |
| `/recherche-sur-mesure/` | Recherche personnalisée pour les acquéreurs (alerte) |
| `/investir/` | Investissement locatif + simulateur de rentabilité |
| `/honoraires/` | Barème et calculateur d'honoraires |
| `/secteurs/` | Les 12 communes principales et toutes les communes couvertes |
| `/conseiller/` | Présentation, statut, réseau |
| `/contact/` | Contact (sujet pré-rempli via `?sujet=`) |
| `/faq/`, `/mentions-legales/` | FAQ, mentions légales (**à compléter**) |

### Version anglaise (`/en/`)
Tout le site existe en anglais pour les acheteurs et les vendeurs britanniques, avec un bouton **EN / FR** dans l'en-tête (il garde la recherche en cours) et les balises `hreflang` pour Google.

| Français | Anglais |
|---|---|
| `/`, `/acheter/`, `/annonce/`, `/carte/` | `/en/`, `/en/buy/`, `/en/property/`, `/en/map/` |
| `/estimation/`, `/vendre/`, `/honoraires/` | `/en/valuation/`, `/en/sell/`, `/en/fees/` |
| `/recherche-sur-mesure/`, `/investir/` | `/en/property-search/`, `/en/invest/` |
| `/conseiller/`, `/contact/`, `/faq/`, `/mentions-legales/` | `/en/about/`, `/en/contact/`, `/en/faq/`, `/en/legal/` |
| `/secteurs/`, `/secteurs/<commune>/` | `/en/areas/`, `/en/areas/<commune>/` |
| — | `/en/buying-in-france/` : guide d'achat en France (étapes, frais, diagnostics, règle des 90 jours) |

- **Annonces** : la description d'origine reste en français ; la fiche anglaise ajoute un résumé rédigé automatiquement à partir des caractéristiques, les surfaces en sq ft (terrain en acres) et un **prix indicatif en livres**. Le taux de change est dans `site-src/build.py` (`CONF['gbp']`, 0,835 en décembre 2026) : **à mettre à jour de temps en temps**, puis relancer le générateur.
- **Visite en visio** : nouveau type de rendez-vous sur chaque fiche (30 min, réglable dans CRM > Réglages > Rendez-vous en ligne).
- **CRM** : les demandes venant du site anglais portent la pastille **EN** ; le contact est créé avec la langue « Anglais » et ses modèles de messages, sélections de biens et liens d'annonces passent en anglais (bouton pour revenir au français).
- Textes : `site-src/pages-en/*.html` (pages), clé `en` de chaque commune dans `site-src/communes.py`, libellés communs (menu, pied de page) dans `site-src/build.py` (dictionnaires `S`, `NAV`, `CT`), textes dynamiques dans `assets/js/io.js` (fonction `T('français','anglais')`).

### Modifier le site
Les pages sont écrites dans `site-src/pages/*.html` (anglais : `site-src/pages-en/*.html`) ; l'en-tête, le menu, le pied de page, les balises SEO et les coordonnées sont dans `site-src/build.py` (dictionnaire `CONF`). Les 12 pages communes sont générées depuis `site-src/communes.py` (textes, prix indicatifs, points forts, FAQ). Pour donner une photo à une commune, déposez-la dans `assets/img/communes/` et renseignez `PHOTOS` dans ce même fichier (chemin, auteur, licence, lien source) : elle remplace la vue satellite et son crédit s'affiche sur la page.
```bash
python3 site-src/build.py
```
régénère toutes les pages, `sitemap.xml` et `robots.txt`. Styles : `assets/css/io.css`, scripts : `assets/js/io.js`.

## Le CRM du mandataire (`/crm/`)

**Vendeurs**
- **Prospection** : propriétaires repérés (pige, boîtage, recommandation…), statut, relances ; transformation en contact + estimation en un clic.
- **Estimations** : pipeline (RDV → avis de valeur remis → mandat signé), prix au m², **avis de valeur** imprimable, création du bien + mandat en un clic.
- **Mandats de vente** : simple / exclusif / semi-exclusif, n° registre, échéance, honoraires, net vendeur, **commission estimée** (reversion réseau), **compte-rendu vendeur** pré-rédigé (e-mail, WhatsApp, PDF) avec alerte quand il est dû, mandat, avenant de baisse de prix, **registre des mandats**.
- **Portefeuille** : kanban des biens (Estimation → Vendu) avec photo, visites, acquéreurs compatibles ; **Annonces** : publication sur le site, photos, texte pour les portails, mention légale des honoraires.

**Acquéreurs**
- **Recherches acquéreurs** : critères, budget, financement, **rapprochement automatique** avec le portefeuille, envoi de sélection.
- **Visites** : agenda, bon de visite, avis du visiteur (repris dans le compte-rendu vendeur).
- **Offres** : suivi, document d'offre, acceptation → dossier de vente.

**Ventes & suivi**
- **Dossiers de vente** : compromis → rétractation → conditions suspensives → acte, **dates légales calculées** (rétractation 10 j, prêt, acte), checklist des pièces, notaires ; l'acte signé passe automatiquement le bien, le mandat et l'annonce en « Vendu ».
- **Agenda / tâches**, **Contacts** (historique, modèles d'e-mails, WhatsApp), **Commissions** (factures au réseau).
- **Tableau de bord** : objectifs du mois (mandats, CA), « À traiter », agenda 7 jours, relances, entonnoir, origine des clients, commissions sur 12 mois.
- **Demandes web** : chaque formulaire du site (estimation, visite, recherche, contact) est transformé en un clic en contact + estimation / visite / recherche + tâche.
- **Rendez-vous en ligne** : dans *Réglages → Rendez-vous en ligne*, Ismaïl fixe ses horaires par jour, les rendez-vous proposés (estimation 60 min, visite 45 min, appel 30 min), le délai minimum et le battement entre deux rendez-vous. Le site ne propose que les créneaux libres de son agenda (tâches avec heure, visites planifiées, estimations) ; une tâche « Indisponible » sans heure bloque la journée, les jours fériés sont fermés. Un créneau réservé arrive tout seul dans l'Agenda avec la fiche contact (et l'estimation ou la visite).
- **Alertes acquéreurs** : une alerte créée sur le site devient une recherche acquéreur avec ses critères et une tâche « Envoyer une sélection » ; dans l'onglet *Biens compatibles*, Ismaïl coche les biens et les envoie en un clic (e-mail, SMS, WhatsApp ou copie), l'envoi est noté dans l'historique.
- **Réglages** : identité (RSAC, réseau), barème, taux de reversion, durée des mandats, fréquence des comptes-rendus, objectifs, sauvegardes, exports CSV.

## Mise en ligne

**Netlify (actuel)** : le site est statique, le CRM passe par la fonction `netlify/functions/api.mjs` (données dans Netlify Blobs).
1. Netlify → *Site configuration → Environment variables* : ajouter `ADMIN_PASSWORD` (portée *Functions*, marquée secrète), puis redéployer.
2. Le CRM s'ouvre sur `/crm/` avec ce mot de passe, identique sur téléphone et ordinateur (installable comme une application). Le mot de passe peut ensuite être changé dans *Réglages*.
3. Sauvegarde automatique quotidienne (60 jours) ; les annonces publiées dans le CRM apparaissent immédiatement sur le site ; les formulaires du site arrivent dans « Demandes web ».
4. La prise de rendez-vous du site devient « en temps réel » : `/api/slots` calcule les créneaux libres depuis l'agenda du CRM (`netlify/rdv.cjs`, partagé avec `server.js`) et un créneau déjà pris est refusé.

Tant que `ADMIN_PASSWORD` n'est pas défini, le CRM fonctionne en **mode local** (données dans le navigateur), le site lit `annonces.json`, les formulaires passent par Netlify Forms et la prise de rendez-vous propose des créneaux indicatifs (confirmés ensuite par téléphone).

**Autre hébergement** : `ADMIN_PASSWORD="…" node server.js` (variables `PORT`, `DATA_DIR`).

**Pied de page** : la mention « Site créé par NextValueDigital » (lien vers nextvaluedigital.com) se règle dans `CREDIT` en haut de `site-src/build.py`.

**WordPress (extension à téléverser)** : `wordpress/cotentin-immo.zip` contient tout le site (FR et EN) et le CRM, avec l'API réécrite en PHP (même fonctionnement que sur Netlify).
1. Dans l'administration WordPress : *Extensions → Ajouter → Téléverser une extension*, choisir `cotentin-immo.zip`, puis *Installer* et *Activer*. Le site remplace aussitôt le thème à la racine du domaine ; `/wp-admin` reste accessible.
2. Menu *Site immobilier* : définir le mot de passe du CRM (les administrateurs WordPress connectés l'ouvrent aussi sans mot de passe) et l'adresse qui reçoit un e-mail à chaque demande ou rendez-vous (bouton d'e-mail de test ; si rien n'arrive, installer une extension SMTP).
3. Mise à jour : refaire `python3 -B site-src/build.py` puis `python3 -B wordpress/build.py`, et téléverser le nouveau zip (« Remplacer la version installée »). Les données sont conservées.
- Données : `wp-content/uploads/cotentin-immo-data-…/` (base du CRM, demandes, sauvegardes quotidiennes 60 jours, noms de fichiers aléatoires, accès web bloqué) et photos du CRM dans `wp-content/uploads/cotentin-immo-photos/`.
- Les adresses du site (canonical, hreflang, sitemap, robots.txt) prennent automatiquement le nom de domaine du WordPress ; si WordPress est réglé sur « ne pas indexer », le site entier est aussi exclu des moteurs.
- Conditions : WordPress 6.0+ à la racine du domaine (pas dans un sous-dossier), PHP 7.4+, permaliens activés (fait automatiquement à l'activation). Si l'hébergeur refuse le zip (taille maximale, environ 11 Mo), le décompresser et envoyer le dossier `cotentin-immo` dans `wp-content/plugins/` par FTP.
- Code de l'extension : `wordpress/cotentin-immo/` (routeur des pages, API, créneaux de rendez-vous, page de réglages).

**Annonces** : `annonces.json` contient les 13 biens repris de la page Les Porteclés (photos dans `assets/biens/<id>/`). Le CRM les importe automatiquement (bouton « Synchroniser depuis le site » sur la page Annonces).

**Vidéo et visite virtuelle** : champs *Vidéo* (lien YouTube ou Vimeo) et *Visite virtuelle* (Matterport, Kuula, Nodalview…) dans l'annonce du CRM ; ils s'affichent sur la fiche du bien.

**Carte** : fonds Esri (plan topographique et satellite, sans clé d'API), Leaflet et MarkerCluster embarqués dans `assets/vendor/leaflet/`, limites communales IGN simplifiées dans `assets/data/cotentin-communes.geojson`.

## À compléter / vérifier
- Vérifier avec Les Porteclés / Immobilier Email : droit à un site personnel, mentions obligatoires, logo, diffusion des annonces.
- Mentions légales : SIRET, carte professionnelle du mandant, garantie financière, RCP, médiateur.
- Barème d'honoraires réel, prix au m² de l'estimateur, taux de reversion (70 % par défaut) : **valeurs d'exemple**.
- Biens, photos et textes repris des annonces Les Porteclés : vérifier l'accord du réseau ; avis clients réels.
- Faire relire les modèles de documents (mandat, avenant, offre, bon de visite).
- Version anglaise : faire relire le guide d'achat et la FAQ « Buying from abroad » (règle des 90/180 jours, délai de rétractation, signature à distance) ; compléter aussi les « [to be completed] » des mentions légales anglaises.
