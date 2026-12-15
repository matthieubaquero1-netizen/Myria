import { query, queryOne } from "@/lib/db";
import { notFound } from "next/navigation";
import Link from "next/link";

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
    <div className="min-h-screen app-gradient-bg px-6 py-8">
      <div className="max-w-3xl mx-auto">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-white/80 hover:text-white text-sm font-medium mb-6 transition"
        >
          <span aria-hidden="true">←</span> Retour au CRM
        </Link>

        <div className="glass-card rounded-3xl p-8 mb-6">
          <p className="text-white/70 text-sm mb-1">Espace locataire</p>
          <h1 className="text-3xl font-bold text-white">Bonjour {tenant.full_name}</h1>
        </div>

        {lease ? (
          <div className="glass-card-light rounded-2xl p-5 mb-6">
            <p className="font-medium text-ink">{lease.property_label}</p>
            <p className="text-sm text-ink/60 mb-2">{lease.address}</p>
            <p className="text-sm text-ink/70">
              Loyer : {Number(lease.rent_amount).toLocaleString("fr-FR")} € + {Number(lease.charges_amount).toLocaleString("fr-FR")} € de charges
            </p>
          </div>
        ) : (
          <p className="text-white/60 text-sm mb-6">Aucun bail actif.</p>
        )}

        <h2 className="text-sm font-semibold text-white/85 mb-3">Vos quittances</h2>
        <div className="glass-card-light rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="text-ink/70">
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
