import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { generateMonthlyReceipts, markReceiptPaid } from "@/lib/actions";
import { redirect } from "next/navigation";
import { defaultPathFor } from "@/lib/rbac";

function currentPeriod() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default async function QuittancesPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect(defaultPathFor(session));
  const agencyId = session.agencyId;

  const receipts = await query<any>(
    `SELECT r.*, p.label as property_label, t.full_name as tenant_name
     FROM receipts r
     JOIN leases l ON l.id = r.lease_id
     JOIN properties p ON p.id = l.property_id
     JOIN tenants t ON t.id = l.tenant_id
     WHERE r.agency_id = $1 ORDER BY r.period DESC, r.id DESC`,
    [agencyId]
  );

  const statusLabel: Record<string, string> = {
    emise: "Émise",
    payee: "Payée",
    en_retard: "En retard",
  };
  const statusColor: Record<string, string> = {
    emise: "bg-amber-400/20 text-amber-700",
    payee: "bg-forest-50 text-forest-700",
    en_retard: "bg-amber-100 text-amber-600",
  };

  const totalCount = receipts.length;
  const paidCount = receipts.filter((r: any) => r.status === "payee").length;
  const lateCount = receipts.filter((r: any) => r.status === "en_retard").length;
  const issuedCount = receipts.filter((r: any) => r.status === "emise").length;
  const recoveryRate = totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0;
  const totalCollected = receipts
    .filter((r: any) => r.status === "payee")
    .reduce((sum: number, r: any) => sum + Number(r.total_amount), 0);
  const totalPending = receipts
    .filter((r: any) => r.status !== "payee")
    .reduce((sum: number, r: any) => sum + Number(r.total_amount), 0);

  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (recoveryRate / 100) * circumference;

  const filters = [
    { label: "Tout", count: totalCount },
    { label: "Payées", count: paidCount },
    { label: "Émises", count: issuedCount },
    { label: "En retard", count: lateCount },
  ];

  return (
    <div>
      {/* Hero façon "Encaissement automatique" */}
      <div className="glass-card rounded-3xl p-8 mb-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
        <div className="flex items-center gap-6">
          <div className="relative shrink-0">
            <svg width="92" height="92" viewBox="0 0 92 92">
              <circle cx="46" cy="46" r={radius} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="9" />
              <circle
                cx="46"
                cy="46"
                r={radius}
                fill="none"
                stroke="#e9b44c"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                transform="rotate(-90 46 46)"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-lg font-bold text-white">{recoveryRate}%</span>
            </div>
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white leading-tight">Encaissement automatique</h1>
            <p className="text-white/70 text-sm mt-1">Génération et suivi des quittances de loyer.</p>
          </div>
        </div>
        <div className="flex gap-8">
          <div>
            <p className="text-xs text-white/60 mb-1">Encaissé ce mois</p>
            <p className="text-xl font-semibold text-white">{totalCollected.toLocaleString("fr-FR")} €</p>
          </div>
          <div>
            <p className="text-xs text-white/60 mb-1">En attente</p>
            <p className="text-xl font-semibold text-white">{totalPending.toLocaleString("fr-FR")} €</p>
          </div>
          <div>
            <p className="text-xs text-white/60 mb-1">Quittances</p>
            <p className="text-xl font-semibold text-white">{totalCount}</p>
          </div>
        </div>
      </div>

      {/* Pilules de filtre */}
      <div className="flex flex-wrap gap-2 mb-6">
        {filters.map((f, i) => (
          <span
            key={f.label}
            className={`px-4 py-1.5 rounded-full text-xs font-medium ${
              i === 0 ? "bg-forest-700 text-white" : "glass-card-light text-ink/70"
            }`}
          >
            {f.label} · {f.count}
          </span>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-8">
        <div className="lg:col-span-2 glass-card-light rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-ink mb-3">Générer les quittances du mois</h2>
          <form action={generateMonthlyReceipts} className="flex gap-3">
            <input
              name="period"
              type="month"
              defaultValue={currentPeriod()}
              required
              className="rounded-lg border border-forest-100 px-3 py-2 text-sm"
            />
            <button type="submit" className="bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">
              Générer pour tous les baux actifs
            </button>
          </form>
          <p className="text-xs text-ink/50 mt-2">Une quittance est créée pour chaque bail actif, sans doublon sur la même période.</p>
        </div>
        <div className="glass-card-light rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-amber-600 mb-1">TAUX DE RECOUVREMENT</p>
            <p className="text-3xl font-bold text-forest-700">{recoveryRate}%</p>
          </div>
          <p className="text-xs text-ink/50 mt-3">{paidCount} payées sur {totalCount} quittance(s) émise(s).</p>
        </div>
      </div>

      <div className="glass-card-light rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-forest-50 text-ink/70">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Période</th>
              <th className="text-left px-4 py-2 font-medium">Bien</th>
              <th className="text-left px-4 py-2 font-medium">Locataire</th>
              <th className="text-left px-4 py-2 font-medium">Montant</th>
              <th className="text-left px-4 py-2 font-medium">Statut</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {receipts.map((r) => (
              <tr key={r.id} className="border-t border-forest-50">
                <td className="px-4 py-3">{r.period}</td>
                <td className="px-4 py-3">{r.property_label}</td>
                <td className="px-4 py-3">{r.tenant_name}</td>
                <td className="px-4 py-3 text-ink/70">{Number(r.total_amount).toLocaleString("fr-FR")} €</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColor[r.status]}`}>
                    {statusLabel[r.status]}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {r.status !== "payee" && (
                    <form action={markReceiptPaid}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className="text-forest-700 text-xs font-medium hover:underline">Marquer payée</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {receipts.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-ink/50">Aucune quittance générée pour l'instant.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
