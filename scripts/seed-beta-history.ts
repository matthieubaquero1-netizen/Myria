/**
 * Donne une profondeur historique aux 50 clients beta déjà insérés
 * (scripts/seed-beta-clients.ts) : baux démarrés il y a 6 à 11 mois,
 * une quittance par mois écoulé (la plupart payées, quelques impayés
 * réalistes), et quelques tâches passées/en cours.
 *
 * Hypothèse assumée et à ajuster si tu as un vrai barème :
 * loyer ≈ 12,5 €/m² (zone Nîmes/Gard), charges ≈ 10% du loyer,
 * dépôt de garantie = 1 mois de loyer.
 *
 * Les 9 locataires de la liste sont rattachés aux biens "loué" des
 * propriétaires-bailleurs/investisseurs de la même liste (et non à
 * des biens inventés), pour générer des baux réels sans fabriquer
 * de nouvelles personnes.
 *
 * Idempotent : relancer ne recrée pas les baux déjà présents (matché
 * par property_id+tenant_id), ni les quittances déjà émises pour une
 * période donnée (contrainte ON CONFLICT (lease_id, period)).
 *
 * Usage : DATABASE_URL="postgresql://..." npx tsx scripts/seed-beta-history.ts
 */
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function monthsAgo(n: number): Date {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  d.setDate(5 + (n % 10)); // jour de signature varié, pas toujours le 1er
  return d;
}

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function period(d: Date): string {
  return d.toISOString().slice(0, 7); // YYYY-MM
}

async function main() {
  const client = await pool.connect();
  try {
    const { rows: agencies } = await client.query("SELECT id FROM agencies ORDER BY id ASC LIMIT 1");
    if (!agencies[0]) throw new Error("Aucune agence trouvée.");
    const agencyId = agencies[0].id;

    const { rows: properties } = await client.query(
      `SELECT id, surface_m2, label FROM properties
       WHERE agency_id = $1 AND is_demo = false AND status = 'loue'
       ORDER BY id ASC`,
      [agencyId]
    );
    const { rows: tenants } = await client.query(
      `SELECT id, full_name FROM tenants WHERE agency_id = $1 AND is_demo = false ORDER BY id ASC`,
      [agencyId]
    );

    if (tenants.length === 0) {
      console.log("Aucun locataire trouvé — lance d'abord seed-beta-clients.ts.");
      return;
    }

    let leasesCreated = 0;
    let receiptsCreated = 0;
    let tasksCreated = 0;

    for (let i = 0; i < properties.length; i++) {
      const prop = properties[i];
      const tenant = tenants[i % tenants.length];

      const already = await client.query(
        `SELECT id FROM leases WHERE agency_id = $1 AND property_id = $2 AND tenant_id = $3 LIMIT 1`,
        [agencyId, prop.id, tenant.id]
      );
      let leaseId: number;
      let startDate: Date;
      let monthsElapsed: number;

      if (already.rows[0]) {
        leaseId = already.rows[0].id;
        const { rows: l } = await client.query(`SELECT start_date FROM leases WHERE id = $1`, [leaseId]);
        startDate = new Date(l[0].start_date);
        monthsElapsed =
          (new Date().getFullYear() - startDate.getFullYear()) * 12 +
          (new Date().getMonth() - startDate.getMonth());
      } else {
        monthsElapsed = 6 + (i % 6); // 6 à 11 mois d'ancienneté
        startDate = monthsAgo(monthsElapsed);
        const surface = Number(prop.surface_m2) || 50;
        const rent = Math.round((surface * 12.5) / 5) * 5; // arrondi au multiple de 5
        const charges = Math.round(rent * 0.1);

        const { rows: inserted } = await client.query(
          `INSERT INTO leases (agency_id, property_id, tenant_id, rent_amount, charges_amount, deposit_amount, start_date, status, is_demo)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'actif', false) RETURNING id`,
          [agencyId, prop.id, tenant.id, rent, charges, rent, iso(startDate)]
        );
        leaseId = inserted[0].id;
        leasesCreated++;
      }

      const { rows: leaseRow } = await client.query(
        `SELECT rent_amount, charges_amount FROM leases WHERE id = $1`,
        [leaseId]
      );
      const rent = Number(leaseRow[0].rent_amount);
      const charges = Number(leaseRow[0].charges_amount);

      for (let m = monthsElapsed; m >= 0; m--) {
        const periodDate = monthsAgo(m);
        const per = period(periodDate);
        const isCurrentMonth = m === 0;
        const isLate = isCurrentMonth && i % 4 === 0; // ~1 propriété sur 4 : impayé du mois en cours
        const status = isLate ? "emise" : "payee";
        const paidAt = isLate ? null : iso(new Date(periodDate.getTime() + 4 * 24 * 3600 * 1000));

        const result = await client.query(
          `INSERT INTO receipts (agency_id, lease_id, period, rent_amount, charges_amount, total_amount, status, paid_at, is_demo)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, false)
           ON CONFLICT (lease_id, period) DO NOTHING
           RETURNING id`,
          [agencyId, leaseId, per, rent, charges, rent + charges, status, paidAt]
        );
        if (result.rows[0]) receiptsCreated++;
      }

      // Une tâche passée (traitée) tous les 3 biens, une en cours tous les 5.
      if (i % 3 === 0) {
        const exists = await client.query(
          `SELECT id FROM tasks WHERE agency_id = $1 AND property_id = $2 AND title = $3 LIMIT 1`,
          [agencyId, prop.id, "État des lieux d'entrée réalisé"]
        );
        if (!exists.rows[0]) {
          await client.query(
            `INSERT INTO tasks (agency_id, property_id, title, category, priority, status, origin, due_date)
             VALUES ($1, $2, $3, 'administratif', 'normale', 'traitee', 'manuelle', $4)`,
            [agencyId, prop.id, "État des lieux d'entrée réalisé", iso(startDate)]
          );
          tasksCreated++;
        }
      }
      if (i % 5 === 0) {
        const title = i % 4 === 0 ? "Relancer le locataire pour impayé" : "Vérifier l'échéance du bail";
        const exists = await client.query(
          `SELECT id FROM tasks WHERE agency_id = $1 AND property_id = $2 AND title = $3 LIMIT 1`,
          [agencyId, prop.id, title]
        );
        if (!exists.rows[0]) {
          const due = new Date();
          due.setDate(due.getDate() + (i % 10) - 3); // certaines en retard, d'autres à venir
          await client.query(
            `INSERT INTO tasks (agency_id, property_id, title, category, priority, status, origin, due_date)
             VALUES ($1, $2, $3, 'suivi_locatif', $4, 'a_traiter', 'manuelle', $5)`,
            [agencyId, prop.id, title, i % 4 === 0 ? "haute" : "normale", iso(due)]
          );
          tasksCreated++;
        }
      }
    }

    console.log(
      `Terminé. ${leasesCreated} baux créés, ${receiptsCreated} quittances créées, ${tasksCreated} tâches créées (sur ${properties.length} biens loués, ${tenants.length} locataires).`
    );
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
