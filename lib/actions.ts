"use server";

import { query, queryOne } from "./db";
import { createSession, destroySession, getSession, hashPassword, verifyPassword } from "./auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { isMyriaOwner } from "./rbac";

async function requireAgency() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

// ---------- AUTH ----------

export async function signupAction(formData: FormData) {
  const agencyName = String(formData.get("agencyName") || "").trim();
  const fullName = String(formData.get("fullName") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (!agencyName || !fullName || !email || password.length < 6) {
    throw new Error("Champs invalides (mot de passe : 6 caractères minimum).");
  }

  const existing = await queryOne("SELECT id FROM users WHERE email = $1", [email]);
  if (existing) throw new Error("Cet email est déjà utilisé.");

  const agency = await queryOne<{ id: number }>(
    "INSERT INTO agencies (name) VALUES ($1) RETURNING id",
    [agencyName]
  );
  const agencyId = agency!.id;

  const passwordHash = await hashPassword(password);
  const user = await queryOne<{ id: number }>(
    `INSERT INTO users (agency_id, email, password_hash, full_name, role)
     VALUES ($1, $2, $3, $4, 'admin') RETURNING id`,
    [agencyId, email, passwordHash, fullName]
  );

  await createSession({
    userId: user!.id,
    agencyId,
    email,
    fullName,
    role: "admin",
  });

  redirect("/dashboard/pilotage");
}

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  const user = await queryOne<any>("SELECT * FROM users WHERE email = $1", [email]);
  if (!user) throw new Error("Identifiants incorrects.");
  if (user.status === "invite") throw new Error("Compte pas encore activé — utilisez votre lien d'invitation.");
  if (user.status === "desactive") throw new Error("Cet accès a été désactivé par le patron de l'agence.");

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) throw new Error("Identifiants incorrects.");

  await createSession({
    userId: user.id,
    agencyId: user.agency_id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
  });

  redirect(
    user.role === "commercial_transaction"
      ? "/transaction"
      : user.role === "commercial_location"
      ? "/dashboard/biens"
      : "/dashboard/pilotage"
  );
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

// ---------- ÉQUIPE & PROFILS COMMERCIAUX (pôles Location & Transaction uniquement) ----------

export async function inviteCommercial(formData: FormData) {
  const session = await requireAgency();
  if (session.role !== "admin") {
    throw new Error("Seul le patron de l'agence peut créer un profil commercial.");
  }

  const email = String(formData.get("email") || "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") || "").trim();
  const pole = String(formData.get("pole") || "");

  if (!email || !fullName) throw new Error("Email et nom requis.");
  if (pole !== "location") {
    throw new Error("Pôle invalide : seul Location accepte des profils commerciaux.");
  }

  const existing = await queryOne("SELECT id FROM users WHERE email = $1", [email]);
  if (existing) throw new Error("Cet email est déjà utilisé.");

  const role = "commercial_location";
  const inviteToken = crypto.randomBytes(20).toString("hex");

  await query(
    `INSERT INTO users (agency_id, email, password_hash, full_name, role, pole, status, invite_token)
     VALUES ($1, $2, '', $3, $4, $5, 'invite', $6)`,
    [session.agencyId, email, fullName, role, pole, inviteToken]
  );

  revalidatePath("/dashboard/parametres/equipe");
}

export async function revokeCommercial(formData: FormData) {
  const session = await requireAgency();
  if (session.role !== "admin") {
    throw new Error("Seul le patron de l'agence peut gérer les accès.");
  }
  const id = Number(formData.get("id"));
  await query(
    "UPDATE users SET status = 'desactive' WHERE id = $1 AND agency_id = $2 AND role != 'admin'",
    [id, session.agencyId]
  );
  revalidatePath("/dashboard/parametres/equipe");
}

export async function reactivateCommercial(formData: FormData) {
  const session = await requireAgency();
  if (session.role !== "admin") {
    throw new Error("Seul le patron de l'agence peut gérer les accès.");
  }
  const id = Number(formData.get("id"));
  await query(
    "UPDATE users SET status = 'actif' WHERE id = $1 AND agency_id = $2 AND role != 'admin'",
    [id, session.agencyId]
  );
  revalidatePath("/dashboard/parametres/equipe");
}

export async function acceptInviteAction(formData: FormData) {
  const token = String(formData.get("token") || "");
  const password = String(formData.get("password") || "");
  if (password.length < 6) throw new Error("Mot de passe : 6 caractères minimum.");

  const user = await queryOne<any>(
    "SELECT * FROM users WHERE invite_token = $1 AND status = 'invite'",
    [token]
  );
  if (!user) throw new Error("Invitation invalide ou déjà utilisée.");

  const passwordHash = await hashPassword(password);
  await query(
    "UPDATE users SET password_hash = $1, status = 'actif', invite_token = NULL WHERE id = $2",
    [passwordHash, user.id]
  );

  await createSession({
    userId: user.id,
    agencyId: user.agency_id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
  });

  redirect(user.role === "commercial_transaction" ? "/transaction" : "/dashboard/biens");
}

// ---------- OWNERS ----------

export async function createOwner(formData: FormData) {
  const session = await requireAgency();
  const token = crypto.randomBytes(16).toString("hex");
  await query(
    `INSERT INTO owners (agency_id, full_name, email, phone, address, portal_token)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      session.agencyId,
      String(formData.get("full_name") || ""),
      String(formData.get("email") || ""),
      String(formData.get("phone") || ""),
      String(formData.get("address") || ""),
      token,
    ]
  );
  revalidatePath("/dashboard/proprietaires");
}

export async function deleteOwner(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  await query("DELETE FROM owners WHERE id = $1 AND agency_id = $2", [id, session.agencyId]);
  revalidatePath("/dashboard/proprietaires");
}

// ---------- TENANTS ----------

export async function createTenant(formData: FormData) {
  const session = await requireAgency();
  const token = crypto.randomBytes(16).toString("hex");
  await query(
    `INSERT INTO tenants (agency_id, full_name, email, phone, portal_token)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      session.agencyId,
      String(formData.get("full_name") || ""),
      String(formData.get("email") || ""),
      String(formData.get("phone") || ""),
      token,
    ]
  );
  revalidatePath("/dashboard/locataires");
}

