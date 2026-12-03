# CATHOTech

Logiciel de suivi pastoral pour une paroisse catholique : une application web
qui s'installe aussi sur téléphone et sur ordinateur.

## Version 1

**Pour les paroissiens (téléphone)**
- Créer un compte avec son numéro de téléphone et choisir sa CEB
- Demander une messe et payer l'offrande par Mobile Money (Orange Money, MTN MoMo, Moov Money, Wave)
- Suivre ses demandes (payée, validée, célébrée)
- Consulter les annonces, les horaires des messes, les plannings de nettoyage, des repas des prêtres et des mouvements

**Pour le secrétariat (ordinateur), dans `/admin`**
- Tableau de bord
- Demandes de messe : valider, marquer célébrée, annuler, intentions du jour, saisie d'une demande payée en espèces
- Plannings : génération automatique du mois (rotation des CEB), modification tour par tour
- Fichier des familles et des paroissiens par CEB
- Programme des mouvements, annonces
- Paramètres : nom de la paroisse, horaires, CEB, types et montants des offrandes, mouvements,
  jours de nettoyage et de repas, comptes et rôles

## Paiement

Sans clés CinetPay, l'application est en **mode test** : le paiement est simulé et aucun
argent n'est prélevé. Une fois le compte marchand CinetPay de la paroisse ouvert, renseigner
`CINETPAY_API_KEY` et `CINETPAY_SITE_ID` : les paroissiens sont alors envoyés vers la page
de paiement CinetPay, et la confirmation arrive sur `/api/paiement/notification`.

## Lancer en local

Prérequis : Node.js 20+ et PostgreSQL.

```bash
cp .env.example .env      # puis remplir les valeurs
npm install
npx prisma migrate deploy
npm run db:seed           # crée le compte administrateur
npm run dev               # http://localhost:3000
```

Compte administrateur par défaut : téléphone `0700000000`, mot de passe `cathotech2026`
(ou les valeurs de `ADMIN_TELEPHONE` / `ADMIN_MOT_DE_PASSE`). **À changer dès la première
connexion** dans « Mon compte ».

## Technique

Next.js 15 (App Router, actions serveur), Prisma 6, PostgreSQL. Application web progressive
(manifeste + service worker) installable depuis le navigateur.

## Annonces, notifications et SMS

- **Notifications sur téléphone** (gratuites) : rien à configurer, les clés sont créées automatiquement. Chaque paroissien clique sur « Recevoir les annonces sur ce téléphone » sur la page d'accueil (sur iPhone, après avoir installé l'application).
- **WhatsApp** : chaque annonce a un bouton « Partager sur WhatsApp » qui prépare le message pour un groupe.
- **SMS** (facultatif, payant) : créer un compte sur developer.orange.com (Orange SMS API Côte d'Ivoire), puis ajouter dans Vercel les variables `ORANGE_SMS_CLIENT_ID`, `ORANGE_SMS_CLIENT_SECRET`, `ORANGE_SMS_EXPEDITEUR` (et `ORANGE_SMS_NOM` si un nom d'expéditeur est validé), et redéployer.

## Comptes et rôles

- Les paroissiens créent leur compte eux-mêmes (« Inscription »).
- L'administrateur **et le secrétariat** gèrent les comptes dans Paramètres → Comptes et rôles (le secrétariat ne peut ni donner le rôle d'administrateur ni modifier un administrateur). On peut y remplacer un mot de passe oublié.
- Rôles : Administrateur, Secrétariat, Prêtre, Responsable de CEB (page de sa CEB), Responsable de mouvement (page de son mouvement), Catéchiste (ses groupes : appel, inscriptions, statuts), Paroissien.
