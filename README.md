# Ismaïl Oujdi Immobilier — site + CRM

Site multipage et CRM intégré (`/crm/`) d'Ismaïl Oujdi, conseiller immobilier indépendant (mandataire, réseau Les Porteclés) à Cherbourg-en-Cotentin et dans le Nord-Cotentin.
Aucune dépendance : HTML/CSS/JS, un générateur Python pour les pages et un petit serveur Node (facultatif).

## Le site (une URL par service)

| URL | Rôle |
|---|---|
| `/` | Accueil : recherche, biens à vendre, présentation, services, méthode, ventes récentes, secteurs |
| `/acheter/` | Biens à vendre : filtres, carte, favoris, fiche en volet, demande de visite avec créneau |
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

**Avec serveur** (données partagées entre téléphone et ordinateur, annonces publiées instantanément) :
```bash
ADMIN_PASSWORD="un-mot-de-passe-long" node server.js
```
Variables : `ADMIN_PASSWORD` (obligatoire), `PORT` (3000), `DATA_DIR` (`./data`, à placer sur un disque persistant, sauvegarde automatique quotidienne).

**Sans serveur (Netlify, actuel)** : les données du CRM restent dans le navigateur (pensez à « Télécharger une sauvegarde ») ; les annonces se publient en exportant `annonces.json` depuis le CRM ; les formulaires arrivent dans l'onglet « Forms » de Netlify.

Au premier lancement, le CRM contient des **données de démonstration** (les 6 biens actuels + clients fictifs) : bouton « Vider la démo » sur le tableau de bord.

## À compléter / vérifier
- Vérifier avec Les Porteclés / Immobilier Email : droit à un site personnel, mentions obligatoires, logo, diffusion des annonces.
- Mentions légales : SIRET, carte professionnelle du mandant, garantie financière, RCP, médiateur.
- Barème d'honoraires réel, prix au m² de l'estimateur, taux de reversion (70 % par défaut) : **valeurs d'exemple**.
- Photos, surfaces, DPE et descriptions réelles des 6 biens ; avis clients réels.
- Faire relire les modèles de documents (mandat, avenant, offre, bon de visite).
