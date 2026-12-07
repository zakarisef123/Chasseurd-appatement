# Ismaïl Oujdi Immobilier — site + CRM

Site multipage et CRM intégré (`/crm/`) d'Ismaïl Oujdi, conseiller immobilier indépendant (mandataire, réseau Les Porteclés) à Cherbourg-en-Cotentin et dans le Nord-Cotentin.
HTML/CSS/JS sans framework, un générateur Python pour les pages, une fonction Netlify (`netlify/functions/api.mjs`, stockage Netlify Blobs) pour le CRM en ligne, et un serveur Node équivalent (`server.js`) pour un hébergement classique.

## Le site (une URL par service)

| URL | Rôle |
|---|---|
| `/` | Accueil : recherche, biens à vendre, présentation, services, méthode, ventes récentes, secteurs |
| `/acheter/` | Biens à vendre : filtres, carte, favoris, fiche en volet, demande de visite avec créneau |
| `/carte/` | Carte interactive du Nord-Cotentin : tous les biens (à vendre / vendus), limites des 151 communes, prix moyens au m², vue plan / satellite |
| `/annonce/?id=…` | Fiche bien complète : galerie, DPE, honoraires, calcul de mensualité |
| `/estimation/` | Estimation en ligne en 4 étapes (fourchette indicative + demande d'avis de valeur) |
| `/vendre/` | Vendre avec Ismaïl : méthode, mandat, accompagnement |
| `/recherche-sur-mesure/` | Recherche personnalisée pour les acquéreurs (alerte) |
| `/investir/` | Investissement locatif + simulateur de rentabilité |
| `/honoraires/` | Barème et calculateur d'honoraires |
| `/secteurs/` | Communes couvertes |
| `/conseiller/` | Présentation, statut, réseau |
| `/contact/` | Contact (sujet pré-rempli via `?sujet=`) |
| `/faq/`, `/mentions-legales/` | FAQ, mentions légales (**à compléter**) |

### Modifier le site
Les pages sont écrites dans `site-src/pages/*.html` ; l'en-tête, le menu, le pied de page, les balises SEO et les coordonnées sont dans `site-src/build.py` (dictionnaire `CONF`).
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
- **Réglages** : identité (RSAC, réseau), barème, taux de reversion, durée des mandats, fréquence des comptes-rendus, objectifs, sauvegardes, exports CSV.

## Mise en ligne

**Netlify (actuel)** : le site est statique, le CRM passe par la fonction `netlify/functions/api.mjs` (données dans Netlify Blobs).
1. Netlify → *Site configuration → Environment variables* : ajouter `ADMIN_PASSWORD` (portée *Functions*, marquée secrète), puis redéployer.
2. Le CRM s'ouvre sur `/crm/` avec ce mot de passe, identique sur téléphone et ordinateur (installable comme une application). Le mot de passe peut ensuite être changé dans *Réglages*.
3. Sauvegarde automatique quotidienne (60 jours) ; les annonces publiées dans le CRM apparaissent immédiatement sur le site ; les formulaires du site arrivent dans « Demandes web ».

Tant que `ADMIN_PASSWORD` n'est pas défini, le CRM fonctionne en **mode local** (données dans le navigateur) et le site lit `annonces.json`.

**Autre hébergement** : `ADMIN_PASSWORD="…" node server.js` (variables `PORT`, `DATA_DIR`).

**Annonces** : `annonces.json` contient les 13 biens repris de la page Les Porteclés (photos dans `assets/biens/<id>/`). Le CRM les importe automatiquement (bouton « Synchroniser depuis le site » sur la page Annonces).

**Carte** : fonds Esri (plan topographique et satellite, sans clé d'API), Leaflet et MarkerCluster embarqués dans `assets/vendor/leaflet/`, limites communales IGN simplifiées dans `assets/data/cotentin-communes.geojson`.

## À compléter / vérifier
- Vérifier avec Les Porteclés / Immobilier Email : droit à un site personnel, mentions obligatoires, logo, diffusion des annonces.
- Mentions légales : SIRET, carte professionnelle du mandant, garantie financière, RCP, médiateur.
- Barème d'honoraires réel, prix au m² de l'estimateur, taux de reversion (70 % par défaut) : **valeurs d'exemple**.
- Biens, photos et textes repris des annonces Les Porteclés : vérifier l'accord du réseau ; avis clients réels.
- Faire relire les modèles de documents (mandat, avenant, offre, bon de visite).
