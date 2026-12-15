export const GESTION_LOCATION_ROUTES = [
  { href: "/dashboard/biens", label: "Biens", keywords: ["bien", "biens", "appartement", "maison", "portefeuille"] },
  { href: "/dashboard/proprietaires", label: "Propriétaires", keywords: ["propriétaire", "proprietaire", "bailleur"] },
  { href: "/dashboard/locataires", label: "Locataires", keywords: ["locataire", "candidat", "candidature"] },
  { href: "/dashboard/baux", label: "Baux", keywords: ["bail", "baux", "contrat de location"] },
  { href: "/dashboard/quittances", label: "Finance", keywords: ["quittance", "loyer", "paiement", "encaissement", "impayé", "charge"] },
  { href: "/dashboard/exploitation", label: "Exploitation", keywords: ["intervention", "prestataire", "état des lieux", "sinistre"] },
  { href: "/dashboard/communication", label: "Communication", keywords: ["message", "email", "communication", "boîte mail"] },
  { href: "/dashboard/automatisation", label: "Automatisation", keywords: ["automatisation", "automatiser"] },
  { href: "/dashboard/ia", label: "Votre IA", keywords: ["ia", "intelligence artificielle", "assistant"] },
  { href: "/dashboard/video-ia", label: "Vidéo IA", keywords: ["vidéo", "video"] },
  { href: "/dashboard/notifications", label: "Notifications", keywords: ["notification", "alerte"] },
  { href: "/dashboard/parametres", label: "Réglages", keywords: ["réglage", "parametre", "paramètre", "configuration"] },
  { href: "/dashboard/parametres/equipe", label: "Équipe", keywords: ["équipe", "equipe", "commercial", "inviter", "collaborateur"] },
];

export const TRANSACTION_ROUTES = [
  { href: "/transaction", label: "Pipeline", keywords: ["pipeline", "tableau de bord", "accueil"] },
  { href: "/transaction/mandats", label: "Mandats", keywords: ["mandat", "vendre", "bien à vendre", "vente"] },
  { href: "/transaction/acheteurs", label: "Acheteurs", keywords: ["acheteur", "acquereur", "acquéreur"] },
  { href: "/transaction/visites", label: "Visites", keywords: ["visite"] },
  { href: "/transaction/offres", label: "Offres", keywords: ["offre", "négociation", "negociation"] },
  { href: "/transaction/estimation", label: "Estimation", keywords: ["estimation", "estimer", "prix"] },
  { href: "/transaction/prospection", label: "Prospection", keywords: ["prospection", "prospecter", "dpe"] },
  { href: "/transaction/communication", label: "Communication", keywords: ["message", "email", "communication"] },
  { href: "/transaction/parametres", label: "Réglages", keywords: ["réglage", "parametre", "paramètre"] },
];

export const GESTION_SUGGESTIONS = [
  { text: "Voir mes biens", href: "/dashboard/biens" },
  { text: "Générer les quittances du mois", href: "/dashboard/quittances" },
  { text: "Ajouter un locataire", href: "/dashboard/locataires" },
  { text: "Gérer mon équipe", href: "/dashboard/parametres/equipe" },
];

export const TRANSACTION_SUGGESTIONS = [
  { text: "Voir le pipeline", href: "/transaction" },
  { text: "Ajouter un mandat", href: "/transaction/mandats" },
  { text: "Estimer un bien", href: "/transaction/estimation" },
  { text: "Voir les offres", href: "/transaction/offres" },
];
