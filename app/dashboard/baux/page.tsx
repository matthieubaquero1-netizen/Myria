import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { terminateLease, updateLeaseFees } from "@/lib/actions";
import { redirect } from "next/navigation";
import { defaultPathFor } from "@/lib/rbac";
import Modal from "@/components/Modal";
import CreateLeaseForm from "@/components/CreateLeaseForm";
import Link from "next/link";
import { getCoverPhotosForProperties } from "@/lib/photo-actions";

export default async function BauxPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect(defaultPathFor(session));
  const agencyId = session.agencyId;

  const leases = await query<any>(
    `SELECT l.*, p.label as property_label, t.full_name as tenant_name, u.full_name as agent_name
     FROM leases l
     JOIN properties p ON p.id = l.property_id
     JOIN tenants t ON t.id = l.tenant_id
     LEFT JOIN users u ON u.id = l.agent_id
     WHERE l.agency_id = $1 ORDER BY l.created_at DESC`,
    [agencyId]
  );
  const coverPhotos = await getCoverPhotosForProperties(leases.map((l: any) => l.property_id));

  const properties = await query<any>(
    "SELECT id, label FROM properties WHERE agency_id = $1 AND status != 'loue' ORDER BY label",
    [agencyId]
  );
  const tenants = await query<any>(
    "SELECT id, full_name FROM tenants WHERE agency_id = $1 ORDER BY full_name",
    [agencyId]
  );
  const agents = await query<any>(
    "SELECT id, full_name FROM users WHERE agency_id = $1 AND role = 'commercial_location' AND status = 'actif' ORDER BY full_name",
    [agencyId]
  );

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-1">
        <h1 className="text-2xl font-semibold text-ink">Baux</h1>
        <div className="flex items-center gap-3">
          <Link href="/dashboard/baux/indexation" className="text-sm text-forest-700 font-medium hover:underline">
            Indexation des loyers →
          </Link>
          <Modal buttonLabel="Créer un bail" title="Créer un bail" id="ajouter">
            <CreateLeaseForm properties={properties} tenants={tenants} agents={agents} />
            {properties.length === 0 && (
              <p className="text-xs text-amber-600 mt-3">Aucun bien disponible — ajoutez d'abord un bien non loué.</p>
            )}
          </Modal>
        </div>
      </div>
      <p className="text-ink/75 mb-6">{leases.length} bail / baux.</p>

      <div className="glass-card-light rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-forest-50 text-ink/70">
            <tr>
              <th className="text-left px-4 py-2 font-medium"></th>
              <th className="text-left px-4 py-2 font-medium">Bien</th>
              <th className="text-left px-4 py-2 font-medium">Locataire</th>
              <th className="text-left px-4 py-2 font-medium">Catégorie</th>
              <th className="text-left px-4 py-2 font-medium">Loyer + charges</th>
              <th className="text-left px-4 py-2 font-medium">Commercial</th>
              <th className="text-left px-4 py-2 font-medium">Début</th>
              <th className="text-left px-4 py-2 font-medium">Statut</th>
              <th className="text-left px-4 py-2 font-medium">Honoraires</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {leases.map((l) => (
              <tr key={l.id} className="border-t border-forest-50">
                <td className="px-4 py-2">
                  <div className="h-10 w-10 rounded-lg overflow-hidden bg-forest-50 flex items-center justify-center">
                    {coverPhotos[l.property_id] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={coverPhotos[l.property_id]} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-forest-300 text-sm" aria-hidden>🏠</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Link href={`/dashboard/biens/${l.property_id}`} className="hover:underline">{l.property_label}</Link>
                </td>
                <td className="px-4 py-3">{l.tenant_name}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${l.bail_category === "commercial" ? "bg-amber-100 text-amber-700" : "bg-ink/5 text-ink/60"}`}>
                    {l.bail_category === "commercial" ? "Commercial" : "Habitation"}
                  </span>
                </td>
                <td className="px-4 py-3 text-ink/70">{(l.rent_amount + l.charges_amount).toLocaleString("fr-FR")} €</td>
                <td className="px-4 py-3 text-ink/70">{l.agent_name || "—"}</td>
                <td className="px-4 py-3 text-ink/70">{l.start_date}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${l.status === "actif" ? "bg-forest-50 text-forest-700" : "bg-ink/5 text-ink/50"}`}>
                    {l.status === "actif" ? "Actif" : "Terminé"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <form action={updateLeaseFees} className="flex items-center gap-1 flex-wrap">
                    <input type="hidden" name="id" value={l.id} />
                    <input
                      name="location_fee"
                      type="number"
                      step="0.01"
                      defaultValue={Number(l.location_fee)}
                      className="w-20 rounded-lg border border-forest-100 px-2 py-1 text-sm"
                      title="Honoraires de location (€, une fois)"
                    />
                    <span className="text-ink/50 text-xs">€ loc ·</span>
                    <input
                      name="gestion_fee_pct"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      defaultValue={Number(l.gestion_fee_pct)}
                      className="w-14 rounded-lg border border-forest-100 px-2 py-1 text-sm"
                      title="% de gestion sur loyers encaissés"
                    />
                    <span className="text-ink/50 text-xs">% gest.</span>
                    <button type="submit" className="text-xs text-forest-700 font-medium hover:underline">
                      OK
                    </button>
                  </form>
                </td>
                <td className="px-4 py-3 text-right">
                  {l.status === "actif" && (
                    <form action={terminateLease}>
                      <input type="hidden" name="id" value={l.id} />
                      <button className="text-amber-600 text-xs font-medium hover:underline">Résilier</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {leases.length === 0 && (
              <tr><td colSpan={10} className="px-4 py-6 text-center text-ink/50">Aucun bail pour l'instant.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
