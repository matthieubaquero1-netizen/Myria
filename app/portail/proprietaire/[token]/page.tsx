import { query, queryOne } from "@/lib/db";
import { notFound } from "next/navigation";
import Link from "next/link";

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
    <div className="min-h-screen app-gradient-bg px-6 py-8">
      <div className="max-w-3xl mx-auto">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-white/80 hover:text-white text-sm font-medium mb-6 transition"
        >
          <span aria-hidden="true">←</span> Retour au CRM
        </Link>

        <div className="glass-card rounded-3xl p-8 mb-6">
          <p className="text-white/70 text-sm mb-1">Espace propriétaire</p>
          <h1 className="text-3xl font-bold text-white">Bonjour {owner.full_name}</h1>
        </div>

        <h2 className="text-sm font-semibold text-white/85 mb-3">Vos biens</h2>
        <div className="grid gap-3 mb-6">
          {properties.map((p) => (
            <div key={p.id} className="glass-card-light rounded-2xl p-4">
              <p className="font-medium text-ink">{p.label}</p>
              <p className="text-sm text-ink/60">{p.address}{p.city ? `, ${p.city}` : ""}</p>
            </div>
          ))}
          {properties.length === 0 && <p className="text-white/60 text-sm">Aucun bien enregistré.</p>}
        </div>

        <h2 className="text-sm font-semibold text-white/85 mb-3">Derniers encaissements</h2>
        <div className="glass-card-light rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="text-ink/70">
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
