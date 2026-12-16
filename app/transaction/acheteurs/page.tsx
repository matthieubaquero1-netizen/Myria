import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { createBuyer } from "@/lib/actions";
import Modal from "@/components/Modal";

export default async function AcheteursPage() {
  const session = await getSession();
  const agencyId = session!.agencyId;

  const buyers = await query<any>("SELECT * FROM buyers WHERE agency_id = $1 ORDER BY created_at DESC", [
    agencyId,
  ]);

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-1">
        <h1 className="text-2xl font-semibold text-ink">Acheteurs</h1>
        <Modal buttonLabel="Ajouter un acheteur" title="Ajouter un acheteur" id="ajouter">
          <form action={createBuyer} className="grid grid-cols-2 gap-3">
            <input name="full_name" placeholder="Nom complet" required className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="email" type="email" placeholder="Email" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="phone" placeholder="Téléphone" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="budget_max" type="number" placeholder="Budget max (€)" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="criteria" placeholder="Critères de recherche" className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <button type="submit" className="col-span-2 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">
              Ajouter l'acheteur
            </button>
          </form>
        </Modal>
      </div>
      <p className="text-ink/75 mb-6">{buyers.length} acheteur(s) en recherche.</p>

      <div className="glass-card-light rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-forest-50 text-ink/70">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Nom</th>
              <th className="text-left px-4 py-2 font-medium">Contact</th>
              <th className="text-left px-4 py-2 font-medium">Budget max</th>
              <th className="text-left px-4 py-2 font-medium">Critères</th>
            </tr>
          </thead>
          <tbody>
            {buyers.map((b: any) => (
              <tr key={b.id} className="border-t border-forest-50">
                <td className="px-4 py-3">{b.full_name}</td>
                <td className="px-4 py-3 text-ink/70">{b.email || "—"} {b.phone ? `· ${b.phone}` : ""}</td>
                <td className="px-4 py-3 text-ink/70">{b.budget_max ? `${Number(b.budget_max).toLocaleString("fr-FR")} €` : "—"}</td>
                <td className="px-4 py-3 text-ink/70">{b.criteria || "—"}</td>
              </tr>
            ))}
            {buyers.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-ink/50">Aucun acheteur pour l'instant.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
