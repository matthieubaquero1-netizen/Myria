// Structure de navigation Myria — 2 pôles métiers (Gestion locative, Location).
// Le syndic et la transaction ont été retirés du produit (UI + navigation) ; voir
// lib/actions.ts pour le détail des fonctions condos/condo_calls/mandats/acheteurs
// conservées en base sans interface (aucune donnée supprimée).

export type NavItem = { href: string; label: string; icon: string; adminOnly?: boolean };
export type NavSection = { label: string; items: NavItem[] };
export type PoleKey = "pilotage" | "gestion" | "location";

export type Pole = {
  key: PoleKey;
  label: string;
  icon: string;
  homeHref: string;
  sections: NavSection[];
  matches: (pathname: string) => boolean;
};

const LOCATION_PATHS = ["/dashboard/biens", "/dashboard/proprietaires", "/dashboard/locataires"];

export const POLES: Pole[] = [
  {
    key: "pilotage",
    label: "Pilotage",
    icon: "📊",
    homeHref: "/dashboard/pilotage",
    matches: (p) => p === "/dashboard/pilotage",
    sections: [
      {
        label: "Vue d'ensemble",
        items: [
          { href: "/dashboard/pilotage", label: "Chiffre d'affaires du groupe", icon: "📊" },
          { href: "/dashboard/agenda", label: "Agenda partagé", icon: "📅" },
          { href: "/dashboard/parametres/equipe", label: "Équipe", icon: "👥" },
        ],
      },
    ],
  },
  {
    key: "location",
    label: "Location",
    icon: "🏠",
    homeHref: "/dashboard/biens",
    matches: (p) => LOCATION_PATHS.includes(p),
    sections: [
      { label: "Pilotage", items: [{ href: "/dashboard/agenda", label: "Agenda partagé", icon: "📅" }] },
      { label: "Portefeuille", items: [{ href: "/dashboard/biens", label: "Biens", icon: "🏠" }] },
      {
        label: "Contacts",
        items: [
          { href: "/dashboard/proprietaires", label: "Propriétaires", icon: "🧑‍💼" },
          { href: "/dashboard/locataires", label: "Locataires", icon: "🧍" },
        ],
      },
      { label: "Tâches", items: [{ href: "/dashboard/taches", label: "Tâches", icon: "✅" }] },
      {
        label: "Plus",
        items: [
          { href: "/dashboard/communication", label: "Communication", icon: "💬" },
          { href: "/dashboard/automatisation", label: "Automatisation", icon: "🔁" },
          { href: "/dashboard/ia", label: "Votre IA", icon: "🤖" },
          { href: "/dashboard/video-ia", label: "Vidéo IA", icon: "🎬" },
          { href: "/dashboard/notifications", label: "Notifications", icon: "🔔" },
          { href: "/dashboard/parametres", label: "Réglages", icon: "⚙️" },
          { href: "/dashboard/parametres/equipe", label: "Équipe", icon: "👥", adminOnly: true },
        ],
      },
    ],
  },
  {
    key: "gestion",
    label: "Gestion locative",
    icon: "🗂️",
    homeHref: "/dashboard",
    matches: (p) =>
      p === "/dashboard" ||
      p.startsWith("/dashboard/baux") ||
      p === "/dashboard/quittances" ||
      p === "/dashboard/exploitation" ||
      p === "/dashboard/agenda",
    sections: [
      {
        label: "Pilotage",
        items: [
          { href: "/dashboard", label: "Cockpit gestion locative", icon: "📊" },
          { href: "/dashboard/agenda", label: "Agenda partagé", icon: "📅" },
        ],
      },
      {
        label: "Location & finance",
        items: [
          { href: "/dashboard/baux", label: "Baux", icon: "📄" },
          { href: "/dashboard/baux/indexation", label: "Indexation des loyers", icon: "📈" },
          { href: "/dashboard/quittances", label: "Finance", icon: "💶" },
        ],
      },
      { label: "Exploitation", items: [{ href: "/dashboard/exploitation", label: "Exploitation", icon: "🛠️" }] },
      { label: "Tâches", items: [{ href: "/dashboard/taches", label: "Tâches", icon: "✅" }] },
      {
        label: "Plus",
        items: [
          { href: "/dashboard/communication", label: "Communication", icon: "💬" },
          { href: "/dashboard/automatisation", label: "Automatisation", icon: "🔁" },
          { href: "/dashboard/ia", label: "Votre IA", icon: "🤖" },
          { href: "/dashboard/video-ia", label: "Vidéo IA", icon: "🎬" },
          { href: "/dashboard/notifications", label: "Notifications", icon: "🔔" },
          { href: "/dashboard/parametres", label: "Réglages", icon: "⚙️" },
          { href: "/dashboard/parametres/equipe", label: "Équipe", icon: "👥", adminOnly: true },
        ],
      },
    ],
  },
];

export function poleForPath(pathname: string): Pole {
  return POLES.find((p) => p.matches(pathname)) ?? POLES.find((p) => p.key === "gestion")!;
}

/** Libellé de page pour le fil d'Ariane de l'en-tête, déduit de la structure de nav. */
export function labelForPath(pathname: string): string {
  for (const pole of POLES) {
    for (const section of pole.sections) {
      const exact = section.items.find((i) => i.href === pathname);
      if (exact) return exact.label;
    }
  }
  const pole = poleForPath(pathname);
  // Sous-page non répertoriée (ex. /dashboard/biens/12) : rattache au lien parent le plus proche.
  let best: NavItem | undefined;
  for (const section of pole.sections) {
    for (const item of section.items) {
      if (item.href !== "/dashboard" && pathname.startsWith(item.href) && (!best || item.href.length > best.href.length)) {
        best = item;
      }
    }
  }
  return best?.label ?? pole.label;
}

export function polesForRole(role?: string): Pole[] {
  if (role === "commercial_location") return POLES.filter((p) => p.key === "location");
  return POLES.filter((p) => p.key !== undefined).sort((a, b) => {
    const order: PoleKey[] = ["pilotage", "location", "gestion"];
    return order.indexOf(a.key) - order.indexOf(b.key);
  });
}
