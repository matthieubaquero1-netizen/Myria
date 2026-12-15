/**
 * Seed script: 50 fictional beta-test clients provided by Matthieu.
 * Idempotent: safe to re-run (skips rows already inserted, matched by
 * full_name + agency_id, so running this twice never creates duplicates).
 * Does NOT touch is_demo (these are real, non-demo beta-test records —
 * is_demo stays false, so they are NOT removed by "Réinitialiser les
 * données de démonstration").
 *
 * Usage:
 *   DATABASE_URL="postgresql://..." npx tsx scripts/seed-beta-clients.ts
 */
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const POSTAL: Record<string, string> = {
  "Nîmes": "30000",
  "Montpellier": "34000",
  "Avignon": "84000",
  "Uzès": "30700",
  "Arles": "13200",
  "Marguerittes": "30320",
  "Saint-Rémy-de-Provence": "13210",
  "Alès": "30100",
  "Caissargues": "30132",
  "Béziers": "34500",
  "Les Angles": "30133",
  "Caveirac": "30820",
  "Saint-Gilles": "30800",
  "Cannes": "06400",
};

function rooms(label: string): number | null {
  const t = label.match(/T(\d)/i);
  if (t) return parseInt(t[1], 10);
  if (/studio/i.test(label)) return 1;
  return null;
}

function propType(label: string): string {
  const l = label.toLowerCase();
  if (/terrain/.test(l)) return "terrain";
  if (/local|bureau|entrep[ôo]t/.test(l)) return "local";
  if (/maison|villa|mas\b|mitoyenne|village|loft/.test(l)) return "maison";
  return "appartement";
}

function surface(label: string): number | null {
  const range = label.match(/(\d+)\s*(?:à|a)\s*(\d+)\s*m/i);
  if (range) return Math.round((parseInt(range[1], 10) + parseInt(range[2], 10)) / 2);
  const single = label.match(/(\d+(?:[.,]\d+)?)\s*m²/i);
  if (single) return parseFloat(single[1].replace(",", "."));
  return null;
}

type Row = {
  name: string;
  profil: string;
  biens: string;
  city: string;
};

