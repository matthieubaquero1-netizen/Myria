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

export const GESTION_SUGGESTIONS = [
  { text: "Voir mes biens", href: "/dashboard/biens" },
  { text: "Générer les quittances du mois", href: "/dashboard/quittances" },
  { text: "Ajouter un locataire", href: "/dashboard/locataires" },
  { text: "Gérer mon équipe", href: "/dashboard/parametres/equipe" },
];
