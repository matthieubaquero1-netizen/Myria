import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { addRentIndex, applyRentRevision } from "@/lib/actions";
import { redirect } from "next/navigation";
import { defaultPathFor } from "@/lib/rbac";
import Link from "next/link";

// prochaine_revision_date est stockée en TEXT "YYYY-MM-DD" (jamais via Date JS, pour éviter
// tout décalage de fuseau horaire) ; on la reformate nous-mêmes en DD/MM/YYYY.
function formatIsoDateFr(iso: string): string {
  const [y, m, d] = String(iso).split("-");
  return `${d}/${m}/${y}`;
}

const INDEX_LABELS: Record<string, string> = {
  IRL: "IRL — indice de référence des loyers (habitation)",
  ILC: "ILC — indice des loyers commerciaux",
  ILAT: "ILAT — indice des loyers des activités tertiaires",
};

export default async function IndexationPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect(defaultPathFor(session));
  const agencyId = session.agencyId;

  const indices = await query<any>(
    "SELECT * FROM rent_indices WHERE agency_id = $1 ORDER BY index_type, quarter DESC",
    [agencyId]
  );

  // Baux actifs dont la date anniversaire de révision est dépassée ou arrive dans les 30 jours.
  const dueLeases = await query<any>(
    `SELECT l.*, p.label as property_label, t.full_name as tenant_name
     FROM leases l
     JOIN properties p ON p.id = l.property_id
     JOIN tenants t ON t.id = l.tenant_id
     WHERE l.agency_id = $1 AND l.status = 'actif'
       AND l.indice_reference_valeur IS NOT NULL
       AND l.prochaine_revision_date IS NOT NULL
       AND l.prochaine_revision_date::date <= (CURRENT_DATE + INTERVAL '30 days')
     ORDER BY l.prochaine_revision_date::date ASC`,
    [agencyId]
  );

  const history = await query<any>(
    `SELECT rr.*, p.label as property_label
     FROM rent_revisions rr
     JOIN leases l ON l.id = rr.lease_id
     JOIN properties p ON p.id = l.property_id
     WHERE rr.agency_id = $1
     ORDER BY rr.applied_at DESC LIMIT 20`,
    [agencyId]
  );

  // Pour chaque bail dû, le dernier indice connu du même type (le plus récent trimestre saisi).
  const latestByType: Record<string, any> = {};
  for (const idx of indices) {
    if (!latestByType[idx.index_type]) latestByType[idx.index_type] = idx;
  }

  return (
    <div>
      <Link href="/dashboard/baux" className="inline-flex items-center gap-1.5 text-sm text-ink/60 hover:text-ink mb-4 transition">
        <span aria-hidden>←</span> Baux
      </Link>

      <h1 className="text-2xl font-semibold text-ink mb-1">Indexation des loyers</h1>
      <p className="text-ink/75 mb-6">
        Saisissez les indices publiés par l'INSEE chaque trimestre, Myria calcule et applique la révision des baux concernés.
      </p>

      <div className="grid lg:grid-cols-2 gap-6 mb-8">
        <div className="glass-card-light rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-ink mb-3">Ajouter un indice officiel</h2>
          <form action={addRentIndex} className="grid grid-cols-2 gap-3">
            <select name="index_type" required className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="IRL">IRL (habitation)</option>
              <option value="ILC">ILC (commerces)</option>
              <option value="ILAT">ILAT (activités tertiaires)</option>
            </select>
            <input name="quarter" placeholder="Trimestre (ex. 2026-T3)" required className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="value" type="number" step="0.01" placeholder="Valeur publiée" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <button type="submit" className="col-span-2 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">
              Enregistrer l'indice
            </button>
          </form>
          <p className="text-xs text-ink/50 mt-2">
            Valeurs publiées chaque trimestre par l'INSEE — à saisir vous-même, Myria n'a pas d'accès direct à leur flux.
          </p>
        </div>

        <div className="glass-card-light rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-ink mb-3">Indices enregistrés</h2>
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {indices.map((idx) => (
              <div key={idx.id} className="flex items-center justify-between text-sm px-2 py-1.5 rounded-lg bg-forest-50/50">
                <span className="text-ink/70">{idx.index_type} · {idx.quarter}</span>
                <span className="font-medium text-ink">{Number(idx.value).toFixed(2)}</span>
              </div>
            ))}
            {indices.length === 0 && <p className="text-sm text-ink/50">Aucun indice enregistré pour l'instant.</p>}
          </div>
        </div>
      </div>

      <h2 className="text-sm font-semibold text-ink/85 mb-3">Baux à réviser</h2>
      <div className="glass-card-light rounded-2xl overflow-hidden mb-8">
        <table className="w-full text-sm">
          <thead className="bg-forest-50 text-ink/70">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Bien</th>
              <th className="text-left px-4 py-2 font-medium">Locataire</th>
              <th className="text-left px-4 py-2 font-medium">Indice</th>
              <th className="text-left px-4 py-2 font-medium">Loyer actuel</th>
              <th className="text-left px-4 py-2 font-medium">Échéance</th>
              <th className="text-left px-4 py-2 font-medium">Nouveau loyer estimé</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {dueLeases.map((l) => {
              const candidates = indices.filter((i: any) => i.index_type === l.indice_type);
              const latest = latestByType[l.indice_type];
              const preview = latest
                ? Math.round(Number(l.rent_amount) * (Number(latest.value) / Number(l.indice_reference_valeur)) * 100) / 100
                : null;
              return (
                <tr key={l.id} className="border-t border-forest-50">
                  <td className="px-4 py-3">{l.property_label}</td>
                  <td className="px-4 py-3">{l.tenant_name}</td>
                  <td className="px-4 py-3 text-ink/70">{l.indice_type}</td>
                  <td className="px-4 py-3 text-ink/70">{Number(l.rent_amount).toLocaleString("fr-FR")} €</td>
                  <td className="px-4 py-3 text-ink/70">{formatIsoDateFr(l.prochaine_revision_date)}</td>
                  <td className="px-4 py-3 font-medium text-forest-700">
                    {preview !== null ? `${preview.toLocaleString("fr-FR")} €` : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {candidates.length > 0 ? (
                      <form action={applyRentRevision} className="flex items-center gap-1.5 justify-end">
                        <input type="hidden" name="lease_id" value={l.id} />
                        <select name="rent_index_id" className="rounded-lg border border-forest-100 px-2 py-1 text-xs">
                          {candidates.map((c: any) => (
                            <option key={c.id} value={c.id}>{c.quarter} · {Number(c.value).toFixed(2)}</option>
                          ))}
                        </select>
                        <button type="submit" className="text-xs text-forest-700 font-medium hover:underline whitespace-nowrap">
                          Appliquer
                        </button>
                      </form>
                    ) : (
                      <span className="text-xs text-amber-600">Aucun indice {l.indice_type} saisi</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {dueLeases.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-ink/50">Aucun bail à réviser pour le moment.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <h2 className="text-sm font-semibold text-ink/85 mb-3">Historique des révisions</h2>
      <div className="glass-card-light rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-forest-50 text-ink/70">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Bien</th>
              <th className="text-left px-4 py-2 font-medium">Indice</th>
              <th className="text-left px-4 py-2 font-medium">Ancien loyer</th>
              <th className="text-left px-4 py-2 font-medium">Nouveau loyer</th>
              <th className="text-left px-4 py-2 font-medium">Appliqué le</th>
            </tr>
          </thead>
          <tbody>
            {history.map((h) => (
              <tr key={h.id} className="border-t border-forest-50">
                <td className="px-4 py-3">{h.property_label}</td>
                <td className="px-4 py-3 text-ink/70">{h.index_type} · {h.quarter}</td>
                <td className="px-4 py-3 text-ink/70">{Number(h.old_rent).toLocaleString("fr-FR")} €</td>
                <td className="px-4 py-3 font-medium text-forest-700">{Number(h.new_rent).toLocaleString("fr-FR")} €</td>
                <td className="px-4 py-3 text-ink/70">{new Date(h.applied_at).toLocaleDateString("fr-FR")}</td>
              </tr>
            ))}
            {history.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-ink/50">Aucune révision appliquée pour l'instant.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