export async function deleteTenant(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  await query("DELETE FROM tenants WHERE id = $1 AND agency_id = $2", [id, session.agencyId]);
  revalidatePath("/dashboard/locataires");
}

// ---------- PROPERTIES ----------

export async function createProperty(formData: FormData) {
  const session = await requireAgency();
  const ownerId = formData.get("owner_id") ? Number(formData.get("owner_id")) : null;
  await query(
    `INSERT INTO properties (agency_id, owner_id, label, address, city, postal_code, type, surface_m2, rooms, status, estimated_value)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      session.agencyId,
      ownerId,
      String(formData.get("label") || ""),
      String(formData.get("address") || ""),
      String(formData.get("city") || ""),
      String(formData.get("postal_code") || ""),
      String(formData.get("type") || "appartement"),
      formData.get("surface_m2") ? Number(formData.get("surface_m2")) : null,
      formData.get("rooms") ? Number(formData.get("rooms")) : null,
      String(formData.get("status") || "disponible"),
      formData.get("estimated_value") ? Number(formData.get("estimated_value")) : null,
    ]
  );
  revalidatePath("/dashboard/biens");
}

export async function deleteProperty(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  await query("DELETE FROM properties WHERE id = $1 AND agency_id = $2", [id, session.agencyId]);
  revalidatePath("/dashboard/biens");
}

export async function updateProperty(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  const ownerId = formData.get("owner_id") ? Number(formData.get("owner_id")) : null;
  await query(
    `UPDATE properties SET
       owner_id = $1, label = $2, address = $3, city = $4, postal_code = $5,
       type = $6, surface_m2 = $7, rooms = $8, estimated_value = $9, description = $10,
       floor = $11, features = $12, updated_at = now()
     WHERE id = $13 AND agency_id = $14`,
    [
      ownerId,
      String(formData.get("label") || ""),
      String(formData.get("address") || ""),
      String(formData.get("city") || ""),
      String(formData.get("postal_code") || ""),
      String(formData.get("type") || "appartement"),
      formData.get("surface_m2") ? Number(formData.get("surface_m2")) : null,
      formData.get("rooms") ? Number(formData.get("rooms")) : null,
      formData.get("estimated_value") ? Number(formData.get("estimated_value")) : null,
      String(formData.get("description") || "").trim() || null,
      String(formData.get("floor") || "").trim() || null,
      String(formData.get("features") || "").trim() || null,
      id,
      session.agencyId,
    ]
  );
  revalidatePath(`/dashboard/biens/${id}`);
  revalidatePath("/dashboard/biens");
}

export async function setBiensViewMode(formData: FormData) {
  const session = await requireAgency();
  const mode = String(formData.get("mode") || "grid") === "table" ? "table" : "grid";
  await query("UPDATE users SET biens_view_mode = $1 WHERE id = $2", [mode, session.userId]);
  revalidatePath("/dashboard/biens");
  const returnTo = String(formData.get("return_to") || "/dashboard/biens");
  redirect(returnTo);
}

// ---------- LEASES ----------

export async function createLease(formData: FormData) {
  const session = await requireAgency();
  const propertyId = Number(formData.get("property_id"));
  // Un commercial location s'auto-affecte toujours la mise en location ; le patron peut choisir qui la porte.
  const agentId =
    session.role === "commercial_location"
      ? session.userId
      : formData.get("agent_id")
      ? Number(formData.get("agent_id"))
      : null;

  const bailCategory = String(formData.get("bail_category") || "habitation") === "commercial" ? "commercial" : "habitation";
  const indiceType = String(formData.get("indice_type") || (bailCategory === "commercial" ? "ILC" : "IRL"));
  const indiceRefValeur = formData.get("indice_reference_valeur") ? Number(formData.get("indice_reference_valeur")) : null;
  const indiceRefTrimestre = formData.get("indice_reference_trimestre") ? String(formData.get("indice_reference_trimestre")) : null;
  const startDate = String(formData.get("start_date"));
  // Révision annuelle à la date anniversaire du bail, tant qu'une référence d'indice est connue.
  const prochaineRevision = indiceRefValeur ? addYearsToDate(startDate, 1) : null;

  await query(
    `INSERT INTO leases (
       agency_id, property_id, tenant_id, agent_id, rent_amount, charges_amount, deposit_amount,
       start_date, end_date, irl_index, location_fee, gestion_fee_pct, status,
       bail_category, destination, duree_ferme_annees, clause_resolutoire, charges_refacturables, rent_ht,
       indice_type, indice_reference_valeur, indice_reference_trimestre, prochaine_revision_date
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'actif', $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)`,
    [
      session.agencyId,
      propertyId,
      Number(formData.get("tenant_id")),
      agentId,
      Number(formData.get("rent_amount")),
      Number(formData.get("charges_amount") || 0),
      Number(formData.get("deposit_amount") || 0),
      startDate,
      formData.get("end_date") ? String(formData.get("end_date")) : null,
      formData.get("irl_index") ? Number(formData.get("irl_index")) : null,
      Number(formData.get("location_fee") || 0),
      Number(formData.get("gestion_fee_pct") || 8),
      bailCategory,
      bailCategory === "commercial" ? String(formData.get("destination") || "").trim() || null : null,
      bailCategory === "commercial" && formData.get("duree_ferme_annees") ? Number(formData.get("duree_ferme_annees")) : null,
      bailCategory === "commercial" && formData.get("clause_resolutoire") === "on",
      bailCategory === "commercial" ? String(formData.get("charges_refacturables") || "").trim() || null : null,
      bailCategory === "commercial" && formData.get("rent_ht") === "on",
      indiceType,
      indiceRefValeur,
      indiceRefTrimestre,
      prochaineRevision,
    ]
  );

  await query("UPDATE properties SET status = 'loue' WHERE id = $1 AND agency_id = $2", [
    propertyId,
    session.agencyId,
  ]);

  revalidatePath("/dashboard/baux");
  revalidatePath("/dashboard/biens");
}

// Ajoute n années à une date "YYYY-MM-DD" en restant sur la même date calendaire.
function addYearsToDate(dateStr: string, years: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y + years, (m || 1) - 1, d || 1));
  return date.toISOString().slice(0, 10);
}

export async function updateLeaseFees(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  const locationFee = Number(formData.get("location_fee"));
  const gestionFeePct = Number(formData.get("gestion_fee_pct"));
  if (!Number.isFinite(locationFee) || locationFee < 0) return;
  if (!Number.isFinite(gestionFeePct) || gestionFeePct < 0 || gestionFeePct > 100) return;
  await query(
    "UPDATE leases SET location_fee = $1, gestion_fee_pct = $2 WHERE id = $3 AND agency_id = $4",
    [locationFee, gestionFeePct, id, session.agencyId]
  );
  revalidatePath("/dashboard/baux");
  revalidatePath("/dashboard");
}

// ---------- INDEXATION DES LOYERS ----------
// L'agence saisit elle-même, à chaque publication trimestrielle de l'INSEE,
// la valeur officielle de l'indice (IRL pour l'habitation, ILC/ILAT pour le
// commercial). Le moteur calcule ensuite le nouveau loyer de chaque bail dû
// à révision : nouveau loyer = loyer actuel × (indice le plus récent connu
// du même type ÷ indice de référence capté à la signature ou dernière révision).

export async function addRentIndex(formData: FormData) {
  const session = await requireAgency();
  if (session.role !== "admin") return;
  const indexType = String(formData.get("index_type") || "").trim().toUpperCase();
  const quarter = String(formData.get("quarter") || "").trim();
  const value = Number(formData.get("value"));
  if (!["IRL", "ILC", "ILAT"].includes(indexType)) return;
  if (!quarter || !Number.isFinite(value) || value <= 0) return;

  await query(
    `INSERT INTO rent_indices (agency_id, index_type, quarter, value)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (agency_id, index_type, quarter) DO UPDATE SET value = EXCLUDED.value`,
    [session.agencyId, indexType, quarter, value]
  );
  revalidatePath("/dashboard/baux/indexation");
}

export async function applyRentRevision(formData: FormData) {
  const session = await requireAgency();
  if (session.role !== "admin") return;
  const leaseId = Number(formData.get("lease_id"));
  const rentIndexId = Number(formData.get("rent_index_id"));

  const lease = await queryOne<any>("SELECT * FROM leases WHERE id = $1 AND agency_id = $2", [leaseId, session.agencyId]);
  if (!lease || !lease.indice_reference_valeur) return;

  const newIndex = await queryOne<any>("SELECT * FROM rent_indices WHERE id = $1 AND agency_id = $2", [rentIndexId, session.agencyId]);
  if (!newIndex || newIndex.index_type !== lease.indice_type) return;

  const newRent = Math.round(Number(lease.rent_amount) * (Number(newIndex.value) / Number(lease.indice_reference_valeur)) * 100) / 100;
  const nextRevision = addYearsToDate(String(lease.prochaine_revision_date), 1);

  await query(
    `INSERT INTO rent_revisions (agency_id, lease_id, old_rent, new_rent, old_index_value, new_index_value, index_type, quarter, applied_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [session.agencyId, leaseId, lease.rent_amount, newRent, lease.indice_reference_valeur, newIndex.value, lease.indice_type, newIndex.quarter, session.userId]
  );

  await query(
    `UPDATE leases SET rent_amount = $1, indice_reference_valeur = $2, indice_reference_trimestre = $3, prochaine_revision_date = $4
     WHERE id = $5 AND agency_id = $6`,
    [newRent, newIndex.value, newIndex.quarter, nextRevision, leaseId, session.agencyId]
  );

  revalidatePath("/dashboard/baux/indexation");
  revalidatePath("/dashboard/baux");
}

// ---------- AGENDA PARTAGÉ ----------
// Un seul calendrier par agence : tout le monde (admin, commercial location,
// commercial transaction, gestion) voit et peut y ajouter des événements.

export async function createAgendaEvent(formData: FormData) {
  const session = await requireAgency();
  const title = String(formData.get("title") || "").trim();
  const startDate = String(formData.get("start_date") || "");
  if (!title || !startDate) return;

  const allDay = formData.get("all_day") === "on";
  const startTime = String(formData.get("start_time") || "09:00");
  const startAt = allDay ? `${startDate}T00:00:00` : `${startDate}T${startTime}:00`;

  const endDate = String(formData.get("end_date") || "") || startDate;
  const endTime = String(formData.get("end_time") || "");
  const endAt = !allDay && endTime ? `${endDate}T${endTime}:00` : null;

  // Les heures saisies sont des heures locales françaises : on le précise explicitement
  // à Postgres (AT TIME ZONE) pour ne pas dépendre du fuseau par défaut de la session DB.
  await query(
    `INSERT INTO agenda_events (agency_id, title, description, category, start_at, end_at, all_day, created_by, created_by_name)
     VALUES ($1, $2, $3, $4, ($5::timestamp AT TIME ZONE 'Europe/Paris'), ($6::timestamp AT TIME ZONE 'Europe/Paris'), $7, $8, $9)`,
    [
      session.agencyId,
      title,
      String(formData.get("description") || "").trim() || null,
      String(formData.get("category") || "autre"),
      startAt,
      endAt,
      allDay,
      session.userId,
      session.fullName,
    ]
  );
  revalidatePath("/dashboard/agenda");
  revalidatePath("/transaction/agenda");
}

export async function deleteAgendaEvent(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  const ev = await queryOne<any>("SELECT created_by FROM agenda_events WHERE id = $1 AND agency_id = $2", [
    id,
    session.agencyId,
  ]);
  if (!ev) return;
  // Seul l'auteur de l'événement ou l'admin peut le supprimer.
  if (session.role !== "admin" && ev.created_by !== session.userId) return;
  await query("DELETE FROM agenda_events WHERE id = $1 AND agency_id = $2", [id, session.agencyId]);
  revalidatePath("/dashboard/agenda");
  revalidatePath("/transaction/agenda");
}

export async function terminateLease(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  const lease = await queryOne<any>("SELECT * FROM leases WHERE id = $1 AND agency_id = $2", [
    id,
    session.agencyId,
  ]);
  if (lease) {
    await query("UPDATE leases SET status = 'termine' WHERE id = $1", [id]);
    await query("UPDATE properties SET status = 'disponible' WHERE id = $1", [lease.property_id]);
  }
  revalidatePath("/dashboard/baux");
  revalidatePath("/dashboard/biens");
}

// ---------- RECEIPTS (quittances) ----------

export async function generateMonthlyReceipts(formData: FormData) {
  const session = await requireAgency();
  const period = String(formData.get("period"));

  const leases = await query<any>("SELECT * FROM leases WHERE agency_id = $1 AND status = 'actif'", [
    session.agencyId,
  ]);

  for (const lease of leases) {
    await query(
      `INSERT INTO receipts (agency_id, lease_id, period, rent_amount, charges_amount, total_amount, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'emise')
       ON CONFLICT (lease_id, period) DO NOTHING`,
      [
        session.agencyId,
        lease.id,
        period,
        lease.rent_amount,
        lease.charges_amount,
        lease.rent_amount + lease.charges_amount,
      ]
    );
  }

  revalidatePath("/dashboard/quittances");
}

export async function markReceiptPaid(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  await query(
    "UPDATE receipts SET status = 'payee', paid_at = now() WHERE id = $1 AND agency_id = $2",
    [id, session.agencyId]
  );
  revalidatePath("/dashboard/quittances");
}

// ---------- ÉTAT LOCATIF ----------
// Relevé réel par propriétaire : loyers encaissés, commission de gestion
// retenue, net reversé, impayés — calculé sur les quittances déjà en base
// (aucune donnée inventée).

export async function getEtatLocatif(ownerId: number) {
  const session = await requireAgency();

  const owner = await queryOne<any>("SELECT * FROM owners WHERE id = $1 AND agency_id = $2", [ownerId, session.agencyId]);
  if (!owner) return null;

  const properties = await query<any>(
    "SELECT * FROM properties WHERE owner_id = $1 AND agency_id = $2 ORDER BY label",
    [ownerId, session.agencyId]
  );

  const rows = await query<any>(
    `SELECT r.*, p.label as property_label, l.gestion_fee_pct, l.rent_amount as lease_rent
     FROM receipts r
     JOIN leases l ON l.id = r.lease_id
     JOIN properties p ON p.id = l.property_id
     WHERE p.owner_id = $1 AND r.agency_id = $2
     ORDER BY r.period DESC, p.label`,
    [ownerId, session.agencyId]
  );

  const currentYear = String(new Date().getFullYear());
  let totalEncaisse = 0;
  let totalCommission = 0;
  let totalNetReverse = 0;
  let totalImpaye = 0;
  let cumulAnneeNet = 0;

  const lines = rows.map((r: any) => {
    const commission = Number(r.rent_amount) * (Number(r.gestion_fee_pct) / 100);
    const netReverse = Number(r.total_amount) - commission;
    const paid = r.status === "payee";
    if (paid) {
      totalEncaisse += Number(r.total_amount);
      totalCommission += commission;
      totalNetReverse += netReverse;
      if (String(r.period).startsWith(currentYear)) cumulAnneeNet += netReverse;
    } else {
      totalImpaye += Number(r.total_amount);
    }
    return {
      ...r,
      commission: Math.round(commission * 100) / 100,
      net_reverse: Math.round(netReverse * 100) / 100,
    };
  });

  return {
    owner,
    properties,
    lines,
    totals: {
      encaisse: Math.round(totalEncaisse * 100) / 100,
      commission: Math.round(totalCommission * 100) / 100,
      netReverse: Math.round(totalNetReverse * 100) / 100,
      impaye: Math.round(totalImpaye * 100) / 100,
      cumulAnneeNet: Math.round(cumulAnneeNet * 100) / 100,
    },
  };
}

// ---------- CONDOS (syndic) ----------

export async function createCondo(formData: FormData) {
  const session = await requireAgency();
  await query(
    "INSERT INTO condos (agency_id, name, address, lots_count, annual_budget) VALUES ($1, $2, $3, $4, $5)",
    [
      session.agencyId,
      String(formData.get("name") || ""),
      String(formData.get("address") || ""),
      Number(formData.get("lots_count") || 0),
      Number(formData.get("annual_budget") || 0),
    ]
  );
  revalidatePath("/dashboard/syndic");
}

export async function createCondoCall(formData: FormData) {
  const session = await requireAgency();
  await query(
    "INSERT INTO condo_calls (agency_id, condo_id, quarter, amount, status) VALUES ($1, $2, $3, $4, 'emis')",
    [session.agencyId, Number(formData.get("condo_id")), String(formData.get("quarter")), Number(formData.get("amount"))]
  );
  revalidatePath("/dashboard/syndic");
}

export async function settleCondoCall(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  await query("UPDATE condo_calls SET status = 'solde' WHERE id = $1 AND agency_id = $2", [
    id,
    session.agencyId,
  ]);
  revalidatePath("/dashboard/syndic");
}

// ---------- TRANSACTION ----------

export async function createMandate(formData: FormData) {
  const session = await requireAgency();
  const ownerId = formData.get("owner_id") ? Number(formData.get("owner_id")) : null;
  // Un commercial transaction s'auto-affecte toujours le mandat ; le patron peut choisir qui le porte.
  const agentId =
    session.role === "commercial_transaction"
      ? session.userId
      : formData.get("agent_id")
      ? Number(formData.get("agent_id"))
      : null;
  await query(
    `INSERT INTO sale_mandates (agency_id, owner_id, agent_id, label, address, city, type, price, mandate_type, commission_pct, stage)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'prospection')`,
    [
      session.agencyId,
      ownerId,
      agentId,
      String(formData.get("label") || ""),
      String(formData.get("address") || ""),
      String(formData.get("city") || ""),
      String(formData.get("type") || "appartement"),
      Number(formData.get("price") || 0),
      String(formData.get("mandate_type") || "simple"),
      Number(formData.get("commission_pct") || 4),
    ]
  );
  revalidatePath("/transaction/mandats");
  revalidatePath("/transaction");
}

export async function updateMandateCommission(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  const commissionPct = Number(formData.get("commission_pct"));
  const price = Number(formData.get("price"));
  if (!Number.isFinite(commissionPct) || commissionPct < 0 || commissionPct > 100) return;
  if (!Number.isFinite(price) || price < 0) return;
  if (session.role === "commercial_transaction") {
    await query(
      "UPDATE sale_mandates SET commission_pct = $1, price = $2 WHERE id = $3 AND agency_id = $4 AND agent_id = $5",
      [commissionPct, price, id, session.agencyId, session.userId]
    );
  } else {
    await query(
      "UPDATE sale_mandates SET commission_pct = $1, price = $2 WHERE id = $3 AND agency_id = $4",
      [commissionPct, price, id, session.agencyId]
    );
  }
  revalidatePath("/transaction/mandats");
  revalidatePath("/transaction");
}

// Édition complète d'un mandat de vente (fiche détaillée).
export async function updateMandate(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  const ownerId = formData.get("owner_id") ? Number(formData.get("owner_id")) : null;
  const price = Number(formData.get("price") || 0);
  const commissionPct = Number(formData.get("commission_pct") || 0);
  if (!Number.isFinite(price) || price < 0) return;
  if (!Number.isFinite(commissionPct) || commissionPct < 0 || commissionPct > 100) return;

  const agentId =
    session.role === "commercial_transaction"
      ? session.userId
      : formData.get("agent_id")
      ? Number(formData.get("agent_id"))
      : null;

  const baseParams = [
    String(formData.get("label") || ""),
    String(formData.get("address") || ""),
    String(formData.get("city") || ""),
    String(formData.get("type") || "appartement"),
    price,
    String(formData.get("mandate_type") || "simple"),
    commissionPct,
    ownerId,
  ];

  if (session.role === "commercial_transaction") {
    await query(
      `UPDATE sale_mandates
       SET label = $1, address = $2, city = $3, type = $4, price = $5, mandate_type = $6, commission_pct = $7, owner_id = $8
       WHERE id = $9 AND agency_id = $10 AND agent_id = $11`,
      [...baseParams, id, session.agencyId, session.userId]
    );
  } else {
    await query(
      `UPDATE sale_mandates
       SET label = $1, address = $2, city = $3, type = $4, price = $5, mandate_type = $6, commission_pct = $7, owner_id = $8, agent_id = $9
       WHERE id = $10 AND agency_id = $11`,
      [...baseParams, agentId, id, session.agencyId]
    );
  }
  revalidatePath("/transaction/mandats");
  revalidatePath("/transaction");
}

export async function updateMandateStage(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  const stage = String(formData.get("stage"));
  if (session.role === "commercial_transaction") {
    await query(
      "UPDATE sale_mandates SET stage = $1 WHERE id = $2 AND agency_id = $3 AND agent_id = $4",
      [stage, id, session.agencyId, session.userId]
    );
  } else {
    await query("UPDATE sale_mandates SET stage = $1 WHERE id = $2 AND agency_id = $3", [
      stage,
      id,
      session.agencyId,
    ]);
  }
  revalidatePath("/transaction/mandats");
  revalidatePath("/transaction");
}

export async function createBuyer(formData: FormData) {
  const session = await requireAgency();
  await query(
    `INSERT INTO buyers (agency_id, full_name, email, phone, budget_max, criteria)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      session.agencyId,
      String(formData.get("full_name") || ""),
      String(formData.get("email") || "") || null,
      String(formData.get("phone") || "") || null,
      formData.get("budget_max") ? Number(formData.get("budget_max")) : null,
      String(formData.get("criteria") || "") || null,
    ]
  );
  revalidatePath("/transaction/acheteurs");
}

export async function createVisit(formData: FormData) {
  const session = await requireAgency();
  await query(
    `INSERT INTO visits (agency_id, mandate_id, buyer_id, visit_date, notes) VALUES ($1, $2, $3, $4, $5)`,
    [
      session.agencyId,
      Number(formData.get("mandate_id")),
      Number(formData.get("buyer_id")),
      String(formData.get("visit_date") || ""),
      String(formData.get("notes") || "") || null,
    ]
  );
  revalidatePath("/transaction/visites");
}

export async function createOffer(formData: FormData) {
  const session = await requireAgency();
  await query(
    `INSERT INTO offers (agency_id, mandate_id, buyer_id, amount, status) VALUES ($1, $2, $3, $4, 'en_attente')`,
    [
      session.agencyId,
      Number(formData.get("mandate_id")),
      Number(formData.get("buyer_id")),
      Number(formData.get("amount")),
    ]
  );
  revalidatePath("/transaction/offres");
}

export async function updateOfferStatus(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  const status = String(formData.get("status"));
  await query("UPDATE offers SET status = $1 WHERE id = $2 AND agency_id = $3", [
    status,
    id,
    session.agencyId,
  ]);
  revalidatePath("/transaction/offres");
}

// ---------- TÂCHES (moteur de tâches — Mon cockpit) ----------

export async function createTask(formData: FormData) {
  const session = await requireAgency();
  await query(
    `INSERT INTO tasks (agency_id, title, description, property_id, category, priority, due_date, assigned_to, created_by, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'a_traiter')`,
    [
      session.agencyId,
      String(formData.get("title") || ""),
      formData.get("description") ? String(formData.get("description")) : null,
      formData.get("property_id") ? Number(formData.get("property_id")) : null,
      String(formData.get("category") || "autre"),
      String(formData.get("priority") || "normale"),
      formData.get("due_date") ? String(formData.get("due_date")) : null,
      formData.get("assigned_to") ? Number(formData.get("assigned_to")) : session.userId,
      session.userId,
    ]
  );
  revalidatePath("/dashboard/taches");
  revalidatePath("/dashboard");
}

export async function updateTaskStatus(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  const status = String(formData.get("status"));
  await query(
    "UPDATE tasks SET status = $1, updated_at = now() WHERE id = $2 AND agency_id = $3",
    [status, id, session.agencyId]
  );
  revalidatePath("/dashboard/taches");
  revalidatePath("/dashboard");
}

export async function deleteTask(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  await query("DELETE FROM tasks WHERE id = $1 AND agency_id = $2", [id, session.agencyId]);
  revalidatePath("/dashboard/taches");
  revalidatePath("/dashboard");
}

// ---------- REMISE EN LOCATION (workflow bouton "Remettre en location") ----------

export async function getOrCreateRelocation(propertyId: number) {
  const session = await requireAgency();
  let reloc = await queryOne<any>(
    `SELECT * FROM relocations WHERE property_id = $1 AND agency_id = $2 AND status = 'en_cours' ORDER BY created_at DESC LIMIT 1`,
    [propertyId, session.agencyId]
  );
  if (!reloc) {
    reloc = await queryOne<any>(
      `INSERT INTO relocations (agency_id, property_id, created_by) VALUES ($1, $2, $3) RETURNING *`,
      [session.agencyId, propertyId, session.userId]
    );
  }
  return reloc;
}

export async function updateRelocationStep1(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("relocation_id"));
  const propertyId = Number(formData.get("property_id"));
  await query(
    `UPDATE relocations SET step1_edl_recupere = $1, step1_travaux_verifies = $2,
     step1_nettoyage_fait = $3, step1_diagnostics_verifies = $4
     WHERE id = $5 AND agency_id = $6`,
    [
      formData.get("step1_edl_recupere") === "on",
      formData.get("step1_travaux_verifies") === "on",
      formData.get("step1_nettoyage_fait") === "on",
      formData.get("step1_diagnostics_verifies") === "on",
      id,
      session.agencyId,
    ]
  );
  revalidatePath(`/dashboard/biens/${propertyId}/relocation`);
}

export async function updateRelocationStep2(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("relocation_id"));
  const propertyId = Number(formData.get("property_id"));
  await query(
    `UPDATE relocations SET target_rent = $1, target_charges = $2, target_deposit = $3,
     lease_type = $4, furnished = $5 WHERE id = $6 AND agency_id = $7`,
    [
      Number(formData.get("target_rent") || 0),
      Number(formData.get("target_charges") || 0),
      Number(formData.get("target_deposit") || 0),
      String(formData.get("lease_type") || "nue"),
      formData.get("furnished") === "on",
      id,
      session.agencyId,
    ]
  );
  revalidatePath(`/dashboard/biens/${propertyId}/relocation`);
}

export async function updateRelocationStep3(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("relocation_id"));
  const propertyId = Number(formData.get("property_id"));
  const publish = formData.get("publish") === "on";
  await query(
    `UPDATE relocations SET listing_description = $1, published_at = CASE WHEN $2 THEN now() ELSE published_at END
     WHERE id = $3 AND agency_id = $4`,
    [String(formData.get("listing_description") || ""), publish, id, session.agencyId]
  );
  revalidatePath(`/dashboard/biens/${propertyId}/relocation`);
}

export async function addRentalCandidate(formData: FormData) {
  const session = await requireAgency();
  const relocationId = Number(formData.get("relocation_id"));
  const propertyId = Number(formData.get("property_id"));
  await query(
    `INSERT INTO rental_candidates (agency_id, relocation_id, full_name, email, phone)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      session.agencyId,
      relocationId,
      String(formData.get("full_name") || ""),
      String(formData.get("email") || ""),
      String(formData.get("phone") || ""),
    ]
  );
  revalidatePath(`/dashboard/biens/${propertyId}/relocation`);
}

