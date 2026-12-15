import { query, queryOne } from "@/lib/db";
import { notFound } from "next/navigation";

export default async function TenantPortal({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const tenant = await queryOne<any>("SELECT * FROM tenants WHERE portal_token = $1", [token]);
  if (!tenant) notFound();

  const lease = await queryOne<any>(
    `SELECT l.*, p.label as property_label, p.address FROM leases l
     JOIN properties p ON p.id = l.property_id
     WHERE l.tenant_id = $1 AND l.status = 'actif' LIMIT 1`,
    [tenant.id]
  );

  const receipts = lease
    ? await query<any>("SELECT * FROM receipts WHERE lease_id = $1 ORDER BY period DESC LIMIT 12", [
        lease.id,
      ])
    : [];

  return (
    <div className="min-h-screen bg-cream px-6 py-10">
      <div className="max-w-3xl mx-auto">
        <p className="text-sm text-forest-700 font-semibold mb-1">Espace locataire</p>
        <h1 className="text-2xl font-semibold text-ink mb-8">Bonjour {tenant.full_name}</h1>

        {lease ? (
          <div className="bg-white rounded-xl border border-forest-100 p-4 mb-10">
            <p className="font-medium text-ink">{lease.property_label}</p>
            <p className="text-sm text-ink/60 mb-2">{lease.address}</p>
            <p className="text-sm text-ink/70">
              Loyer : {lease.rent_amount.toLocaleString("fr-FR")} € + {lease.charges_amount.toLocaleString("fr-FR")} € de charges
            </p>
          </div>
        ) : (
          <p className="text-ink/50 text-sm mb-10">Aucun bail actif.</p>
        )}

        <h2 className="text-sm font-semibold text-ink/70 uppercase tracking-wide mb-3">Vos quittances</h2>
        <div className="bg-white rounded-xl border border-forest-100 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-forest-50 text-ink/70">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Période</th>
                <th className="text-left px-4 py-2 font-medium">Montant</th>
                <th className="text-left px-4 py-2 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody>
              {receipts.map((r) => (
                <tr key={r.id} className="border-t border-forest-50">
                  <td className="px-4 py-3">{r.period}</td>
                  <td className="px-4 py-3">{Number(r.total_amount).toLocaleString("fr-FR")} €</td>
                  <td className="px-4 py-3">{r.status === "payee" ? "Payée" : "En attente"}</td>
                </tr>
              ))}
              {receipts.length === 0 && (
                <tr><td colSpan={3} className="px-4 py-6 text-center text-ink/50">Aucune quittance pour l'instant.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
