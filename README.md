# Cotentin Chasse Immo — site + CRM

Site vitrine d'un chasseur immobilier / marchand de biens à Cherbourg-en-Cotentin, avec un CRM complet intégré (`/crm/`).
Aucune dépendance à installer : HTML/CSS/JS + un petit serveur Node.

## Contenu

| Page | Rôle |
|---|---|
| `index.html` | Accueil : services & honoraires, méthode, vente rapide (rachat), dernières annonces, zone d'intervention, simulateur de rentabilité, avis, FAQ, formulaire (acheteur / investisseur / vendeur) |
| `annonces.html` | Biens à vendre avec filtres (type, commune, budget, disponibilité) |
| `annonce.html?id=…` | Fiche bien : galerie, caractéristiques, DPE/GES, Géorisques, calcul de mensualité, demande de visite reliée au CRM |
| `mentions-legales.html` | Mentions légales, carte T, barème d'honoraires, RGPD (**à compléter**) |
| `crm/` | CRM (accès protégé) |

### Modules du CRM
- **Tableau de bord** : leads, mandats, honoraires encaissés, marge achat-revente, chiffre d'affaires sur 12 mois, agenda, relances en retard, pipeline, origine des clients, activité.
- **Demandes web** : les formulaires du site arrivent ici ; import en un clic (contact + tâche de rappel, détection des doublons).
- **Contacts** : acheteurs, investisseurs, vendeurs, notaires, agences, artisans, courtiers… avec historique des échanges, modèles d'e-mails, mandats, biens et tâches liés.
- **Mandats de recherche** : critères, échéance, n° au registre, honoraires calculés, **rapprochement automatique** avec les biens, lettre de mission et facture générées, **registre des mandats** imprimable.
- **Biens (pipeline)** : kanban glisser-déposer (Repéré → Acte signé), prix/m², rendement, bon de visite, offre d'achat, fiche vitrine.
- **Annonces** : publication sur le site en un clic, envoi de photos (redimensionnées automatiquement), description générée, texte prêt à coller sur Leboncoin / SeLoger, statut affiché (Exclusivité, Sous compromis, Vendu…).
- **Achat-revente (marchand de biens)** : prix de revient, frais de notaire réduits, TVA sur marge, marge nette, rentabilité, apport, **suivi des travaux par lot et par artisan**.
- **Agenda** : calendrier mensuel + tâches (appels, visites, signatures…).
- **Honoraires** : factures numérotées, suivi des paiements, impression PDF.
- **Réglages** : identité société (reprise sur tous les documents), barème, sauvegardes, exports CSV (Excel).

## Mise en ligne recommandée (avec serveur)

Le serveur garde les données en ligne (accessibles depuis le téléphone et l'ordinateur), reçoit toutes les demandes du site et publie les annonces instantanément.

```bash
ADMIN_PASSWORD="un-mot-de-passe-long" node server.js
```

- Site : `http://localhost:3000` · CRM : `http://localhost:3000/crm/`
- Variables : `ADMIN_PASSWORD` (obligatoire), `PORT` (3000), `DATA_DIR` (`./data`)
- Données : `data/db.json`, demandes : `data/inbox.json`, photos : `data/uploads/`, **une sauvegarde automatique par jour** dans `data/backups/` (60 jours gardés).
- Hébergeurs possibles : un VPS (OVH, Scaleway…), Render, Railway, Fly.io, ou un hébergement mutualisé compatible Node (o2switch…). **Le dossier `data/` doit être sur un disque persistant**, et le site servi en HTTPS.

Au premier lancement, le CRM contient des **données de démonstration** : bouton « Vider la démo » sur le tableau de bord.

## Mode sans serveur (GitHub Pages / Netlify)

Tout fonctionne aussi en hébergement statique, avec des limites :
- les données du CRM restent **dans le navigateur** de l'ordinateur utilisé (pensez à « Télécharger une sauvegarde ») ; protection par code d'accès local ;
- les annonces se publient en exportant `annonces.json` (page Annonces du CRM) puis en le déposant à la racine du site ;
- sur Netlify, les formulaires sont reçus dans l'onglet « Forms » (et par e-mail) ; il faut ensuite les saisir dans le CRM.

## À compléter avant la mise en ligne
- Nom commercial (« Cotentin Chasse Immo » est provisoire), téléphone, e-mail, adresse, logo.
- Mentions légales : SIRET, carte T, garantie financière, RCP, médiateur, hébergeur.
- Avis clients réels (avis Google), exemples de réalisations, vraies photos.
- Faire relire les modèles de documents (mandat, offre, bon de visite) par un juriste ou la CCI.
