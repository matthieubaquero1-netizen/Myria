// Structure de navigation Myria — 2 pôles métiers (Gestion locative, Location).
// Le syndic et la transaction ont été retirés du produit (UI + navigation) ; voir
// lib/actions.ts pour le détail des fonctions condos/condo_calls/mandats/acheteurs
// conservées en base sans interface (aucune donnée supprimée).

export type NavItem = { href: string; label: string; adminOnly?: boolean };
export type NavSection = { label: string; items: NavItem[] };
export type PoleKey = "pilotage" | "gestion" | "location";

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
];

export function poleForPath(pathname: string): Pole {
  return POLES.find((p) => p.matches(pathname)) ?? POLES.find((p) => p.key === "gestion")!;
}

export function polesForRole(role?: string): Pole[] {
  if (role === "commercial_location") return POLES.filter((p) => p.key === "location");
  return POLES.filter((p) => p.key !== undefined).sort((a, b) => {
    const order: PoleKey[] = ["pilotage", "location", "gestion"];
    return order.indexOf(a.key) - order.indexOf(b.key);
  });
}
