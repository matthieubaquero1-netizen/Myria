# Myria — CRM immobilier (gestion locative & syndic)

Clone fonctionnel inspiré de Lokali (lokali-immo.fr), reconstruit avec un
positionnement marketing, une palette et un pricing différents, en corrigeant
trois points faibles identifiés côté offre publique de Lokali :

1. **Essai gratuit sans carte bancaire** (Lokali demande une CB dès l'essai des plans payants).
2. **Fonctions avancées incluses par palier** plutôt qu'empilées en add-ons séparés
   (Lokali facture signature électronique, encaissement auto, prospection DPE et IA
   en plus, chacun à l'unité).
3. **Plan gratuit plus généreux** (40 biens / 3 collaborateurs contre 25 biens / 2
   collaborateurs chez Lokali).

Je n'ai pas eu accès au back-office réel de Lokali (authentification requise) :
l'interface d'administration ci-dessous est une reconstruction des fonctionnalités
annoncées publiquement (gestion locative, syndic, propriétaires/locataires,
quittances), pas une copie pixel-perfect de leur UI interne.

## Stack

- Next.js 16 (App Router, Server Actions)
- SQLite (better-sqlite3) — base de données locale, fichier `data/app.db`
- Tailwind CSS v4 — palette forêt/terracotta (volontairement différente du bleu
  générique du secteur : Lokali, Lodgify, Smoobu utilisent tous un bleu proche de #1f3fe0)
- Sessions JWT en cookie httpOnly (jose + bcryptjs)

## Démarrer en local

```bash
npm install
npm run dev
```

Ouvrir http://localhost:3000, créer une agence depuis "Essai gratuit", puis se connecter.

Pour la production, définir une variable d'environnement `AUTH_SECRET` (chaîne
aléatoire longue) avant `npm run build && npm start` — sinon une valeur par
défaut de développement est utilisée.

## Fonctionnalités incluses

- Gestion locative : biens, propriétaires, locataires, baux (loyer, charges, dépôt, IRL)
- Quittances : génération mensuelle en un clic pour tous les baux actifs, suivi payé/en attente
- Syndic : copropriétés, budgets annuels, appels de fonds trimestriels
- Tableau de bord : taux d'occupation, loyers encaissés, quittances en attente
- Espaces propriétaire et locataire : lien privé sans compte ni mot de passe
- Page marketing avec pricing à 3 paliers et section "ce qu'on a fait différemment"

## Non implémenté (hors scope MVP)

Ces points nécessitent des comptes et clés API réelles chez des tiers (Stripe,
prestataire SEPA, fournisseur de signature électronique, API DossierFacile) —
ils ne sont pas simulables sans ces accès :

- Paiement / encaissement automatisé réel (SEPA, Stripe)
- Signature électronique
- Intégration DossierFacile
- Prospection DPE
- Assistant IA
- Application mobile

L'architecture (modules séparés, base de données relationnelle) permet de les
brancher ensuite sans tout refondre.
