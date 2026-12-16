// Structure de navigation Myria — 3 pôles métiers (Gestion locative, Location, Transaction).
// Le syndic a été retiré du produit (UI + navigation) ; voir lib/actions.ts pour le détail
// des fonctions condos/condo_calls conservées en base sans interface (aucune donnée supprimée).

export type NavItem = { href: string; label: string; adminOnly?: boolean };
export type NavSection = { label: string; items: NavItem[] };
export type PoleKey = "pilotage" | "gestion" | "location" | "transaction";

export type Pole = {
  key: PoleKey;
  label: string;
  homeHref: string;
  sections: NavSection[];
  matches: (pathname: string) => boolean;
};

const LOCATION_PATHS = ["/dashboard/biens", "/dashboard/proprietaires", "/dashboard/locataires"];

export const POLES: Pole[] = [
  {
    key: "pilotage",
    label: "Pilotage",
    homeHref: "/dashboard/pilotage",
    matches: (p) => p === "/dashboard/pilotage",
    sections: [
      {
        label: "Vue d'ensemble",
        items: [
          { href: "/dashboard/pilotage", label: "Chiffre d'affaires du groupe" },
          { href: "/dashboard/agenda", label: "Agenda partagé" },
          { href: "/dashboard/parametres/equipe", label: "Équipe" },
        ],
      },
    ],
  },
  {
    key: "location",
    label: "Location",
    homeHref: "/dashboard/biens",
    matches: (p) => LOCATION_PATHS.includes(p),
    sections: [
      { label: "Pilotage", items: [{ href: "/dashboard/agenda", label: "Agenda partagé" }] },
      { label: "Portefeuille", items: [{ href: "/dashboard/biens", label: "Biens" }] },
      {
        label: "Contacts",
        items: [
          { href: "/dashboard/proprietaires", label: "Propriétaires" },
          { href: "/dashboard/locataires", label: "Locataires" },
        ],
      },
      { label: "Tâches", items: [{ href: "/dashboard/taches", label: "Tâches" }] },
      {
        label: "Plus",
        items: [
          { href: "/dashboard/communication", label: "Communication" },
          { href: "/dashboard/automatisation", label: "Automatisation" },
          { href: "/dashboard/ia", label: "Votre IA" },
          { href: "/dashboard/video-ia", label: "Vidéo IA" },
          { href: "/dashboard/notifications", label: "Notifications" },
          { href: "/dashboard/parametres", label: "Réglages" },
          { href: "/dashboard/parametres/equipe", label: "Équipe", adminOnly: true },
        ],
      },
    ],
  },
  {
    key: "gestion",
    label: "Gestion locative",
    homeHref: "/dashboard",
    matches: (p) =>
      p === "/dashboard" ||
      p === "/dashboard/baux" ||
      p === "/dashboard/quittances" ||
      p === "/dashboard/exploitation" ||
      p === "/dashboard/agenda",
    sections: [
      { label: "Pilotage", items: [{ href: "/dashboard", label: "Cockpit gestion locative" }, { href: "/dashboard/agenda", label: "Agenda partagé" }] },
      {
        label: "Location & finance",
        items: [
          { href: "/dashboard/baux", label: "Baux" },
          { href: "/dashboard/quittances", label: "Finance" },
        ],
      },
      { label: "Exploitation", items: [{ href: "/dashboard/exploitation", label: "Exploitation" }] },
      { label: "Tâches", items: [{ href: "/dashboard/taches", label: "Tâches" }] },
      {
        label: "Plus",
        items: [
          { href: "/dashboard/communication", label: "Communication" },
          { href: "/dashboard/automatisation", label: "Automatisation" },
          { href: "/dashboard/ia", label: "Votre IA" },
          { href: "/dashboard/video-ia", label: "Vidéo IA" },
          { href: "/dashboard/notifications", label: "Notifications" },
          { href: "/dashboard/parametres", label: "Réglages" },
          { href: "/dashboard/parametres/equipe", label: "Équipe", adminOnly: true },
        ],
      },
    ],
  },
  {
    key: "transaction",
    label: "Transaction",
    homeHref: "/transaction",
    matches: (p) => p.startsWith("/transaction"),
    sections: [
      { label: "Pilotage", items: [{ href: "/transaction", label: "Pipeline" }, { href: "/transaction/agenda", label: "Agenda partagé" }] },
      {
        label: "Biens",
        items: [
          { href: "/transaction/mandats", label: "Mandats" },
          { href: "/transaction/estimation", label: "Estimation" },
        ],
      },
      {
        label: "Contacts",
        items: [
          { href: "/transaction/acheteurs", label: "Acheteurs" },
          { href: "/transaction/visites", label: "Visites" },
          { href: "/transaction/offres", label: "Offres" },
        ],
      },
      { label: "Prospection", items: [{ href: "/transaction/prospection", label: "Prospection" }] },
      {
        label: "Plus",
        items: [
          { href: "/transaction/communication", label: "Communication" },
          { href: "/transaction/parametres", label: "Réglages" },
        ],
      },
    ],
  },
];

export function poleForPath(pathname: string): Pole {
  return POLES.find((p) => p.matches(pathname)) ?? POLES.find((p) => p.key === "gestion")!;
}

export function polesForRole(role?: string): Pole[] {
  if (role === "commercial_location") return POLES.filter((p) => p.key === "location");
  if (role === "commercial_transaction") return POLES.filter((p) => p.key === "transaction");
  return POLES.filter((p) => p.key !== undefined).sort((a, b) => {
    const order: PoleKey[] = ["pilotage", "location", "gestion", "transaction"];
    return order.indexOf(a.key) - order.indexOf(b.key);
  });
}
