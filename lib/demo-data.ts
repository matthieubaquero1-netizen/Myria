// Générateur de données de démonstration pour Myria — déterministe (pas d'aléatoire),
// pour que le volume et le contenu soient reproductibles d'un chargement à l'autre.

const FIRST_NAMES = [
  "Jean", "Marie", "Pierre", "Sophie", "Luc", "Claire", "Marc", "Nathalie", "Paul", "Isabelle",
  "Thomas", "Camille", "Antoine", "Julie", "Nicolas", "Sarah", "Vincent", "Emma", "Julien", "Laura",
  "Alexandre", "Chloé", "David", "Léa", "François", "Manon", "Olivier", "Audrey", "Guillaume", "Elodie",
];
const LAST_NAMES = [
  "Martin", "Bernard", "Dubois", "Thomas", "Robert", "Richard", "Petit", "Durand", "Leroy", "Moreau",
  "Simon", "Laurent", "Lefebvre", "Michel", "Garcia", "David", "Bertrand", "Roux", "Vincent", "Fontaine",
  "Chevalier", "Robin", "Masson", "Sanchez", "Gerard", "Nguyen", "Blanchard", "Giraud", "Gauthier", "Perrin",
];
const SCI_NAMES = ["SCI Les Oliviers", "SCI Horizon Sud", "SCI Les Arènes", "SCI Mistral Invest", "SCI Val de Cèze"];
const COMPANY_NAMES = ["Soléa Immobilier SARL", "Provence Patrimoine SAS", "Camargue Invest SCI", "Occitanie Foncière SAS"];
const CITIES = ["Nîmes", "Montpellier", "Avignon", "Arles", "Uzès", "Alès", "Béziers", "Cannes", "Saint-Rémy-de-Provence", "Beaucaire"];
const STREETS = ["rue de la République", "avenue Jean Jaurès", "impasse des Lavandes", "chemin des Oliviers", "rue Gambetta", "boulevard Victor Hugo", "allée des Micocouliers", "rue des Halles"];
const PROPERTY_TYPES = ["studio", "appartement", "appartement", "maison", "maison", "local", "terrain"];
const LABELS_BY_TYPE: Record<string, string[]> = {
  studio: ["Studio Centre-ville", "Studio meublé", "Studio rénové"],
  appartement: ["T2 lumineux", "T3 avec balcon", "T4 duplex", "T5 familial", "Loft atypique", "Appartement vue dégagée"],
  maison: ["Maison de village", "Villa avec piscine", "Mas provençal", "Maison T5 avec jardin"],
  local: ["Local commercial", "Bureaux rénovés", "Entrepôt logistique"],
  terrain: ["Terrain constructible", "Terrain viabilisé"],
};

function pick<T>(arr: T[], i: number): T {
  return arr[i % arr.length];
}