const ROWS: Row[] = [
  { name: "Thomas Martin", profil: "Propriétaire bailleur", biens: "T2 – 42 m²", city: "Nîmes" },
  { name: "Sophie Bernard", profil: "Propriétaire bailleuse", biens: "T3 – 68 m²", city: "Montpellier" },
  { name: "Julien Moreau", profil: "Investisseur", biens: "T2 – 45 m² + T3 – 72 m²", city: "Avignon" },
  { name: "Camille Petit", profil: "Propriétaire", biens: "Maison – 125 m²", city: "Uzès" },
  { name: "Nicolas Robert", profil: "Investisseur SCI", biens: "4 studios – 20 à 28 m²", city: "Nîmes" },
  { name: "Émilie Richard", profil: "Locataire", biens: "T2 – 39 m²", city: "Arles" },
  { name: "Alexandre Durand", profil: "Acheteur", biens: "Recherche maison – 100 m²", city: "Marguerittes" },
  { name: "Laura Dubois", profil: "Vendeuse", biens: "T4 – 95 m²", city: "Nîmes" },
  { name: "Maxime Laurent", profil: "Propriétaire bailleur", biens: "T3 meublé – 61 m²", city: "Montpellier" },
  { name: "Manon Simon", profil: "Propriétaire", biens: "Villa – 180 m² avec piscine", city: "Saint-Rémy-de-Provence" },
  { name: "Pierre Michel", profil: "Investisseur", biens: "Immeuble de 5 appartements", city: "Alès" },
  { name: "Julie Lefebvre", profil: "Locataire", biens: "Studio – 24 m²", city: "Nîmes" },
  { name: "Antoine Garcia", profil: "Vendeur", biens: "T2 duplex – 55 m²", city: "Nîmes" },
  { name: "Chloé Roux", profil: "Propriétaire bailleuse", biens: "T1 – 28 m² + T2 – 46 m²", city: "Avignon" },
  { name: "David Vincent", profil: "SCI", biens: "Local commercial – 110 m²", city: "Nîmes" },
  { name: "Sarah Fournier", profil: "Acheteuse", biens: "Recherche T3 avec terrasse", city: "Montpellier" },
  { name: "Lucas Morel", profil: "Propriétaire bailleur", biens: "Maison mitoyenne – 90 m²", city: "Caissargues" },
  { name: "Léa Girard", profil: "Locataire", biens: "T3 – 70 m²", city: "Arles" },
  { name: "Hugo André", profil: "Investisseur", biens: "3 appartements T2", city: "Béziers" },
  { name: "Pauline Mercier", profil: "Propriétaire", biens: "Mas provençal – 220 m²", city: "Uzès" },
  { name: "Vincent Dupont", profil: "Vendeur", biens: "Terrain constructible – 850 m²", city: "Caveirac" },
  { name: "Emma Lambert", profil: "Propriétaire bailleuse", biens: "T4 – 88 m² meublé", city: "Nîmes" },
  { name: "Romain Bonnet", profil: "SCI familiale", biens: "Immeuble – 8 lots", city: "Avignon" },
  { name: "Clara François", profil: "Locataire", biens: "Maison – 105 m²", city: "Marguerittes" },
  { name: "Mathieu Martinez", profil: "Investisseur", biens: "Studio – 19 m² + T2 – 43 m²", city: "Montpellier" },
  { name: "Anaïs Legrand", profil: "Acheteuse", biens: "Recherche villa avec jardin", city: "Les Angles" },
  { name: "Frédéric Gauthier", profil: "Propriétaire bailleur", biens: "T3 – 75 m²", city: "Nîmes" },
  { name: "Marine Garcia", profil: "Vendeuse", biens: "Maison de village – 115 m²", city: "Saint-Gilles" },
  { name: "Olivier Faure", profil: "SCI", biens: "2 locaux commerciaux + 1 bureau", city: "Nîmes" },
  { name: "Inès Rousseau", profil: "Propriétaire bailleuse", biens: "T2 – 48 m²", city: "Cannes" },
  { name: "Sébastien Blanc", profil: "Investisseur", biens: "Villa divisée en 3 logements", city: "Arles" },
  { name: "Alice Guerin", profil: "Locataire", biens: "Studio étudiant – 18 m²", city: "Montpellier" },
  { name: "Guillaume Muller", profil: "Acheteur", biens: "Recherche immeuble de rapport", city: "Alès" },
  { name: "Marion Henry", profil: "Propriétaire", biens: "Appartement T5 – 120 m²", city: "Nîmes" },
  { name: "Christophe Roussel", profil: "Propriétaire bailleur", biens: "T2 – 40 m² + T4 – 91 m²", city: "Avignon" },
  { name: "Élise Nicolas", profil: "Vendeuse", biens: "Appartement atypique – 63 m²", city: "Uzès" },
  { name: "Benjamin Perrin", profil: "SCI", biens: "Résidence de 12 appartements", city: "Béziers" },
  { name: "Océane Morin", profil: "Locataire", biens: "T2 avec parking – 51 m²", city: "Nîmes" },
  { name: "Laurent Mathieu", profil: "Investisseur", biens: "Maison divisée en 2 appartements", city: "Montpellier" },
  { name: "Victoria Clément", profil: "Acheteuse", biens: "Recherche appartement T2", city: "Cannes" },
  { name: "Damien Giraud", profil: "Propriétaire bailleur", biens: "Villa – 145 m² avec piscine", city: "Saint-Rémy-de-Provence" },
  { name: "Charlotte André", profil: "Propriétaire", biens: "Loft – 95 m²", city: "Avignon" },
  { name: "Philippe Mercier", profil: "SCI", biens: "Entrepôt – 450 m²", city: "Nîmes" },
  { name: "Mélanie Lambert", profil: "Locataire", biens: "T4 – 82 m²", city: "Montpellier" },
  { name: "Éric Bonnet", profil: "Vendeur", biens: "Mas avec dépendances – 280 m²", city: "Uzès" },
  { name: "Julie Faure", profil: "Investisseuse", biens: "5 studios étudiants", city: "Montpellier" },
  { name: "Nicolas Girard", profil: "Propriétaire bailleur", biens: "Maison individuelle – 130 m²", city: "Caissargues" },
  { name: "Amandine Robert", profil: "Acheteuse", biens: "Recherche maison de village", city: "Arles" },
  { name: "Patrick Lefebvre", profil: "SCI", biens: "3 locaux commerciaux + 4 appartements", city: "Nîmes" },
  { name: "Mélissa Durand", profil: "Propriétaire bailleuse", biens: "T2 duplex – 52 m² + parking", city: "Cannes" },
];