export async function updateCandidateStatus(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  const propertyId = Number(formData.get("property_id"));
  await query(
    "UPDATE rental_candidates SET status = $1 WHERE id = $2 AND agency_id = $3",
    [String(formData.get("status")), id, session.agencyId]
  );
  revalidatePath(`/dashboard/biens/${propertyId}/relocation`);
}

export async function finalizeRelocation(formData: FormData) {
  const session = await requireAgency();
  const relocationId = Number(formData.get("relocation_id"));
  const propertyId = Number(formData.get("property_id"));
  const candidateId = Number(formData.get("candidate_id"));

  const candidate = await queryOne<any>(
    "SELECT * FROM rental_candidates WHERE id = $1 AND agency_id = $2",
    [candidateId, session.agencyId]
  );
  if (!candidate) return;

  // Pas de doublon : un locataire existant avec le même email est réutilisé.
  let tenant = candidate.email
    ? await queryOne<any>("SELECT * FROM tenants WHERE agency_id = $1 AND email = $2", [session.agencyId, candidate.email])
    : null;
  if (!tenant) {
    const token = crypto.randomBytes(16).toString("hex");
    tenant = await queryOne<any>(
      `INSERT INTO tenants (agency_id, full_name, email, phone, portal_token) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [session.agencyId, candidate.full_name, candidate.email || null, candidate.phone || null, token]
    );
  }

  const rent = Number(formData.get("rent_amount") || 0);
  const charges = Number(formData.get("charges_amount") || 0);
  const deposit = Number(formData.get("deposit_amount") || 0);
  const startDate = String(formData.get("start_date") || new Date().toISOString().slice(0, 10));
  const agentId = session.role === "commercial_location" ? session.userId : null;

  await query(
    `INSERT INTO leases (agency_id, property_id, tenant_id, agent_id, rent_amount, charges_amount, deposit_amount, start_date, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'actif')`,
    [session.agencyId, propertyId, tenant.id, agentId, rent, charges, deposit, startDate]
  );

  await query("UPDATE properties SET status = 'loue' WHERE id = $1 AND agency_id = $2", [propertyId, session.agencyId]);
  await query("UPDATE rental_candidates SET status = 'retenu' WHERE id = $1 AND agency_id = $2", [candidateId, session.agencyId]);
  await query("UPDATE relocations SET status = 'termine', closed_at = now() WHERE id = $1 AND agency_id = $2", [relocationId, session.agencyId]);

  revalidatePath("/dashboard/biens");
  revalidatePath("/dashboard/baux");
  revalidatePath("/dashboard");
  redirect(`/dashboard/biens/${propertyId}/relocation?done=1`);
}

// ---------- MODE DÉMONSTRATION ----------

export async function getDemoStatus() {
  const session = await requireAgency();
  const agency = await queryOne<any>("SELECT demo_loaded_at FROM agencies WHERE id = $1", [session.agencyId]);
  const counts = await queryOne<any>(
    `SELECT
      (SELECT count(*) FROM properties WHERE agency_id = $1 AND is_demo = true) as properties,
      (SELECT count(*) FROM owners WHERE agency_id = $1 AND is_demo = true) as owners,
      (SELECT count(*) FROM tenants WHERE agency_id = $1 AND is_demo = true) as tenants,
      (SELECT count(*) FROM buyers WHERE agency_id = $1 AND is_demo = true) as buyers,
      (SELECT count(*) FROM sale_mandates WHERE agency_id = $1 AND is_demo = true) as mandates`,
    [session.agencyId]
  );
  return { loadedAt: agency?.demo_loaded_at || null, counts };
}

export async function resetDemoData() {
  const session = await requireAgency();
  if (session.role !== "admin") return;
  const agencyId = session.agencyId;
  // Cascade via FK (ON DELETE CASCADE) : properties → leases → receipts, relocations, rental_candidates ;
  // sale_mandates → visits, offers. Les données réelles (is_demo = false) ne sont jamais touchées.
  await query("DELETE FROM properties WHERE agency_id = $1 AND is_demo = true", [agencyId]);
  await query("DELETE FROM sale_mandates WHERE agency_id = $1 AND is_demo = true", [agencyId]);
  await query("DELETE FROM tasks WHERE agency_id = $1 AND is_demo = true", [agencyId]);
  await query("DELETE FROM buyers WHERE agency_id = $1 AND is_demo = true", [agencyId]);
  await query("DELETE FROM tenants WHERE agency_id = $1 AND is_demo = true", [agencyId]);
  await query("DELETE FROM owners WHERE agency_id = $1 AND is_demo = true", [agencyId]);
  await query("UPDATE agencies SET demo_loaded_at = NULL WHERE id = $1", [agencyId]);

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/biens");
  revalidatePath("/dashboard/proprietaires");
  revalidatePath("/dashboard/locataires");
  revalidatePath("/dashboard/baux");
  revalidatePath("/transaction");
  revalidatePath("/transaction/mandats");
  revalidatePath("/dashboard/parametres");
}

export async function loadDemoData() {
  const session = await requireAgency();
  if (session.role !== "admin") return;
  const agencyId = session.agencyId;

  // Idempotent : on repart d'une base de démo propre à chaque chargement, sans jamais
  // toucher aux données réelles (is_demo = false, filtrées explicitement partout).
  await resetDemoData();

  const { buildDemoDataset } = await import("./demo-data");
  const { owners: ownersData, tenants: tenantsData, buyers: buyersData, properties: propertiesData, mandates: mandatesData } = buildDemoDataset();

  const ownerIds: number[] = [];
  for (const o of ownersData) {
    const row = await queryOne<any>(
      `INSERT INTO owners (agency_id, full_name, email, phone, is_demo) VALUES ($1, $2, $3, $4, true) RETURNING id`,
      [agencyId, o.full_name, o.email, o.phone]
    );
    ownerIds.push(row.id);
  }

  const tenantIds: number[] = [];
  for (const t of tenantsData) {
    const token = crypto.randomBytes(16).toString("hex");
    const row = await queryOne<any>(
      `INSERT INTO tenants (agency_id, full_name, email, phone, portal_token, is_demo) VALUES ($1, $2, $3, $4, $5, true) RETURNING id`,
      [agencyId, t.full_name, t.email, t.phone, token]
    );
    tenantIds.push(row.id);
  }

  const buyerIds: number[] = [];
  for (const b of buyersData) {
    const row = await queryOne<any>(
      `INSERT INTO buyers (agency_id, full_name, email, phone, budget_max, criteria, is_demo) VALUES ($1, $2, $3, $4, $5, $6, true) RETURNING id`,
      [agencyId, b.full_name, b.email, b.phone, b.budget_max, b.criteria]
    );
    buyerIds.push(row.id);
  }

  const today = new Date();
  let leaseCount = 0;
  for (let i = 0; i < propertiesData.length; i++) {
    const p = propertiesData[i];
    const ownerId = ownerIds[i % ownerIds.length];
    const prop = await queryOne<any>(
      `INSERT INTO properties (agency_id, owner_id, label, address, city, postal_code, type, surface_m2, rooms, status, estimated_value, is_demo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, true) RETURNING id`,
      [agencyId, ownerId, p.label, p.address, p.city, p.postal_code, p.type, p.surface_m2, p.rooms, p.status, p.estimated_value]
    );

    if (p.status === "loue" && p.rent) {
      const tenantId = tenantIds[leaseCount % tenantIds.length];
      const startDate = new Date(today.getTime() - (90 + (i % 10) * 30) * 86400000).toISOString().slice(0, 10);
      // Un bail sur cinq arrive à échéance dans les 45 jours (scénario "bail arrivant à échéance").
      const endingSoon = leaseCount % 5 === 0;
      const endDate = endingSoon
        ? new Date(today.getTime() + (15 + (i % 30)) * 86400000).toISOString().slice(0, 10)
        : null;
      const charges = Math.round(p.rent * 0.1);
      const lease = await queryOne<any>(
        `INSERT INTO leases (agency_id, property_id, tenant_id, rent_amount, charges_amount, deposit_amount, start_date, end_date, status, is_demo)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'actif', true) RETURNING id`,
        [agencyId, prop.id, tenantId, p.rent, charges, p.rent, startDate, endDate]
      );

      // Historique de quittances : le mois dernier payé, le mois en cours — impayé une fois sur quatre.
      const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const periods = [lastMonth, thisMonth];
      const unpaid = leaseCount % 4 === 0;
      for (let pi = 0; pi < periods.length; pi++) {
        const period = `${periods[pi].getFullYear()}-${String(periods[pi].getMonth() + 1).padStart(2, "0")}`;
        const isCurrent = pi === periods.length - 1;
        const status = isCurrent && unpaid ? "emise" : "payee";
        await query(
          `INSERT INTO receipts (agency_id, lease_id, period, rent_amount, charges_amount, total_amount, status, paid_at, is_demo)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
           ON CONFLICT (lease_id, period) DO NOTHING`,
          [agencyId, lease.id, period, p.rent, charges, p.rent + charges, status, status === "payee" ? new Date() : null]
        );
      }
      leaseCount++;
    }
  }

  for (let i = 0; i < mandatesData.length; i++) {
    const m = mandatesData[i];
    const ownerId = ownerIds[(i + 7) % ownerIds.length];
    const mandate = await queryOne<any>(
      `INSERT INTO sale_mandates (agency_id, owner_id, label, address, city, type, price, mandate_type, stage, is_demo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true) RETURNING id`,
      [agencyId, ownerId, m.label, m.address, m.city, m.type, m.price, m.mandate_type, m.stage]
    );

    if (["visites", "offre", "vendu"].includes(m.stage)) {
      const buyerId = buyerIds[i % buyerIds.length];
      const visitDate = new Date(today.getTime() - (5 + i) * 86400000).toISOString().slice(0, 10);
      await query(
        `INSERT INTO visits (agency_id, mandate_id, buyer_id, visit_date, notes, is_demo) VALUES ($1, $2, $3, $4, $5, true)`,
        [agencyId, mandate.id, buyerId, visitDate, "Visite effectuée — bon retour du prospect."]
      );
    }
    if (["offre", "vendu"].includes(m.stage)) {
      const buyerId = buyerIds[i % buyerIds.length];
      const amount = Math.round(m.price * 0.95);
      const offerStatus = m.stage === "vendu" ? "acceptee" : "en_attente";
      await query(
        `INSERT INTO offers (agency_id, mandate_id, buyer_id, amount, status, is_demo) VALUES ($1, $2, $3, $4, $5, true)`,
        [agencyId, mandate.id, buyerId, amount, offerStatus]
      );
    }
  }

  const demoTasks = [
    { title: "Relancer locataire impayé", category: "financier", priority: "haute", daysOffset: -4 },
    { title: "Vérifier diagnostics avant remise en location", category: "technique", priority: "normale", daysOffset: -1 },
    { title: "Programmer état des lieux de sortie", category: "administratif", priority: "normale", daysOffset: 2 },
    { title: "Demander documents manquants candidat", category: "administratif", priority: "haute", daysOffset: 0 },
    { title: "Organiser nettoyage avant visites", category: "technique", priority: "basse", daysOffset: 3 },
    { title: "Confirmer visite propriétaire", category: "commercial", priority: "normale", daysOffset: 1 },
    { title: "Préparer dossier régularisation charges", category: "financier", priority: "normale", daysOffset: 7 },
    { title: "Suivre compromis en cours", category: "commercial", priority: "haute", daysOffset: -2 },
  ];
  for (const t of demoTasks) {
    const dueDate = new Date(today.getTime() + t.daysOffset * 86400000).toISOString().slice(0, 10);
    await query(
      `INSERT INTO tasks (agency_id, title, category, priority, due_date, assigned_to, created_by, status, is_demo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'a_traiter', true)`,
      [agencyId, t.title, t.category, t.priority, dueDate, session.userId, session.userId]
    );
  }

  await query("UPDATE agencies SET demo_loaded_at = now() WHERE id = $1", [agencyId]);

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/biens");
  revalidatePath("/dashboard/proprietaires");
  revalidatePath("/dashboard/locataires");
  revalidatePath("/dashboard/baux");
  revalidatePath("/dashboard/parametres");
}

// ---------- FICHE D'IDENTITÉ DE L'AGENCE (onboarding + conformité loi Hoguet) ----------

export async function getAgencyProfile(agencyId: number) {
  return queryOne<{
    id: number;
    name: string;
    logo_url: string | null;
    siret: string | null;
    address: string | null;
    phone: string | null;
    iban: string | null;
    carte_pro_number: string | null;
    caisse_garantie: string | null;
    plan: string;
  }>(
    `SELECT id, name, logo_url, siret, address, phone, iban, carte_pro_number, caisse_garantie, plan
     FROM agencies WHERE id = $1`,
    [agencyId]
  );
}

/** Statut de la checklist d'onboarding, calculé sur les vraies données en base (aucune étape fictive). */
export async function getOnboardingStatus(agencyId: number) {
  const a = await getAgencyProfile(agencyId);
  return {
    plan: a?.plan ?? "gratuit",
    logo: Boolean(a?.logo_url),
    identite: Boolean(a?.siret && a?.address && a?.phone && a?.iban),
    cartePro: Boolean(a?.carte_pro_number && a?.caisse_garantie),
  };
}

export async function updateAgencyProfile(formData: FormData) {
  const session = await requireAgency();
  if (session.role !== "admin") throw new Error("Réservé au patron de l'agence.");

  const logoUrl = String(formData.get("logoUrl") || "").trim() || null;
  const siret = String(formData.get("siret") || "").trim() || null;
  const address = String(formData.get("address") || "").trim() || null;
  const phone = String(formData.get("phone") || "").trim() || null;
  const iban = String(formData.get("iban") || "").trim() || null;
  const cartePro = String(formData.get("cartePro") || "").trim() || null;
  const caisseGarantie = String(formData.get("caisseGarantie") || "").trim() || null;

  await query(
    `UPDATE agencies
     SET logo_url = $2, siret = $3, address = $4, phone = $5, iban = $6, carte_pro_number = $7, caisse_garantie = $8
     WHERE id = $1`,
    [session.agencyId, logoUrl, siret, address, phone, iban, cartePro, caisseGarantie]
  );

  revalidatePath("/dashboard/parametres");
  revalidatePath("/dashboard/parametres/agence");
  revalidatePath("/dashboard");
}

// ---------- DEMANDES D'APPEL DE 30 MIN (closing version gratuite) ----------

export async function createCallRequest(formData: FormData) {
  const session = await requireAgency();

  const fullName = String(formData.get("fullName") || session.fullName || "").trim();
  const email = String(formData.get("email") || session.email || "").trim();
  const phone = String(formData.get("phone") || "").trim() || null;
  const availability = String(formData.get("availability") || "").trim() || null;
  const message = String(formData.get("message") || "").trim() || null;

  if (!fullName || !email) throw new Error("Nom et email requis.");

  await query(
    `INSERT INTO call_requests (agency_id, requested_by, full_name, email, phone, availability, message)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [session.agencyId, session.userId, fullName, email, phone, availability, message]
  );

  revalidatePath("/dashboard/parametres");
  revalidatePath("/admin/demandes-rdv");
}

export async function listCallRequests() {
  const session = await requireAgency();
  if (!isMyriaOwner(session)) throw new Error("Accès réservé.");

  return query<{
    id: number;
    agency_id: number;
    agency_name: string;
    full_name: string;
    email: string;
    phone: string | null;
    availability: string | null;
    message: string | null;
    status: string;
    created_at: string;
  }>(
    `SELECT cr.id, cr.agency_id, a.name as agency_name, cr.full_name, cr.email, cr.phone,
            cr.availability, cr.message, cr.status, cr.created_at
     FROM call_requests cr
     JOIN agencies a ON a.id = cr.agency_id
     ORDER BY cr.created_at DESC`
  );
}

export async function updateCallRequestStatus(formData: FormData) {
  const session = await requireAgency();
  if (!isMyriaOwner(session)) throw new Error("Accès réservé.");

  const id = Number(formData.get("id"));
  const status = String(formData.get("status") || "nouveau");
  if (!id) throw new Error("Demande invalide.");

  await query("UPDATE call_requests SET status = $2 WHERE id = $1", [id, status]);
  revalidatePath("/admin/demandes-rdv");
}
