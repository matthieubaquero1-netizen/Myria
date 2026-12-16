import { getSession } from "@/lib/auth";
import { getEtatLocatif } from "@/lib/actions";
import { getCoverPhotosForProperties } from "@/lib/photo-actions";
import { redirect, notFound } from "next/navigation";
import { defaultPathFor } from "@/lib/rbac";
import Link from "next/link";

const statusLabel: Record<string, string> = {
  emise: "Émise",
  payee: "Payée",
  en_retard: "En retard",
};

export default async function EtatLocatifPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect(defaultPathFor(session));

  const { id } = await params;
  const data = await getEtatLocatif(Number(id));
  if (!data) notFound();

  const { owner, properties, lines, totals } = data;
  const coverPhotos = await getCoverPhotosForProperties(properties.map((p: any) => p.id));

  return (
    <div>
      <Link href="/dashboard/proprietaires" className="inline-flex items-center gap-1.5 text-sm text-ink/60 hover:text-ink mb-4 transition">
        <span aria-hidden>←</span> Propriétaires
      </Link>

      <div className="flex items-start justify-between gap-4 mb-1">
        <h1 className="text-2xl font-semibold text-ink">État locatif — {owner.full_name}</h1>
      </div>
      <p className="text-ink/75 mb-6">
        {properties.length} bien(s) · {owner.email || "—"} {owner.phone ? `· ${owner.phone}` : ""}
      </p>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="glass-card-light rounded-2xl p-4">
          <p className="text-xs text-ink/60 mb-1">Loyers encaissés (cumul)</p>
          <p className="text-xl font-semibold text-ink">{totals.encaisse.toLocaleString("fr-FR")} €</p>
        </div>
        <div className="glass-card-light rounded-2xl p-4">
          <p className="text-xs text-ink/60 mb-1">Commission de gestion retenue</p>
          <p className="text-xl font-semibold text-ink">{totals.commission.toLocaleString("fr-FR")} €</p>
        </div>
        <div className="glass-card-light rounded-2xl p-4">
          <p className="text-xs text-ink/60 mb-1">Net reversé au propriétaire</p>
          <p className="text-xl font-semibold text-forest-700">{totals.netReverse.toLocaleString("fr-FR")} €</p>
        </div>
        <div className="glass-card-light rounded-2xl p-4">
          <p className="text-xs text-ink/60 mb-1">Impayés en cours</p>
          <p className={`text-xl font-semibold ${totals.impaye > 0 ? "text-amber-600" : "text-ink"}`}>
            {totals.impaye.toLocaleString("fr-FR")} €
          </p>
        </div>
      </div>

      <p className="text-sm text-ink/60 mb-6">
        Net reversé cumulé sur l'année en cours : <span className="font-medium text-ink">{totals.cumulAnneeNet.toLocaleString("fr-FR")} €</span>
      </p>

      <h2 className="text-sm font-semibold text-ink/85 mb-3">Biens du propriétaire</h2>
      <div className="grid sm:grid-cols-2 gap-3 mb-8">
        {properties.map((p: any) => (
          <Link key={p.id} href={`/dashboard/biens/${p.id}`} className="glass-card-light rounded-2xl p-4 flex items-center gap-3 hover:ring-2 hover:ring-forest-300/60 transition">
            <div className="h-12 w-12 shrink-0 rounded-lg overflow-hidden bg-forest-50 flex items-center justify-center">
              {coverPhotos[p.id] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverPhotos[p.id]} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-forest-300" aria-hidden>🏠</span>
              )}
            </div>
            <div className="min-w-0">
              <p className="font-medium text-ink truncate">{p.label}</p>
              <p className="text-sm text-ink/60 truncate">{p.address}{p.city ? `, ${p.city}` : ""}</p>
            </div>
          </Link>
        ))}
        {properties.length === 0 && <p className="text-ink/50 text-sm">Aucun bien enregistré pour ce propriétaire.</p>}
      </div>

      <h2 className="text-sm font-semibold text-ink/85 mb-3">Détail par quittance</h2>
      <div className="glass-card-light rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-forest-50 text-ink/70">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Période</th>
              <th className="text-left px-4 py-2 font-medium">Bien</th>
              <th className="text-left px-4 py-2 font-medium">Loyer + charges</th>
              <th className="text-left px-4 py-2 font-medium">Commission</th>
              <th className="text-left px-4 py-2 font-medium">Net reversé</th>
              <th className="text-left px-4 py-2 font-medium">Statut</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((r: any) => (
              <tr key={r.id} className="border-t border-forest-50">
                <td className="px-4 py-3">{r.period}</td>
                <td className="px-4 py-3">{r.property_label}</td>
                <td className="px-4 py-3 text-ink/70">{Number(r.total_amount).toLocaleString("fr-FR")} €</td>
                <td className="px-4 py-3 text-ink/70">{r.commission.toLocaleString("fr-FR")} €</td>
                <td className="px-4 py-3 font-medium text-forest-700">{r.net_reverse.toLocaleString("fr-FR")} €</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${r.status === "payee" ? "bg-forest-50 text-forest-700" : "bg-amber-100 text-amber-600"}`}>
                    {statusLabel[r.status] || r.status}
                  </span>
                </td>
              </tr>
            ))}
            {lines.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-ink/50">Aucune quittance pour l'instant.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
