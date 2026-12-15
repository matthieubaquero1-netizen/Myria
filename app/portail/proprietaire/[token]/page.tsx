import { query, queryOne } from "@/lib/db";
import { notFound } from "next/navigation";

export default async function OwnerPortal({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const owner = await queryOne<any>("SELECT * FROM owners WHERE portal_token = $1", [token]);
  if (!owner) notFound();

  const properties = await query<any>("SELECT * FROM properties WHERE owner_id = $1", [owner.id]);

  const receipts = await query<any>(
    `SELECT r.*, p.label as property_label FROM receipts r
     JOIN leases l ON l.id = r.lease_id
     JOIN properties p ON p.id = l.property_id
     WHERE p.owner_id = $1 ORDER BY r.period DESC LIMIT 12`,
    [owner.id]
  );

  return (
    <div className="min-h-screen bg-cream px-6 py-10">
      <div className="max-w-3xl mx-auto">
        <p className="text-sm text-forest-700 font-semibold mb-1">Espace propriétaire</p>
        <h1 className="text-2xl font-semibold text-ink mb-8">Bonjour {owner.full_name}</h1>

        <h2 className="text-sm font-semibold text-ink/70 uppercase tracking-wide mb-3">Vos biens</h2>
        <div className="grid gap-3 mb-10">
          {properties.map((p) => (
            <div key={p.id} className="bg-white rounded-xl border border-forest-100 p-4">
              <p className="font-medium text-ink">{p.label}</p>
              <p className="text-sm text-ink/60">{p.address}{p.city ? `, ${p.city}` : ""}</p>
            </div>
          ))}
          {properties.length === 0 && <p className="text-ink/50 text-sm">Aucun bien enregistré.</p>}
        </div>

        <h2 className="text-sm font-semibold text-ink/70 uppercase tracking-wide mb-3">Derniers encaissements</h2>
        <div className="bg-white rounded-xl border border-forest-100 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-forest-50 text-ink/70">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Période</th>
                <th className="text-left px-4 py-2 font-medium">Bien</th>
                <th className="text-left px-4 py-2 font-medium">Montant</th>
                <th className="text-left px-4 py-2 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody>
              {receipts.map((r) => (
                <tr key={r.id} className="border-t border-forest-50">
                  <td className="px-4 py-3">{r.period}</td>
                  <td className="px-4 py-3">{r.property_label}</td>
                  <td className="px-4 py-3">{Number(r.total_amount).toLocaleString("fr-FR")} €</td>
                  <td className="px-4 py-3">{r.status === "payee" ? "Payée" : "En attente"}</td>
                </tr>
              ))}
              {receipts.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-ink/50">Aucun encaissement pour l'instant.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
