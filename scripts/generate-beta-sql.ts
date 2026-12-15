/**
 * Génère un fichier .sql unique, autonome, à coller dans l'éditeur SQL
 * de Neon (ou tout autre client Postgres). Il :
 *  1) met le schéma à jour (idempotent, IF NOT EXISTS partout),
 *  2) insère les 50 clients beta (vraies données, is_demo = false),
 *  3) crée des baux démarrés il y a 6 à 11 mois, une quittance par mois
 *     écoulé (la plupart payées, un impayé réaliste de temps en temps),
 *     et quelques tâches passées/en cours.
 *
 * Tout est protégé par des gardes "WHERE NOT EXISTS" / "ON CONFLICT" :
 * on peut exécuter ce fichier plusieurs fois sans jamais créer de doublon,
 * et il ne touche à aucune ligne existante.
 *
 * Usage : npx tsx scripts/generate-beta-sql.ts > /tmp/beta.sql
 */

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

function esc(s: string): string {
  return s.replace(/'/g, "''");
}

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

type Row = { name: string; profil: string; biens: string; city: string };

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

const out: string[] = [];
out.push(`-- ============================================================`);
out.push(`-- Myria — seed beta, partie 1/2 : schéma + 50 clients`);
out.push(`-- Généré automatiquement. Idempotent : peut être relancé sans`);
out.push(`-- créer de doublon ni toucher aux données existantes.`);
out.push(`-- Une seule commande (DO $$ ... $$) : compatible avec l'éditeur`);
out.push(`-- SQL de Neon, qui n'accepte qu'une commande par exécution.`);
out.push(`-- ============================================================`);
out.push(``);
out.push(`DO $outer$`);
out.push(`DECLARE`);
out.push(`  v_agency_id INT;`);
out.push(`  v_owner_id INT;`);
out.push(`BEGIN`);
out.push(`  -- 1) Schéma à jour (sans effet si déjà appliqué)`);
out.push(`  EXECUTE 'ALTER TABLE owners ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false';`);
out.push(`  EXECUTE 'ALTER TABLE tenants ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false';`);
out.push(`  EXECUTE 'ALTER TABLE properties ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false';`);
out.push(`  EXECUTE 'ALTER TABLE leases ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false';`);
out.push(`  EXECUTE 'ALTER TABLE receipts ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false';`);
out.push(`  EXECUTE 'ALTER TABLE sale_mandates ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false';`);
out.push(`  EXECUTE 'ALTER TABLE buyers ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false';`);
out.push(`  EXECUTE 'ALTER TABLE visits ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false';`);
out.push(`  EXECUTE 'ALTER TABLE offers ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false';`);
out.push(`  EXECUTE 'ALTER TABLE tasks ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false';`);
out.push(`  EXECUTE 'ALTER TABLE agencies ADD COLUMN IF NOT EXISTS demo_loaded_at TIMESTAMPTZ';`);
out.push(``);
out.push(`  -- 2) Les 50 clients + leurs biens (vraies données, is_demo = false)`);
out.push(`  SELECT id INTO v_agency_id FROM agencies ORDER BY id ASC LIMIT 1;`);
out.push(`  IF v_agency_id IS NULL THEN RAISE EXCEPTION 'Aucune agence trouvée — créez un compte avant de lancer ce script.'; END IF;`);
out.push(``);

const landlordProps: { ownerName: string; label: string; city: string }[] = [];

for (const row of ROWS) {
  const p = row.profil.toLowerCase();
  const postal = POSTAL[row.city] ?? "";

  if (p.includes("locataire")) {
    out.push(`  IF NOT EXISTS (SELECT 1 FROM tenants WHERE agency_id = v_agency_id AND full_name = '${esc(row.name)}') THEN`);
    out.push(`    INSERT INTO tenants (agency_id, full_name, is_demo) VALUES (v_agency_id, '${esc(row.name)}', false);`);
    out.push(`  END IF;`);
    continue;
  }

  if (p.includes("acheteu")) {
    out.push(`  IF NOT EXISTS (SELECT 1 FROM buyers WHERE agency_id = v_agency_id AND full_name = '${esc(row.name)}') THEN`);
    out.push(
      `    INSERT INTO buyers (agency_id, full_name, criteria, is_demo) VALUES (v_agency_id, '${esc(row.name)}', '${esc(row.biens + " — secteur " + row.city)}', false);`
    );
    out.push(`  END IF;`);
    continue;
  }

  out.push(`  IF NOT EXISTS (SELECT 1 FROM owners WHERE agency_id = v_agency_id AND full_name = '${esc(row.name)}') THEN`);
  out.push(`    INSERT INTO owners (agency_id, full_name, is_demo) VALUES (v_agency_id, '${esc(row.name)}', false);`);
  out.push(`  END IF;`);
  out.push(`  SELECT id INTO v_owner_id FROM owners WHERE agency_id = v_agency_id AND full_name = '${esc(row.name)}';`);

  const isSeller = p.includes("vendeu");
  const isLandlord = p.includes("bailleur") || p.includes("bailleuse");
  const isInvestor = p.includes("investisseur") || p.includes("investisseuse") || p.includes("sci");
  const segments = row.biens.split("+").map((s) => s.trim());

  for (const seg of segments) {
    const label = esc(`${seg} – ${row.name}`);
    if (isSeller) {
      out.push(`  IF NOT EXISTS (SELECT 1 FROM sale_mandates WHERE agency_id = v_agency_id AND owner_id = v_owner_id AND label = '${label}') THEN`);
      out.push(
        `    INSERT INTO sale_mandates (agency_id, owner_id, label, address, city, type, price, mandate_type, stage, is_demo) VALUES (v_agency_id, v_owner_id, '${label}', 'Adresse à compléter – ${esc(row.city)}', '${esc(row.city)}', '${propType(seg)}', 0, 'simple', 'mandat', false);`
      );
      out.push(`  END IF;`);
    } else {
      const status = isLandlord || isInvestor ? "loue" : "disponible";
      const surf = surface(seg);
      const rm = rooms(seg);
      out.push(`  IF NOT EXISTS (SELECT 1 FROM properties WHERE agency_id = v_agency_id AND owner_id = v_owner_id AND label = '${label}') THEN`);
      out.push(
        `    INSERT INTO properties (agency_id, owner_id, label, address, city, postal_code, type, surface_m2, rooms, status, is_demo) VALUES (v_agency_id, v_owner_id, '${label}', 'Adresse à compléter – ${esc(row.city)}', '${esc(row.city)}', '${postal}', '${propType(seg)}', ${surf ?? "NULL"}, ${rm ?? "NULL"}, '${status}', false);`
      );
      out.push(`  END IF;`);
      if (status === "loue") landlordProps.push({ ownerName: row.name, label, city: row.city });
    }
  }
  out.push(``);
}

out.push(`END $outer$;`);
out.push(``);

// --- Historique : baux + quittances + tâches ---
const tenantNames = ROWS.filter((r) => r.profil.toLowerCase().includes("locataire")).map((r) => r.name);

out.push(`-- 3) Historique : baux démarrés il y a 6 à 11 mois, quittances mensuelles,`);
out.push(`--    quelques tâches passées/en cours. Loyer estimé à 12,5 €/m² (zone`);
out.push(`--    Nîmes/Gard) — à corriger toi-même si tu as un vrai barème.`);
out.push(`DO $hist$`);
out.push(`DECLARE`);
out.push(`  v_agency_id INT;`);
out.push(`  v_tenant_id INT;`);
out.push(`  v_property_id INT;`);
out.push(`  v_lease_id INT;`);
out.push(`  v_rent NUMERIC;`);
out.push(`  v_charges NUMERIC;`);
out.push(`  v_surface NUMERIC;`);
out.push(`  v_start DATE;`);
out.push(`  v_months_ago INT;`);
out.push(`  v_period DATE;`);
out.push(`  v_is_late BOOLEAN;`);
out.push(`  v_idx INT := 0;`);
out.push(`BEGIN`);
out.push(`  SELECT id INTO v_agency_id FROM agencies ORDER BY id ASC LIMIT 1;`);
out.push(``);

for (let i = 0; i < landlordProps.length; i++) {
  const prop = landlordProps[i];
  const tenantName = tenantNames[i % tenantNames.length];
  const monthsAgoVal = 6 + (i % 6);

  out.push(`  v_idx := ${i};`);
  out.push(`  SELECT id INTO v_tenant_id FROM tenants WHERE agency_id = v_agency_id AND full_name = '${esc(tenantName)}';`);
  out.push(`  SELECT id, surface_m2 INTO v_property_id, v_surface FROM properties WHERE agency_id = v_agency_id AND label = '${prop.label}';`);
  out.push(`  IF v_property_id IS NOT NULL AND v_tenant_id IS NOT NULL THEN`);
  out.push(`    SELECT id INTO v_lease_id FROM leases WHERE agency_id = v_agency_id AND property_id = v_property_id AND tenant_id = v_tenant_id;`);
  out.push(`    IF v_lease_id IS NULL THEN`);
  out.push(`      v_rent := ROUND((COALESCE(v_surface, 50) * 12.5) / 5) * 5;`);
  out.push(`      v_charges := ROUND(v_rent * 0.1);`);
  out.push(`      v_start := (CURRENT_DATE - (${monthsAgoVal} || ' months')::interval)::date;`);
  out.push(`      v_start := date_trunc('month', v_start) + (5 + (${i} % 10)) * interval '1 day';`);
  out.push(
    `      INSERT INTO leases (agency_id, property_id, tenant_id, rent_amount, charges_amount, deposit_amount, start_date, status, is_demo) VALUES (v_agency_id, v_property_id, v_tenant_id, v_rent, v_charges, v_rent, v_start::text, 'actif', false) RETURNING id INTO v_lease_id;`
  );
  out.push(`    ELSE`);
  out.push(`      SELECT rent_amount, charges_amount, start_date::date INTO v_rent, v_charges, v_start FROM leases WHERE id = v_lease_id;`);
  out.push(`    END IF;`);
  out.push(``);
  out.push(`    FOR m IN REVERSE ${monthsAgoVal}..0 LOOP`);
  out.push(`      v_period := date_trunc('month', CURRENT_DATE - (m || ' months')::interval)::date;`);
  out.push(`      v_is_late := (m = 0 AND ${i} % 4 = 0);`);
  out.push(
    `      INSERT INTO receipts (agency_id, lease_id, period, rent_amount, charges_amount, total_amount, status, paid_at, is_demo) VALUES (v_agency_id, v_lease_id, to_char(v_period, 'YYYY-MM'), v_rent, v_charges, v_rent + v_charges, CASE WHEN v_is_late THEN 'emise' ELSE 'payee' END, CASE WHEN v_is_late THEN NULL ELSE (v_period + interval '4 days') END, false) ON CONFLICT (lease_id, period) DO NOTHING;`
  );
  out.push(`    END LOOP;`);
  out.push(``);
  if (i % 3 === 0) {
    out.push(`    IF NOT EXISTS (SELECT 1 FROM tasks WHERE agency_id = v_agency_id AND property_id = v_property_id AND title = 'État des lieux d''entrée réalisé') THEN`);
    out.push(
      `      INSERT INTO tasks (agency_id, property_id, title, category, priority, status, origin, due_date) VALUES (v_agency_id, v_property_id, 'État des lieux d''entrée réalisé', 'administratif', 'normale', 'traitee', 'manuelle', v_start);`
    );
    out.push(`    END IF;`);
  }
  if (i % 5 === 0) {
    const title = i % 4 === 0 ? "Relancer le locataire pour impayé" : "Vérifier l'échéance du bail";
    out.push(`    IF NOT EXISTS (SELECT 1 FROM tasks WHERE agency_id = v_agency_id AND property_id = v_property_id AND title = '${esc(title)}') THEN`);
    out.push(
      `      INSERT INTO tasks (agency_id, property_id, title, category, priority, status, origin, due_date) VALUES (v_agency_id, v_property_id, '${esc(title)}', 'suivi_locatif', '${i % 4 === 0 ? "haute" : "normale"}', 'a_traiter', 'manuelle', CURRENT_DATE + ${(i % 10) - 3});`
    );
    out.push(`    END IF;`);
  }
  out.push(`  END IF;`);
  out.push(``);
}

out.push(`END $hist$;`);

console.log(out.join("\n"));
