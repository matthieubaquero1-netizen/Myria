import type { SessionPayload } from "./auth";

/**
 * Rôles possibles :
 * - "admin"                 → patron de l'agence, souscripteur de l'abonnement. Accès total,
 *                              seul à voir le CA global de l'agence et le CA de chaque commercial.
 * - "commercial_location"   → profil commercial créé par le patron, pôle Location uniquement.
 * - "commercial_transaction"→ profil commercial créé par le patron, pôle Transaction uniquement.
 *
 * Les pôles Syndic et Gestion ne proposent pas de profils commerciaux : seul l'admin y opère.
 */

export function isAdmin(session: Pick<SessionPayload, "role">) {
  return session.role === "admin";
}

export function isCommercialLocation(session: Pick<SessionPayload, "role">) {
  return session.role === "commercial_location";
}

export function isCommercialTransaction(session: Pick<SessionPayload, "role">) {
  return session.role === "commercial_transaction";
}

/** Chemin d'atterrissage par défaut selon le rôle, utilisé après connexion et pour les redirections d'accès refusé. */
export function defaultPathFor(session: Pick<SessionPayload, "role">) {
  if (isCommercialTransaction(session)) return "/transaction";
  if (isCommercialLocation(session)) return "/dashboard/biens";
  return "/dashboard/pilotage";
}

export function roleLabel(role: string) {
  switch (role) {
    case "admin":
      return "Patron de l'agence";
    case "commercial_location":
      return "Commercial — Location";
    case "commercial_transaction":
      return "Commercial — Transaction";
    default:
      return role;
  }
}