async function getAgencyId(client: any): Promise<number> {
  const { rows } = await client.query("SELECT id FROM agencies ORDER BY id ASC LIMIT 1");
  if (!rows[0]) throw new Error("Aucune agence trouvée — créez un compte avant de lancer ce script.");
  return rows[0].id;
}

async function exists(client: any, table: string, agencyId: number, name: string) {
  const { rows } = await client.query(
    `SELECT id FROM ${table} WHERE agency_id = $1 AND full_name = $2 LIMIT 1`,
    [agencyId, name]
  );
  return rows[0]?.id ?? null;
}

async function main() {
  const client = await pool.connect();
  try {
    const agencyId = await getAgencyId(client);
    let created = 0;
    let skipped = 0;

    for (const row of ROWS) {
      const profil = row.profil.toLowerCase();
      const postal = POSTAL[row.city] ?? "";

      if (profil.includes("locataire")) {
        const already = await exists(client, "tenants", agencyId, row.name);
        if (already) { skipped++; continue; }
        await client.query(
          `INSERT INTO tenants (agency_id, full_name, is_demo) VALUES ($1, $2, false)`,
          [agencyId, row.name]
        );
        created++;
        continue;
      }

      if (profil.includes("acheteu")) {
        const already = await exists(client, "buyers", agencyId, row.name);
        if (already) { skipped++; continue; }
        await client.query(
          `INSERT INTO buyers (agency_id, full_name, criteria, is_demo) VALUES ($1, $2, $3, false)`,
          [agencyId, row.name, `${row.biens} — secteur ${row.city}`]
        );
        created++;
        continue;
      }

      // Everyone else owns at least one property/mandate: owner first.
      let ownerId = await exists(client, "owners", agencyId, row.name);
      if (!ownerId) {
        const { rows } = await client.query(
          `INSERT INTO owners (agency_id, full_name, is_demo) VALUES ($1, $2, false) RETURNING id`,
          [agencyId, row.name]
        );
        ownerId = rows[0].id;
        created++;
      } else {
        skipped++;
      }

      const isSeller = profil.includes("vendeu");
      const isLandlord = profil.includes("bailleur") || profil.includes("bailleuse");
      const isInvestor = profil.includes("investisseur") || profil.includes("investisseuse") || profil.includes("sci");

      const segments = row.biens.split("+").map((s) => s.trim());

      for (const seg of segments) {
        if (isSeller) {
          const label = `${seg} – ${row.name}`;
          const already = await client.query(
            `SELECT id FROM sale_mandates WHERE agency_id = $1 AND owner_id = $2 AND label = $3 LIMIT 1`,
            [agencyId, ownerId, label]
          );
          if (already.rows[0]) { skipped++; continue; }
          await client.query(
            `INSERT INTO sale_mandates (agency_id, owner_id, label, address, city, type, price, mandate_type, stage, is_demo)
             VALUES ($1, $2, $3, $4, $5, $6, 0, 'simple', 'mandat', false)`,
            [agencyId, ownerId, label, `Adresse à compléter – ${row.city}`, row.city, propType(seg)]
          );
          created++;
        } else {
          const label = `${seg} – ${row.name}`;
          const already = await client.query(
            `SELECT id FROM properties WHERE agency_id = $1 AND owner_id = $2 AND label = $3 LIMIT 1`,
            [agencyId, ownerId, label]
          );
          if (already.rows[0]) { skipped++; continue; }
          const status = isLandlord || isInvestor ? "loue" : "disponible";
          await client.query(
            `INSERT INTO properties (agency_id, owner_id, label, address, city, postal_code, type, surface_m2, rooms, status, is_demo)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, false)`,
            [
              agencyId,
              ownerId,
              label,
              `Adresse à compléter – ${row.city}`,
              row.city,
              postal,
              propType(seg),
              surface(seg),
              rooms(seg),
              status,
            ]
          );
          created++;
        }
      }
    }

    console.log(`Terminé. ${created} lignes créées, ${skipped} déjà présentes (ignorées).`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
