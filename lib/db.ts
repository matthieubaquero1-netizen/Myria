import { Pool } from "pg";

const connectionString =
  process.env.POSTGRES_URL ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL;

if (!connectionString && process.env.NODE_ENV !== "test") {
  console.warn(
    "[myria] Aucune variable POSTGRES_URL / DATABASE_URL trouvée. " +
      "Sur Vercel : ajoutez une base Postgres depuis l'onglet Storage de votre projet."
  );
}

const pool = new Pool({
  connectionString,
  ssl: connectionString ? { rejectUnauthorized: false } : undefined,
});

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS agencies (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'collaborateur',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS owners (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  address TEXT,
  portal_token TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tenants (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  portal_token TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS properties (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  owner_id INTEGER REFERENCES owners(id) ON DELETE SET NULL,
  label TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT,
  postal_code TEXT,
  type TEXT NOT NULL DEFAULT 'appartement',
  surface_m2 DOUBLE PRECISION,
  rooms INTEGER,
  status TEXT NOT NULL DEFAULT 'disponible',
  estimated_value DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leases (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  rent_amount DOUBLE PRECISION NOT NULL,
  charges_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  deposit_amount DOUBLE PRECISION DEFAULT 0,
  start_date TEXT NOT NULL,
  end_date TEXT,
  irl_index DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'actif',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS receipts (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  lease_id INTEGER NOT NULL REFERENCES leases(id) ON DELETE CASCADE,
  period TEXT NOT NULL,
  rent_amount DOUBLE PRECISION NOT NULL,
  charges_amount DOUBLE PRECISION NOT NULL,
  total_amount DOUBLE PRECISION NOT NULL,
  status TEXT NOT NULL DEFAULT 'emise',
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at TIMESTAMPTZ,
  UNIQUE(lease_id, period)
);

CREATE TABLE IF NOT EXISTS condos (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  lots_count INTEGER NOT NULL DEFAULT 0,
  annual_budget DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS condo_calls (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  condo_id INTEGER NOT NULL REFERENCES condos(id) ON DELETE CASCADE,
  quarter TEXT NOT NULL,
  amount DOUBLE PRECISION NOT NULL,
  status TEXT NOT NULL DEFAULT 'emis',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Pôle Transaction
CREATE TABLE IF NOT EXISTS sale_mandates (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  owner_id INTEGER REFERENCES owners(id) ON DELETE SET NULL,
  label TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT,
  type TEXT NOT NULL DEFAULT 'appartement',
  price DOUBLE PRECISION NOT NULL DEFAULT 0,
  mandate_type TEXT NOT NULL DEFAULT 'simple',
  stage TEXT NOT NULL DEFAULT 'prospection',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS buyers (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  budget_max DOUBLE PRECISION,
  criteria TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS visits (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  mandate_id INTEGER NOT NULL REFERENCES sale_mandates(id) ON DELETE CASCADE,
  buyer_id INTEGER NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
  visit_date TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS offers (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  mandate_id INTEGER NOT NULL REFERENCES sale_mandates(id) ON DELETE CASCADE,
  buyer_id INTEGER NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
  amount DOUBLE PRECISION NOT NULL,
  status TEXT NOT NULL DEFAULT 'en_attente',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Profils commerciaux (Location & Transaction uniquement) + CA individuel
ALTER TABLE users ADD COLUMN IF NOT EXISTS pole TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'actif';
ALTER TABLE users ADD COLUMN IF NOT EXISTS invite_token TEXT UNIQUE;

ALTER TABLE sale_mandates ADD COLUMN IF NOT EXISTS agent_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE sale_mandates ADD COLUMN IF NOT EXISTS commission_pct DOUBLE PRECISION NOT NULL DEFAULT 4;

ALTER TABLE leases ADD COLUMN IF NOT EXISTS agent_id INTEGER REFERENCES users(id) ON DELETE SET NULL;

-- Moteur de tâches (Mon cockpit / phase 1 du cahier des charges)
CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
  category TEXT NOT NULL DEFAULT 'autre',
  priority TEXT NOT NULL DEFAULT 'normale',
  status TEXT NOT NULL DEFAULT 'a_traiter',
  origin TEXT NOT NULL DEFAULT 'manuelle',
  assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
  due_date DATE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Workflow de remise en location (bouton "Remettre en location" du cockpit)
CREATE TABLE IF NOT EXISTS relocations (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'en_cours',
  step1_edl_recupere BOOLEAN NOT NULL DEFAULT false,
  step1_travaux_verifies BOOLEAN NOT NULL DEFAULT false,
  step1_nettoyage_fait BOOLEAN NOT NULL DEFAULT false,
  step1_diagnostics_verifies BOOLEAN NOT NULL DEFAULT false,
  target_rent DOUBLE PRECISION,
  target_charges DOUBLE PRECISION,
  target_deposit DOUBLE PRECISION,
  lease_type TEXT DEFAULT 'nue',
  furnished BOOLEAN NOT NULL DEFAULT false,
  listing_description TEXT,
  published_at TIMESTAMPTZ,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS rental_candidates (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  relocation_id INTEGER NOT NULL REFERENCES relocations(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'nouveau',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Mode démonstration : toutes les données de démo sont marquées is_demo = true,
-- rattachées à l'agence de l'utilisateur qui les charge, et jamais mélangées
-- avec ses données réelles (filtrage explicite partout où c'est affiché).
ALTER TABLE owners ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE sale_mandates ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE buyers ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE offers ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE agencies ADD COLUMN IF NOT EXISTS demo_loaded_at TIMESTAMPTZ;

-- Honoraires par métier : location (frais uniques à la signature du bail)
-- et gestion (% des loyers encaissés, configurable par bail).
ALTER TABLE leases ADD COLUMN IF NOT EXISTS location_fee DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS gestion_fee_pct DOUBLE PRECISION NOT NULL DEFAULT 8;

-- Agenda partagé : un seul calendrier par agence, visible par tous les profils
-- (admin, commercial location, commercial transaction, gestion).
CREATE TABLE IF NOT EXISTS agenda_events (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'autre',
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ,
  all_day BOOLEAN NOT NULL DEFAULT false,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_agenda_events_agency_start ON agenda_events(agency_id, start_at);

-- Fiche d'identité de l'agence (checklist d'onboarding + conformité loi Hoguet).
ALTER TABLE agencies ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE agencies ADD COLUMN IF NOT EXISTS siret TEXT;
ALTER TABLE agencies ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE agencies ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE agencies ADD COLUMN IF NOT EXISTS iban TEXT;
ALTER TABLE agencies ADD COLUMN IF NOT EXISTS carte_pro_number TEXT;
ALTER TABLE agencies ADD COLUMN IF NOT EXISTS caisse_garantie TEXT;
ALTER TABLE agencies ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'gratuit';

-- Demandes d'appel de 30 min depuis la version gratuite (levier de closing côté vendeur Myria).
CREATE TABLE IF NOT EXISTS call_requests (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  requested_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  availability TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'nouveau',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_call_requests_created ON call_requests(created_at DESC);

-- Bail commercial (3/6/9) : un bail peut être 'habitation' ou 'commercial'.
-- Les clauses spécifiques au commercial (destination, durée ferme, clause
-- résolutoire, charges refacturables) ne s'affichent que pour ce type.
ALTER TABLE leases ADD COLUMN IF NOT EXISTS bail_category TEXT NOT NULL DEFAULT 'habitation';
ALTER TABLE leases ADD COLUMN IF NOT EXISTS destination TEXT;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS duree_ferme_annees INTEGER;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS clause_resolutoire BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS charges_refacturables TEXT;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS rent_ht BOOLEAN NOT NULL DEFAULT false;

-- Indexation des loyers : chaque bail référence un indice (IRL pour l'habitation,
-- ILC/ILAT possibles pour le commercial), avec la valeur et le trimestre captés
-- à la signature (ou lors de la dernière révision), et la date anniversaire
-- de la prochaine révision. L'agence saisit elle-même les valeurs d'indice
-- publiées par l'INSEE (pas de flux officiel automatique) dans rent_indices.
ALTER TABLE leases ADD COLUMN IF NOT EXISTS indice_type TEXT NOT NULL DEFAULT 'IRL';
ALTER TABLE leases ADD COLUMN IF NOT EXISTS indice_reference_valeur DOUBLE PRECISION;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS indice_reference_trimestre TEXT;
-- TEXT (pas DATE) volontairement : évite le décalage de fuseau horaire que pg
-- introduit en convertissant une colonne DATE en objet JS Date local (même
-- convention que start_date / end_date ci-dessus).
ALTER TABLE leases ADD COLUMN IF NOT EXISTS prochaine_revision_date TEXT;

CREATE TABLE IF NOT EXISTS rent_indices (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  index_type TEXT NOT NULL,
  quarter TEXT NOT NULL,
  value DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(agency_id, index_type, quarter)
);

CREATE TABLE IF NOT EXISTS rent_revisions (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  lease_id INTEGER NOT NULL REFERENCES leases(id) ON DELETE CASCADE,
  old_rent DOUBLE PRECISION NOT NULL,
  new_rent DOUBLE PRECISION NOT NULL,
  old_index_value DOUBLE PRECISION NOT NULL,
  new_index_value DOUBLE PRECISION NOT NULL,
  index_type TEXT NOT NULL,
  quarter TEXT NOT NULL,
  applied_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_rent_revisions_lease ON rent_revisions(lease_id);

-- Photos des biens (stockage réel sur Vercel Blob ; blob_pathname sert à
-- supprimer le fichier côté stockage quand la photo est retirée).
CREATE TABLE IF NOT EXISTS property_photos (
  id SERIAL PRIMARY KEY,
  agency_id INTEGER NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  blob_pathname TEXT,
  category TEXT NOT NULL DEFAULT 'autre',
  is_cover BOOLEAN NOT NULL DEFAULT false,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_property_photos_property ON property_photos(property_id, position);

-- Préférence d'affichage du catalogue (grille visuelle ou table compacte),
-- mémorisée par utilisateur.
ALTER TABLE users ADD COLUMN IF NOT EXISTS biens_view_mode TEXT NOT NULL DEFAULT 'grid';

-- Pour le tri "récemment mis à jour" du catalogue de biens.
ALTER TABLE properties ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Fiche bien détaillée : description, étage, équipements.
ALTER TABLE properties ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS floor TEXT;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS features TEXT;
`;

let initPromise: Promise<void> | null = null;

async function ensureSchema() {
  if (!initPromise) {
    initPromise = pool.query(SCHEMA_SQL).then(
      () => undefined,
      (err) => {
        initPromise = null;
        throw err;
      }
    );
  }
  await initPromise;
}

export async function query<T = any>(text: string, params: any[] = []): Promise<T[]> {
  await ensureSchema();
  const res = await pool.query(text, params);
  return res.rows as T[];
}

export async function queryOne<T = any>(text: string, params: any[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return (rows[0] as T) ?? null;
}

export default pool;
