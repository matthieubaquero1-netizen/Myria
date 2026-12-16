import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { createTenant, deleteTenant } from "@/lib/actions";
import Modal from "@/components/Modal";

export default async function LocatairesPage() {
  const session = await getSession();
  const agencyId = session!.agencyId;

  const tenants = await query<any>(
    `SELECT t.*, (SELECT COUNT(*) FROM leases l WHERE l.tenant_id = t.id AND l.status = 'actif') as active_leases
     FROM tenants t WHERE t.agency_id = $1 ORDER BY t.created_at DESC`,
    [agencyId]
  );

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-1">
        <h1 className="text-2xl font-semibold text-ink">Locataires</h1>
        <Modal buttonLabel="Ajouter un locataire" title="Ajouter un locataire" id="ajouter">
          <form action={createTenant} className="grid grid-cols-2 gap-3">
            <input name="full_name" placeholder="Nom complet" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="email" type="email" placeholder="Email" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="phone" placeholder="Téléphone" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <button type="submit" className="col-span-2 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">
              Ajouter
            </button>
          </form>
        </Modal>
      </div>
      <p className="text-ink/75 mb-6">{tenants.length} locataire(s).</p>

      <div className="glass-card-light rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-forest-50 text-ink/70">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Nom</th>
              <th className="text-left px-4 py-2 font-medium">Contact</th>
              <th className="text-left px-4 py-2 font-medium">Bail actif</th>
              <th className="text-left px-4 py-2 font-medium">Portail</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {tenants.map((t) => (
              <tr key={t.id} className="border-t border-forest-50">
                <td className="px-4 py-3">
                  {t.full_name}
                  {t.is_demo && <span className="ml-2 text-[0.65rem] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-600 align-middle">DEMO</span>}
                </td>
                <td className="px-4 py-3 text-ink/70">{t.email || "—"} {t.phone ? `· ${t.phone}` : ""}</td>
                <td className="px-4 py-3 text-ink/70">{t.active_leases > 0 ? "Oui" : "Non"}</td>
                <td className="px-4 py-3">
                  <a href={`/portail/locataire/${t.portal_token}`} className="text-forest-700 text-xs font-medium hover:underline">
                    Ouvrir →
                  </a>
                </td>
                <td className="px-4 py-3 text-right">
                  <form action={deleteTenant}>
                    <input type="hidden" name="id" value={t.id} />
                    <button className="text-amber-600 text-xs font-medium hover:underline">Supprimer</button>
                  </form>
                </td>
              </tr>
            ))}
            {tenants.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-ink/50">Aucun locataire pour l'instant.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
