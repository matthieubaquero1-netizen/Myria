import { getSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { createProperty, deleteProperty, setBiensViewMode } from "@/lib/actions";
import { getCoverPhotosForProperties } from "@/lib/photo-actions";
import { redirect } from "next/navigation";
import Modal from "@/components/Modal";
import PropertyCard from "@/components/PropertyCard";
import Link from "next/link";

const STATUS_FILTERS = [
  { key: "tous", label: "Tous" },
  { key: "disponible", label: "Disponibles" },
  { key: "loue", label: "Loués" },
  { key: "vendu", label: "Vendus" },
];

const TYPE_LABELS: Record<string, string> = {
  appartement: "Appartement",
  maison: "Maison",
  local: "Local commercial",
  garage: "Garage",
};

type SP = {
  statut?: string;
  type?: string;
  ville?: string;
  cp?: string;
  loyer_min?: string;
  loyer_max?: string;
  surface_min?: string;
  surface_max?: string;
  pieces?: string;
  proprietaire?: string;
  gestionnaire?: string;
  q?: string;
  tri?: string;
  vue?: string;
};

export default async function BiensPage({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const agencyId = session.agencyId;
  const sp = await searchParams;
  const statut = sp.statut || "tous";

  const userPref = await queryOne<any>("SELECT biens_view_mode FROM users WHERE id = $1", [session.userId]);
  const viewMode = sp.vue === "grid" || sp.vue === "table" ? sp.vue : userPref?.biens_view_mode || "grid";

  const myStats =
    session.role === "commercial_location"
      ? await queryOne<any>(
          `SELECT COALESCE(SUM((rent_amount + charges_amount) * 0.08), 0) as ca, COUNT(*) as baux
           FROM leases WHERE agent_id = $1 AND status = 'actif'`,
          [session.userId]
        )
      : null;

  // ---- Construction dynamique des filtres ----
  const where: string[] = ["p.agency_id = $1"];
  const params: any[] = [agencyId];
  function add(cond: string, value: any) {
    params.push(value);
    where.push(cond.replace("?", `$${params.length}`));
  }

  if (statut !== "tous") add("p.status = ?", statut);
  if (sp.type) add("p.type = ?", sp.type);
  if (sp.ville) add("p.city ILIKE ?", `%${sp.ville}%`);
  if (sp.cp) add("p.postal_code = ?", sp.cp);
  if (sp.surface_min) add("p.surface_m2 >= ?", Number(sp.surface_min));
  if (sp.surface_max) add("p.surface_m2 <= ?", Number(sp.surface_max));
  if (sp.pieces) add("p.rooms >= ?", Number(sp.pieces));
  if (sp.proprietaire) add("p.owner_id = ?", Number(sp.proprietaire));
  if (sp.gestionnaire) add("l.agent_id = ?", Number(sp.gestionnaire));
  if (sp.loyer_min) add("(l.rent_amount + COALESCE(l.charges_amount,0)) >= ?", Number(sp.loyer_min));
  if (sp.loyer_max) add("(l.rent_amount + COALESCE(l.charges_amount,0)) <= ?", Number(sp.loyer_max));
  if (sp.q) {
    const i1 = params.length + 1, i2 = params.length + 2, i3 = params.length + 3;
    params.push(`%${sp.q}%`, `%${sp.q}%`, `%${sp.q}%`);
    where.push(`(p.label ILIKE $${i1} OR p.address ILIKE $${i2} OR p.city ILIKE $${i3})`);
  }

  const sortMap: Record<string, string> = {
    prix_asc: "(l.rent_amount) ASC NULLS LAST",
    prix_desc: "(l.rent_amount) DESC NULLS LAST",
    surface_asc: "p.surface_m2 ASC NULLS LAST",
    surface_desc: "p.surface_m2 DESC NULLS LAST",
    recent: "p.created_at DESC",
    maj: "p.updated_at DESC",
  };
  const orderBy = sortMap[sp.tri || ""] || "p.created_at DESC";

  const properties = await query<any>(
    `SELECT p.*, o.full_name as owner_name, l.rent_amount, l.charges_amount, t.full_name as tenant_name, u.full_name as agent_name
     FROM properties p
     LEFT JOIN owners o ON o.id = p.owner_id
     LEFT JOIN leases l ON l.property_id = p.id AND l.status = 'actif'
     LEFT JOIN tenants t ON t.id = l.tenant_id
     LEFT JOIN users u ON u.id = l.agent_id
     WHERE ${where.join(" AND ")}
     ORDER BY ${orderBy}`,
    params
  );

  const coverPhotos = await getCoverPhotosForProperties(properties.map((p: any) => p.id));

  const owners = await query<any>("SELECT id, full_name FROM owners WHERE agency_id = $1 ORDER BY full_name", [agencyId]);
  const agents = await query<any>(
    "SELECT id, full_name FROM users WHERE agency_id = $1 AND role = 'commercial_location' AND status = 'actif' ORDER BY full_name",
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

  // Reconstruit l'URL courante avec un paramètre modifié, pour les liens de tri/pagination/vue.
  function withParam(key: string, value: string) {
    const next = new URLSearchParams(sp as Record<string, string>);
    if (value) next.set(key, value);
    else next.delete(key);
    return `/dashboard/biens?${next.toString()}`;
  }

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

      {/* Barre de filtres */}
      <form method="get" className="glass-card-light rounded-2xl p-4 mb-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        <input type="hidden" name="vue" value={viewMode} />
        <input name="q" defaultValue={sp.q || ""} placeholder="Adresse, libellé, ville…" className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-xs" />
        <select name="type" defaultValue={sp.type || ""} className="rounded-lg border border-forest-100 px-3 py-2 text-xs">
          <option value="">Tous types</option>
          {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input name="ville" defaultValue={sp.ville || ""} placeholder="Ville" className="rounded-lg border border-forest-100 px-3 py-2 text-xs" />
        <input name="cp" defaultValue={sp.cp || ""} placeholder="Code postal" className="rounded-lg border border-forest-100 px-3 py-2 text-xs" />
        <input name="pieces" type="number" defaultValue={sp.pieces || ""} placeholder="Pièces min." className="rounded-lg border border-forest-100 px-3 py-2 text-xs" />
        <select name="statut" defaultValue={statut} className="rounded-lg border border-forest-100 px-3 py-2 text-xs">
          {STATUS_FILTERS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
        </select>
        <input name="loyer_min" type="number" defaultValue={sp.loyer_min || ""} placeholder="Loyer min €" className="rounded-lg border border-forest-100 px-3 py-2 text-xs" />
        <input name="loyer_max" type="number" defaultValue={sp.loyer_max || ""} placeholder="Loyer max €" className="rounded-lg border border-forest-100 px-3 py-2 text-xs" />
        <input name="surface_min" type="number" defaultValue={sp.surface_min || ""} placeholder="Surface min m²" className="rounded-lg border border-forest-100 px-3 py-2 text-xs" />
        <input name="surface_max" type="number" defaultValue={sp.surface_max || ""} placeholder="Surface max m²" className="rounded-lg border border-forest-100 px-3 py-2 text-xs" />
        <select name="proprietaire" defaultValue={sp.proprietaire || ""} className="rounded-lg border border-forest-100 px-3 py-2 text-xs">
          <option value="">Tout propriétaire</option>
          {owners.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}
        </select>
        <select name="gestionnaire" defaultValue={sp.gestionnaire || ""} className="rounded-lg border border-forest-100 px-3 py-2 text-xs">
          <option value="">Tout gestionnaire</option>
          {agents.map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
        </select>
        <select name="tri" defaultValue={sp.tri || ""} className="rounded-lg border border-forest-100 px-3 py-2 text-xs">
          <option value="">Tri : plus récents</option>
          <option value="maj">Récemment mis à jour</option>
          <option value="prix_asc">Loyer croissant</option>
          <option value="prix_desc">Loyer décroissant</option>
          <option value="surface_asc">Surface croissante</option>
          <option value="surface_desc">Surface décroissante</option>
        </select>
        <div className="flex gap-2 col-span-2 sm:col-span-1">
          <button type="submit" className="flex-1 bg-forest-700 text-white rounded-lg px-3 py-2 text-xs font-medium hover:bg-forest-900 transition">
            Filtrer
          </button>
          <Link href="/dashboard/biens" className="flex-1 text-center rounded-lg px-3 py-2 text-xs font-medium text-ink/60 border border-forest-100 hover:bg-forest-50 transition">
            Réinitialiser
          </Link>
        </div>
      </form>

      {/* Toggle grille / table — chaque bouton persiste la préférence (users.biens_view_mode) puis revient sur cette page avec les mêmes filtres. */}
      <div className="flex items-center justify-between mb-4">
        <div className="glass-card rounded-full p-1 flex gap-1 text-xs font-medium w-fit">
          <form action={setBiensViewMode}>
            <input type="hidden" name="mode" value="grid" />
            <input type="hidden" name="return_to" value={withParam("vue", "grid")} />
            <button type="submit" className={`px-3 py-1.5 rounded-full transition ${viewMode === "grid" ? "bg-forest-700 text-white" : "text-ink/60 hover:text-ink"}`}>
              ▦ Grille
            </button>
          </form>
          <form action={setBiensViewMode}>
            <input type="hidden" name="mode" value="table" />
            <input type="hidden" name="return_to" value={withParam("vue", "table")} />
            <button type="submit" className={`px-3 py-1.5 rounded-full transition ${viewMode === "table" ? "bg-forest-700 text-white" : "text-ink/60 hover:text-ink"}`}>
              ☰ Table
            </button>
          </form>
        </div>
      </div>

      {viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {properties.map((p: any) => (
            <PropertyCard
              key={p.id}
              property={{
                id: p.id,
                label: p.label,
                address: p.address,
                city: p.city,
                type: p.type,
                rooms: p.rooms,
                surface_m2: p.surface_m2,
                status: p.status,
                owner_name: p.owner_name,
                owner_id: p.owner_id,
                tenant_name: p.tenant_name,
                rent: p.rent_amount,
                estimated_value: p.estimated_value,
                coverUrl: coverPhotos[p.id] || null,
              }}
            />
          ))}
          {properties.length === 0 && (
            <p className="col-span-full text-center text-ink/50 py-10">Aucun bien ne correspond à ces filtres.</p>
          )}
        </div>
      ) : (
        <div className="glass-card-light rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-forest-50 text-ink/70">
              <tr>
                <th className="text-left px-4 py-2 font-medium"></th>
                <th className="text-left px-4 py-2 font-medium">Bien</th>
                <th className="text-left px-4 py-2 font-medium">Adresse</th>
                <th className="text-left px-4 py-2 font-medium">Propriétaire</th>
                <th className="text-left px-4 py-2 font-medium">Statut</th>
                <th className="text-left px-4 py-2 font-medium">Loyer / Valeur</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {properties.map((p: any) => (
                <tr key={p.id} className="border-t border-forest-50">
                  <td className="px-4 py-2">
                    <div className="h-10 w-10 rounded-lg overflow-hidden bg-forest-50 flex items-center justify-center">
                      {coverPhotos[p.id] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={coverPhotos[p.id]} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-forest-300 text-sm" aria-hidden>🏠</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/biens/${p.id}`} className="hover:underline">
                      {p.label} <span className="text-ink/50">· {p.type}</span>
                    </Link>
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
                    {p.rent_amount ? `${Number(p.rent_amount).toLocaleString("fr-FR")} €/mois` : p.estimated_value ? `${Number(p.estimated_value).toLocaleString("fr-FR")} € est.` : "—"}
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
                <tr><td colSpan={7} className="px-4 py-6 text-center text-ink/50">Aucun bien ne correspond à ces filtres.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
