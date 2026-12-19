=== Ismaïl Oujdi Immobilier — Site et CRM ===
Contributors: nextvaluedigital
Requires at least: 6.0
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.0
License: Propriétaire

Site multipage (français et anglais) et CRM d'Ismaïl Oujdi, conseiller immobilier dans le Cotentin.

== Description ==

L'extension affiche le site complet à la racine du domaine, à la place du thème WordPress :
pages en français et en anglais (/en/), annonces, carte, estimation, rendez-vous en ligne,
pages des communes, plan du site (/sitemap.xml) et robots.txt.

Les formulaires et rendez-vous du site sont enregistrés sur le serveur, envoyés par e-mail
(réglable) et importés dans le CRM, accessible à l'adresse /crm/.

L'administration WordPress reste accessible normalement (/wp-admin).

== Installation ==

1. Extensions > Ajouter > Téléverser une extension : choisir cotentin-immo.zip, puis Installer et Activer.
2. Menu « Site immobilier » : définir le mot de passe du CRM et l'adresse qui reçoit les demandes.
3. Ouvrir le site et le CRM (/crm/).

Le site doit être à la racine du domaine (pas dans un sous-dossier) et les permaliens activés
(ils le sont automatiquement à l'activation s'ils ne l'étaient pas).

Si l'hébergement refuse le fichier (taille maximale dépassée), décompresser le zip et envoyer
le dossier cotentin-immo dans wp-content/plugins/ par FTP, puis activer l'extension.

== Mise à jour ==

Téléverser le nouveau zip de la même façon et choisir « Remplacer la version installée ».
Les données du CRM, les demandes et les photos sont conservées (dossier wp-content/uploads).

== Données ==

* Base du CRM, demandes et sauvegardes quotidiennes : wp-content/uploads/cotentin-immo-data-…/ (accès web bloqué)
* Photos ajoutées depuis le CRM : wp-content/uploads/cotentin-immo-photos/
