import { getSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import {
  getOrCreateRelocation,
  updateRelocationStep1,
  updateRelocationStep2,
  updateRelocationStep3,
  addRentalCandidate,
  updateCandidateStatus,
  finalizeRelocation,
} from "@/lib/actions";
import { redirect } from "next/navigation";
import Link from "next/link";
import CandidateStatusSelect from "@/components/CandidateStatusSelect";

const CANDIDATE_STATUS: Record<string, string> = {
  nouveau: "Nouveau prospect",
  visite_programmee: "Visite programmée",
  visite_effectuee: "Visite effectuée",
  dossier_recu: "Dossier reçu",
  a_etudier: "Dossier à étudier",
  retenu: "Candidat retenu",
  refuse: "Candidat refusé",
};
const CANDIDATE_ORDER = Object.keys(CANDIDATE_STATUS);

export default async function RelocationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "commercial_transaction") redirect("/transaction");

  const { id } = await params;
  const { done } = await searchParams;
  const propertyId = Number(id);
  const agencyId = session.agencyId;

  const property = await queryOne<any>(
    `SELECT p.*, o.full_name as owner_name, o.email as owner_email, o.phone as owner_phone
     FROM properties p LEFT JOIN owners o ON o.id = p.owner_id
     WHERE p.id = $1 AND p.agency_id = $2`,
    [propertyId, agencyId]
  );
  if (!property) redirect("/dashboard/biens");

  const lastLease = await queryOne<any>(
    `SELECT l.*, t.full_name as tenant_name FROM leases l
     LEFT JOIN tenants t ON t.id = l.tenant_id
     WHERE l.property_id = $1 AND l.agency_id = $2 ORDER BY l.created_at DESC LIMIT 1`,
    [propertyId, agencyId]
  );

  // Si le bien est déjà loué et qu'aucun workflow n'est en cours, ne pas en recréer un vide :
  // le bail actuel est le dernier mot, sauf si l'utilisateur vient d'y accéder via "?done=1".
  const openRelocation = await queryOne<any>(
    "SELECT * FROM relocations WHERE property_id = $1 AND agency_id = $2 AND status = 'en_cours' ORDER BY created_at DESC LIMIT 1",
    [propertyId, agencyId]
  );
  if (!openRelocation && property.status === "loue" && !done) {
    return (
      <div className="max-w-xl mx-auto text-center py-20">
        <p className="text-white/80 mb-2">{property.label} est actuellement loué.</p>
        <p className="text-white/50 text-sm mb-6">
          {lastLease?.tenant_name && `Locataire : ${lastLease.tenant_name} · `}
          Loyer : {lastLease ? `${Number(lastLease.rent_amount).toLocaleString("fr-FR")} €` : "—"}
        </p>
        <Link href="/dashboard/baux" className="bg-forest-700 text-white rounded-lg px-5 py-2.5 text-sm font-medium hover:bg-forest-900 transition">
          Voir le bail en cours
        </Link>
      </div>
    );
  }

  const relocation = await getOrCreateRelocation(propertyId);
  const candidates = await query<any>(
    "SELECT * FROM rental_candidates WHERE relocation_id = $1 ORDER BY created_at DESC",
    [relocation.id]
  );

  const step1Done =
    relocation.step1_edl_recupere && relocation.step1_travaux_verifies &&
    relocation.step1_nettoyage_fait && relocation.step1_diagnostics_verifies;
  const step2Done = !!relocation.target_rent;
  const step3Done = !!relocation.listing_description;
  const step4Done = candidates.some((c: any) => c.status === "retenu") || relocation.status === "termine";
  const stepsDone = [step1Done, step2Done, step3Done, step4Done, relocation.status === "termine"].filter(Boolean).length;

  const vacantSince = lastLease?.end_date || lastLease?.start_date || null;
  const vacancyDays = vacantSince
    ? Math.max(0, Math.floor((Date.now() - new Date(vacantSince).getTime()) / 86400000))
    : null;
  const targetRent = relocation.target_rent || lastLease?.rent_amount || null;
  const estimatedLoss = vacancyDays && targetRent ? Math.round((vacancyDays / 30) * targetRent) : null;

  if (relocation.status === "termine" || done) {
    const newLease = await queryOne<any>(
      `SELECT l.*, t.full_name as tenant_name FROM leases l LEFT JOIN tenants t ON t.id = l.tenant_id
       WHERE l.property_id = $1 AND l.agency_id = $2 ORDER BY l.created_at DESC LIMIT 1`,
      [propertyId, agencyId]
    );
    return (
      <div className="max-w-2xl mx-auto text-center py-16">
        <div className="glass-emerald rounded-2xl p-10">
          <h1 className="text-2xl font-bold text-white mb-2">Votre logement est remis en location</h1>
          <p className="text-white/70 mb-6">{property.label} · {property.address}</p>
          <div className="grid grid-cols-2 gap-4 text-left text-sm mb-8">
            <div><p className="text-white/50">Nouveau locataire</p><p className="text-white font-medium">{newLease?.tenant_name || "—"}</p></div>
            <div><p className="text-white/50">Nouveau loyer</p><p className="text-white font-medium">{newLease ? `${Number(newLease.rent_amount).toLocaleString("fr-FR")} €` : "—"}</p></div>
            <div><p className="text-white/50">Date d'entrée</p><p className="text-white font-medium">{newLease?.start_date || "—"}</p></div>
            <div><p className="text-white/50">Bail</p><p className="text-white font-medium">Créé et actif</p></div>
          </div>
          <Link href="/dashboard/baux" className="bg-amber-500 text-forest-900 rounded-lg px-5 py-2.5 text-sm font-semibold hover:brightness-105 transition">
            Accéder à la fiche de gestion →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <Link href="/dashboard/biens" className="text-xs text-white/50 hover:text-white">← Retour au portefeuille</Link>
      <h1 className="text-2xl font-semibold text-white mt-2 mb-1">Remise en location</h1>
      <p className="text-white/75 mb-1">{property.label} · {property.address}{property.city ? `, ${property.city}` : ""}</p>
      <p className="text-white/50 text-sm mb-6">
        Propriétaire : {property.owner_name || "—"}
        {lastLease && ` · Ancien loyer : ${Number(lastLease.rent_amount).toLocaleString("fr-FR")} €`}
        {vacantSince && ` · Vacant depuis le ${vacantSince}`}
      </p>

      {/* Progression */}
      <div className="glass-card rounded-xl p-4 mb-8 flex items-center gap-2">
        {["Logement", "Conditions", "Annonce", "Candidatures", "Entrée"].map((label, i) => (
          <div key={label} className="flex-1 flex items-center gap-2">
            <div className={`h-1.5 flex-1 rounded-full ${i < stepsDone ? "bg-emerald-400" : "bg-white/15"}`} />
            <span className={`text-xs hidden sm:inline ${i < stepsDone ? "text-emerald-400" : "text-white/40"}`}>{label}</span>
          </div>
        ))}
      </div>

      {/* Cockpit vacance */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        <div><p className="text-xs text-white/50">Jours de vacance</p><p className="text-lg font-semibold text-white">{vacancyDays ?? "—"}</p></div>
        <div><p className="text-xs text-white/50">Loyer cible</p><p className="text-lg font-semibold text-white">{targetRent ? `${Number(targetRent).toLocaleString("fr-FR")} €` : "—"}</p></div>
        <div><p className="text-xs text-white/50">Perte locative estimée</p><p className="text-lg font-semibold text-amber-400">{estimatedLoss ? `${estimatedLoss.toLocaleString("fr-FR")} €` : "—"}</p></div>
        <div><p className="text-xs text-white/50">Candidatures</p><p className="text-lg font-semibold text-white">{candidates.length}</p></div>
      </div>

      {/* Étape 1 */}
      <section className="mb-8 pb-8 border-b border-white/12">
        <h2 className="text-sm font-semibold text-white mb-3">1. Préparer le logement {step1Done && <span className="text-emerald-400">✓</span>}</h2>
        <form action={updateRelocationStep1} className="space-y-2">
          <input type="hidden" name="relocation_id" value={relocation.id} />
          <input type="hidden" name="property_id" value={propertyId} />
          {[
            ["step1_edl_recupere", "État des lieux de sortie récupéré"],
            ["step1_travaux_verifies", "Travaux vérifiés"],
            ["step1_nettoyage_fait", "Nettoyage effectué"],
            ["step1_diagnostics_verifies", "Diagnostics vérifiés et à jour"],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 text-sm text-white/80">
              <input type="checkbox" name={key} defaultChecked={relocation[key]} className="accent-emerald-500" />
              {label}
            </label>
          ))}
          <div className="flex gap-3 pt-2">
            <button type="submit" className="bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">Enregistrer</button>
            <Link href={`/dashboard/taches?property_id=${propertyId}`} className="glass-pill rounded-lg px-4 py-2 text-sm text-white/80 flex items-center">+ Créer une intervention / tâche</Link>
          </div>
        </form>
      </section>

      {/* Étape 2 */}
      <section className="mb-8 pb-8 border-b border-white/12">
        <h2 className="text-sm font-semibold text-white mb-3">2. Définir les conditions de location {step2Done && <span className="text-emerald-400">✓</span>}</h2>
        <form action={updateRelocationStep2} className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <input type="hidden" name="relocation_id" value={relocation.id} />
          <input type="hidden" name="property_id" value={propertyId} />
          <input name="target_rent" type="number" placeholder="Loyer (€)" defaultValue={relocation.target_rent || lastLease?.rent_amount || ""} className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <input name="target_charges" type="number" placeholder="Charges (€)" defaultValue={relocation.target_charges || lastLease?.charges_amount || ""} className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <input name="target_deposit" type="number" placeholder="Dépôt de garantie (€)" defaultValue={relocation.target_deposit || lastLease?.deposit_amount || ""} className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <select name="lease_type" defaultValue={relocation.lease_type} className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
            <option value="nue">Location nue</option>
            <option value="meublee">Location meublée</option>
          </select>
          <label className="col-span-2 flex items-center gap-2 text-sm text-white/80">
            <input type="checkbox" name="furnished" defaultChecked={relocation.furnished} className="accent-emerald-500" /> Logement meublé
          </label>
          <button type="submit" className="col-span-2 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">Enregistrer les conditions</button>
        </form>
      </section>

      {/* Étape 3 */}
      <section className="mb-8 pb-8 border-b border-white/12">
        <h2 className="text-sm font-semibold text-white mb-3">3. Préparer l'annonce {step3Done && <span className="text-emerald-400">✓</span>}</h2>
        <p className="text-xs text-white/50 mb-3">
          Diffusion et génération IA de l'annonce : bientôt disponible (aucune intégration de publication n'existe encore). Vous pouvez dès maintenant rédiger la description pour la garder prête.
        </p>
        <form action={updateRelocationStep3} className="space-y-3">
          <input type="hidden" name="relocation_id" value={relocation.id} />
          <input type="hidden" name="property_id" value={propertyId} />
          <textarea name="listing_description" rows={4} placeholder="Description du logement pour l'annonce…" defaultValue={relocation.listing_description || ""} className="w-full rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <button type="submit" className="bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">Enregistrer la description</button>
        </form>
      </section>

      {/* Étape 4 */}
      <section className="mb-8 pb-8 border-b border-white/12">
        <h2 className="text-sm font-semibold text-white mb-3">4. Gérer les candidatures et les visites</h2>
        <form action={addRentalCandidate} className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-4">
          <input type="hidden" name="relocation_id" value={relocation.id} />
          <input type="hidden" name="property_id" value={propertyId} />
          <input name="full_name" required placeholder="Nom du candidat" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <input name="email" placeholder="Email" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <input name="phone" placeholder="Téléphone" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <button type="submit" className="bg-forest-700 text-white rounded-lg px-3 py-2 text-sm font-medium hover:bg-forest-900 transition">Ajouter le candidat</button>
        </form>

        {candidates.length === 0 ? (
          <p className="text-sm text-white/50">Aucune candidature pour l'instant.</p>
        ) : (
          <div className="space-y-2">
            {candidates.map((c: any) => (
              <div key={c.id} className="flex items-center justify-between gap-3 text-sm py-2 border-b border-white/8">
                <div>
                  <p className="text-white">{c.full_name}</p>
                  <p className="text-white/50 text-xs">{c.email || c.phone || "—"}</p>
                </div>
                <form action={updateCandidateStatus} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="property_id" value={propertyId} />
                  <CandidateStatusSelect options={CANDIDATE_STATUS} defaultValue={c.status} />
                </form>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Étape 5 */}
      <section className="mb-8">
        <h2 className="text-sm font-semibold text-white mb-3">5. Préparer l'entrée du locataire</h2>
        {candidates.filter((c: any) => c.status === "retenu" || c.status === "a_etudier" || c.status === "dossier_recu").length === 0 ? (
          <p className="text-sm text-white/50">Sélectionnez d'abord un candidat ci-dessus (statut « Dossier reçu » ou plus avancé) pour finaliser son entrée.</p>
        ) : (
          <form action={finalizeRelocation} className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <input type="hidden" name="relocation_id" value={relocation.id} />
            <input type="hidden" name="property_id" value={propertyId} />
            <select name="candidate_id" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="">— Choisir le candidat retenu —</option>
              {candidates
                .filter((c: any) => c.status !== "refuse")
                .map((c: any) => (
                  <option key={c.id} value={c.id}>{c.full_name}</option>
                ))}
            </select>
            <input name="start_date" type="date" required className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <div />
            <input name="rent_amount" type="number" required placeholder="Loyer (€)" defaultValue={relocation.target_rent || ""} className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="charges_amount" type="number" placeholder="Charges (€)" defaultValue={relocation.target_charges || ""} className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="deposit_amount" type="number" placeholder="Dépôt (€)" defaultValue={relocation.target_deposit || ""} className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <button type="submit" className="bg-amber-500 text-forest-900 rounded-lg px-3 py-2 text-sm font-semibold hover:brightness-105 transition">
              Créer le bail & finaliser
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
