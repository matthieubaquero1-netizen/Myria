import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { createOwner, deleteOwner } from "@/lib/actions";
import { getCoverPhotosForProperties } from "@/lib/photo-actions";
import Modal from "@/components/Modal";

export default async function ProprietairesPage() {
  const session = await getSession();
  const agencyId = session!.agencyId;

  const owners = await query<any>(
    `SELECT o.*, (SELECT COUNT(*) FROM properties p WHERE p.owner_id = o.id) as properties_count
     FROM owners o WHERE o.agency_id = $1 ORDER BY o.created_at DESC`,
    [agencyId]
  );

  const ownerProperties = await query<any>(
    `SELECT id, owner_id FROM properties WHERE agency_id = $1 AND owner_id IS NOT NULL`,
    [agencyId]
  );
  const coverPhotos = await getCoverPhotosForProperties(ownerProperties.map((p: any) => p.id));
  const thumbsByOwner: Record<number, string[]> = {};
  for (const p of ownerProperties) {
    const url = coverPhotos[p.id];
    if (!url) continue;
    (thumbsByOwner[p.owner_id] ||= []).push(url);
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-1">
        <h1 className="text-2xl font-semibold text-ink">Propriétaires</h1>
        <Modal buttonLabel="Ajouter un propriétaire" title="Ajouter un propriétaire" id="ajouter">
          <form action={createOwner} className="grid grid-cols-2 gap-3">
            <input name="full_name" placeholder="Nom complet" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="email" type="email" placeholder="Email" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="phone" placeholder="Téléphone" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="address" placeholder="Adresse" className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <button type="submit" className="col-span-2 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">
              Ajouter
            </button>
          </form>
        </Modal>
      </div>
      <p className="text-ink/75 mb-6">{owners.length} propriétaire(s).</p>

      <div className="glass-card-light rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-forest-50 text-ink/70">
            <tr>
              <th className="text-left px-4 py-2 font-medium"></th>
              <th className="text-left px-4 py-2 font-medium">Nom</th>
              <th className="text-left px-4 py-2 font-medium">Contact</th>
              <th className="text-left px-4 py-2 font-medium">Biens</th>
              <th className="text-left px-4 py-2 font-medium">Portail</th>
              <th className="text-left px-4 py-2 font-medium">État locatif</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {owners.map((o) => (
              <tr key={o.id} className="border-t border-forest-50">
                <td className="px-4 py-2">
                  {thumbsByOwner[o.id]?.length ? (
                    <div className="flex -space-x-2">
                      {thumbsByOwner[o.id].slice(0, 3).map((url, i) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={i} src={url} alt="" className="h-8 w-8 rounded-lg object-cover border-2 border-white" />
                      ))}
                    </div>
                  ) : (
                    <div className="h-8 w-8 rounded-lg bg-forest-50 flex items-center justify-center text-forest-300 text-xs">🏠</div>
                  )}
                </td>
                <td className="px-4 py-3">
                  {o.full_name}
                  {o.is_demo && <span className="ml-2 text-[0.65rem] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-600 align-middle">DEMO</span>}
                </td>
                <td className="px-4 py-3 text-ink/70">{o.email || "—"} {o.phone ? `· ${o.phone}` : ""}</td>
                <td className="px-4 py-3 text-ink/70">{o.properties_count}</td>
                <td className="px-4 py-3">
                  <a href={`/portail/proprietaire/${o.portal_token}`} className="text-forest-700 text-xs font-medium hover:underline">
                    Ouvrir →
                  </a>
                </td>
                <td className="px-4 py-3">
                  <a href={`/dashboard/proprietaires/${o.id}`} className="text-forest-700 text-xs font-medium hover:underline">
                    Voir le relevé →
                  </a>
                </td>
                <td className="px-4 py-3 text-right">
                  <form action={deleteOwner}>
                    <input type="hidden" name="id" value={o.id} />
                    <button className="text-amber-600 text-xs font-medium hover:underline">Supprimer</button>
                  </form>
                </td>
              </tr>
            ))}
            {owners.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-ink/50">Aucun propriétaire pour l'instant.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
