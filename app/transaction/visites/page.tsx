import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { createVisit } from "@/lib/actions";

export default async function VisitesPage() {
  const session = await getSession();
  const agencyId = session!.agencyId;

  const visits = await query<any>(
    `SELECT v.*, m.label as mandate_label, b.full_name as buyer_name
     FROM visits v
     JOIN sale_mandates m ON m.id = v.mandate_id
     JOIN buyers b ON b.id = v.buyer_id
     WHERE v.agency_id = $1 ORDER BY v.visit_date DESC`,
    [agencyId]
  );
  const mandates = await query<any>("SELECT id, label FROM sale_mandates WHERE agency_id = $1 ORDER BY label", [
    agencyId,
  ]);
  const buyers = await query<any>("SELECT id, full_name FROM buyers WHERE agency_id = $1 ORDER BY full_name", [
    agencyId,
  ]);

  return (
    <div>
      <h1 className="text-2xl font-semibold text-white mb-1">Visites</h1>
      <p className="text-white/75 mb-6">{visits.length} visite(s) planifiée(s) ou réalisée(s).</p>

      <div className="glass-card-light rounded-2xl p-5 mb-8">
        <h2 className="text-sm font-semibold text-ink mb-3">Planifier une visite</h2>
        <form action={createVisit} className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <select name="mandate_id" required className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
            <option value="">— Bien —</option>
            {mandates.map((m: any) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
          <select name="buyer_id" required className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
            <option value="">— Acheteur —</option>
            {buyers.map((b: any) => (
              <option key={b.id} value={b.id}>{b.full_name}</option>
            ))}
          </select>
          <input name="visit_date" type="date" required className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <input name="notes" placeholder="Notes" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <button type="submit" className="col-span-2 md:col-span-4 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">
            Planifier
          </button>
        </form>
      </div>

      <div className="glass-card-light rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-forest-50 text-ink/70">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Date</th>
              <th className="text-left px-4 py-2 font-medium">Bien</th>
              <th className="text-left px-4 py-2 font-medium">Acheteur</th>
              <th className="text-left px-4 py-2 font-medium">Notes</th>
            </tr>
          </thead>
          <tbody>
            {visits.map((v: any) => (
              <tr key={v.id} className="border-t border-forest-50">
                <td className="px-4 py-3">{v.visit_date}</td>
                <td className="px-4 py-3">{v.mandate_label}</td>
                <td className="px-4 py-3 text-ink/70">{v.buyer_name}</td>
                <td className="px-4 py-3 text-ink/70">{v.notes || "—"}</td>
              </tr>
            ))}
            {visits.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-ink/50">Aucune visite pour l'instant.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