export function buildDemoDataset() {
  // ---- Clients : 20 propriétaires, 15 locataires, 15 acheteurs/prospects = 50 ----
  const owners = Array.from({ length: 20 }, (_, i) => {
    if (i % 7 === 6) return { full_name: pick(SCI_NAMES, i), email: `contact${i}@sci-demo.fr`, phone: `06${(10000000 + i * 137).toString().slice(0, 8)}`, kind: "sci" };
    if (i % 7 === 5) return { full_name: pick(COMPANY_NAMES, i), email: `contact${i}@societe-demo.fr`, phone: `06${(20000000 + i * 219).toString().slice(0, 8)}`, kind: "societe" };
    if (i % 5 === 4) {
      const a = pick(FIRST_NAMES, i), b = pick(LAST_NAMES, i + 3);
      return { full_name: `M. et Mme ${b} (indivision)`, email: `${a.toLowerCase()}.${b.toLowerCase()}@demo-mail.fr`, phone: `06${(30000000 + i * 311).toString().slice(0, 8)}`, kind: "indivision" };
    }
    const f = pick(FIRST_NAMES, i), l = pick(LAST_NAMES, i);
    return { full_name: `${f} ${l}`, email: `${f.toLowerCase()}.${l.toLowerCase()}@demo-mail.fr`, phone: `06${(40000000 + i * 97).toString().slice(0, 8)}`, kind: i % 3 === 0 ? "investisseur" : "particulier" };
  });

  const tenants = Array.from({ length: 15 }, (_, i) => {
    const f = pick(FIRST_NAMES, i + 10), l = pick(LAST_NAMES, i + 10);
    return { full_name: `${f} ${l}`, email: `${f.toLowerCase()}.${l.toLowerCase()}@demo-locataire.fr`, phone: `07${(50000000 + i * 173).toString().slice(0, 8)}` };
  });

  const buyers = Array.from({ length: 15 }, (_, i) => {
    const f = pick(FIRST_NAMES, i + 20), l = pick(LAST_NAMES, i + 20);
    return {
      full_name: `${f} ${l}`,
      email: `${f.toLowerCase()}.${l.toLowerCase()}@demo-acheteur.fr`,
      phone: `06${(60000000 + i * 233).toString().slice(0, 8)}`,
      budget_max: 150000 + (i % 10) * 45000,
      criteria: i % 3 === 0 ? "T3/T4, jardin, proche centre-ville" : i % 3 === 1 ? "Investissement locatif, petite surface" : "Maison avec extérieur, budget serré",
    };
  });

  // ---- 70 biens, statuts et scénarios variés ----
  // Statuts cycliques : loué (le plus courant), disponible (à remettre en location), vendu, en_syndic.
  const STATUS_CYCLE = ["loue", "loue", "loue", "disponible", "loue", "vendu", "loue", "disponible", "loue", "loue"];
  const properties = Array.from({ length: 70 }, (_, i) => {
    const type = pick(PROPERTY_TYPES, i);
    const label = pick(LABELS_BY_TYPE[type], i);
    const city = pick(CITIES, i);
    const street = pick(STREETS, i);
    const surface = type === "terrain" ? 300 + (i % 10) * 80 : type === "maison" ? 90 + (i % 8) * 15 : type === "local" ? 60 + (i % 6) * 40 : 20 + (i % 6) * 12;
    const rooms = type === "terrain" ? null : 1 + (i % 5);
    const status = pick(STATUS_CYCLE, i);
    const value = type === "terrain" ? 80000 + (i % 10) * 15000 : type === "maison" ? 220000 + (i % 10) * 28000 : type === "local" ? 180000 + (i % 8) * 35000 : 95000 + (i % 10) * 18000;
    return {
      label: `${label} ${i + 1}`,
      address: `${(i % 90) + 1} ${street}`,
      city,
      postal_code: `30${(100 + (i % 9) * 10).toString().padStart(3, "0")}`,
      type,
      surface_m2: surface,
      rooms,
      status,
      estimated_value: value,
      // loyer de base pour les biens loués/à relouer (pas pertinent pour terrain/vendu)
      rent: type === "terrain" ? null : Math.round((value * 0.0045) / 10) * 10,
    };
  });

  // ---- 15 mandats de transaction, étapes variées ----
  const STAGE_CYCLE = ["prospection", "mandat", "visites", "offre", "vendu", "mandat", "visites"];
  const mandates = Array.from({ length: 15 }, (_, i) => {
    const type = pick(PROPERTY_TYPES, i + 3);
    const label = pick(LABELS_BY_TYPE[type], i + 2);
    const city = pick(CITIES, i + 4);
    return {
      label: `${label} ${i + 1}`,
      address: `${(i % 60) + 1} ${pick(STREETS, i + 2)}`,
      city,
      type,
      price: 140000 + (i % 12) * 32000,
      mandate_type: i % 3 === 0 ? "exclusif" : "simple",
      stage: pick(STAGE_CYCLE, i),
    };
  });

  return { owners, tenants, buyers, properties, mandates };
}
