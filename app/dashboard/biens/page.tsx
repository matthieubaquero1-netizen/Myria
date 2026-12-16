import { getSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { createProperty, deleteProperty } from "@/lib/actions";
import { redirect } from "next/navigation";
import Modal from "@/components/Modal";

const STATUS_FILTERS = [
  { key: "tous", label: "Tous" },
  { key: "disponible", label: "Disponibles" },
  { key: "loue", label: "Loués" },
  { key: "vendu", label: "Vendus" },
];

export default async function BiensPage({
  searchParams,
}: {
  searchParams: Promise<{ statut?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  const agencyId = session.agencyId;
  const sp = await searchParams;
  const statut = sp.statut || "tous";

  const myStats =
    session.role === "commercial_location"
      ? await queryOne<any>(
          `SELECT COALESCE(SUM((rent_amount + charges_amount) * 0.08), 0) as ca, COUNT(*) as baux
           FROM leases WHERE agent_id = $1 AND status = 'actif'`,
          [session.userId]
        )
      : null;

  const properties = await query<any>(
    `SELECT p.*, o.full_name as owner_name FROM properties p
     LEFT JOIN owners o ON o.id = p.owner_id
     WHERE p.agency_id = $1 ${statut !== "tous" ? "AND p.status = $2" : ""}
     ORDER BY p.created_at DESC`,
    statut !== "tous" ? [agencyId, statut] : [agencyId]
  );

  const owners = await query<any>(
    "SELECT id, full_name FROM owners WHERE agency_id = $1 ORDER BY full_name",
    [agencyId]
  );

  const statusLabel: Record<string, string> = {
    disponible: "Disponible",
    loue: "Loué",
    vendu: "Vendu",
    en_syndic: "En syndic",
  };
  const statusColor: Record<string, string> = {
    disponible: "bg-forest-50 text-forest-700",
    loue: "bg-amber-400/20 text-amber-600",
    vendu: "bg-amber-100 text-amber-600",
    en_syndic: "bg-forest-100 text-forest-700",
  };

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-1">
        <h1 className="text-2xl font-semibold text-ink">Biens</h1>
        <Modal buttonLabel="Ajouter un bien" title="Ajouter un bien" id="ajouter">
          <form action={createProperty} className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <input name="label" placeholder="Libellé (ex. T3 Centre-ville)" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <select name="type" className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="appartement">Appartement</option>
              <option value="maison">Maison</option>
              <option value="local">Local commercial</option>
              <option value="garage">Garage</option>
            </select>
            <input name="address" placeholder="Adresse" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="postal_code" placeholder="Code postal" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="city" placeholder="Ville" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="surface_m2" type="number" step="0.1" placeholder="Surface (m²)" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="rooms" type="number" placeholder="Pièces" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <select name="owner_id" className="col-span-2 sm:col-span-1 rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="">Sans propriétaire</option>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>{o.full_name}</option>
              ))}
            </select>
            <input name="estimated_value" type="number" placeholder="Valeur estimée (€)" className="col-span-2 sm:col-span-3 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <button type="submit" className="col-span-2 sm:col-span-3 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">
              Ajouter
            </button>
          </form>
        </Modal>
      </div>
      <p className="text-ink/60 mb-4">{properties.length} bien(s) en portefeuille.</p>

      <div className="glass-card rounded-full p-1 flex flex-wrap gap-1 text-xs font-medium mb-6 w-fit">
        {STATUS_FILTERS.map((f) => (
          <a
            key={f.key}
            href={f.key === "tous" ? "/dashboard/biens" : `/dashboard/biens?statut=${f.key}`}
            className={`px-3 py-1.5 rounded-full transition ${
              statut === f.key ? "bg-forest-700 text-white" : "text-ink/60 hover:text-ink"
            }`}
          >
            {f.label}
          </a>
        ))}
      </div>

      {myStats && (
        <div className="glass-emerald rounded-2xl p-6 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sm text-white/70">Votre chiffre d'affaires personnel</p>
            <p className="text-3xl font-bold text-white mt-1">
              {Number(myStats.ca).toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €
              <span className="text-sm font-normal text-white/50"> / mois</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold text-forest-700">{myStats.baux}</p>
            <p className="text-xs text-white/60">bail/baux en gestion active</p>
          </div>
        </div>
      )}


      <div className="glass-card-light rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-forest-50 text-ink/70">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Bien</th>
              <th className="text-left px-4 py-2 font-medium">Adresse</th>
              <th className="text-left px-4 py-2 font-medium">Propriétaire</th>
              <th className="text-left px-4 py-2 font-medium">Statut</th>
              <th className="text-left px-4 py-2 font-medium">Valeur est.</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {properties.map((p) => (
              <tr key={p.id} className="border-t border-forest-50">
                <td className="px-4 py-3">
                  {p.label} <span className="text-ink/50">· {p.type}</span>
                  {p.is_demo && <span className="ml-2 text-[0.65rem] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-600 align-middle">DEMO</span>}
                </td>
                <td className="px-4 py-3 text-ink/70">{p.address}{p.city ? `, ${p.city}` : ""}</td>
                <td className="px-4 py-3 text-ink/70">{p.owner_name || "—"}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColor[p.status] || ""}`}>
                    {statusLabel[p.status] || p.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-ink/70">
                  {p.estimated_value ? `${Number(p.estimated_value).toLocaleString("fr-FR")} €` : "—"}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {p.status !== "loue" && (
                    <a href={`/dashboard/biens/${p.id}/relocation`} className="text-forest-700 text-xs font-medium hover:underline mr-3">
                      Remettre en location
                    </a>
                  )}
                  <form action={deleteProperty} className="inline">
                    <input type="hidden" name="id" value={p.id} />
                    <button className="text-amber-600 text-xs font-medium hover:underline">Supprimer</button>
                  </form>
                </td>
              </tr>
            ))}
            {properties.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-ink/50">Aucun bien pour l'instant.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
