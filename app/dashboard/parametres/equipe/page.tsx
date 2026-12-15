import { getSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { inviteCommercial, revokeCommercial, reactivateCommercial } from "@/lib/actions";
import { redirect } from "next/navigation";
import { roleLabel } from "@/lib/rbac";

export default async function EquipePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect("/dashboard");

  const members = await query<any>(
    `SELECT id, email, full_name, role, pole, status, invite_token
     FROM users WHERE agency_id = $1 AND role != 'admin' ORDER BY created_at DESC`,
    [session.agencyId]
  );

  // CA individuel : transaction = commissions sur mandats vendus ; location = 8% des loyers+charges des baux actifs.
  const withCA = await Promise.all(
    members.map(async (m: any) => {
      if (m.pole === "transaction") {
        const r = await queryOne<any>(
          `SELECT COALESCE(SUM(price * commission_pct / 100.0), 0) as ca, COUNT(*) as ventes
           FROM sale_mandates WHERE agent_id = $1 AND stage = 'vendu'`,
          [m.id]
        );
        return { ...m, ca: Number(r?.ca ?? 0), detail: `${r?.ventes ?? 0} vente(s) conclue(s)` };
      }
      if (m.pole === "location") {
        const r = await queryOne<any>(
          `SELECT COALESCE(SUM((rent_amount + charges_amount) * 0.08), 0) as ca, COUNT(*) as baux
           FROM leases WHERE agent_id = $1 AND status = 'actif'`,
          [m.id]
        );
        return { ...m, ca: Number(r?.ca ?? 0), detail: `${r?.baux ?? 0} bail/baux en gestion` };
      }
      return { ...m, ca: 0, detail: "" };
    })
  );

  const totalCALocation = withCA.filter((m) => m.pole === "location").reduce((s, m) => s + m.ca, 0);
  const totalCATransaction = withCA.filter((m) => m.pole === "transaction").reduce((s, m) => s + m.ca, 0);

  return (
    <div>
      <h1 className="text-2xl font-semibold text-white mb-1">Équipe et accès</h1>
      <p className="text-white/75 mb-6">
        Crée un profil commercial par email pour Location ou Transaction. Seul toi, en tant que patron, vois le CA
        global de l'agence et le CA individuel de chaque commercial — chaque commercial ne voit que le sien.
      </p>

      <div className="grid md:grid-cols-2 gap-4 mb-6">
        <div className="glass-card-light rounded-2xl p-5">
          <p className="text-xs text-ink/60">CA mensuel cumulé — commerciaux Location</p>
          <p className="text-2xl font-semibold text-forest-700 mt-1">
            {totalCALocation.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €
          </p>
        </div>
        <div className="glass-card-light rounded-2xl p-5">
          <p className="text-xs text-ink/60">CA cumulé — commerciaux Transaction (ventes conclues)</p>
          <p className="text-2xl font-semibold text-forest-700 mt-1">
            {totalCATransaction.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €
          </p>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-6 mb-6">
        <h2 className="text-sm font-semibold text-white mb-4">Inviter un profil commercial</h2>
        <form action={inviteCommercial} className="grid sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="text-xs text-white/70 block mb-1">Nom complet</label>
            <input name="full_name" required className="w-full rounded-xl px-3 py-2 text-sm bg-white/90" />
          </div>
          <div>
            <label className="text-xs text-white/70 block mb-1">Email</label>
            <input name="email" type="email" required className="w-full rounded-xl px-3 py-2 text-sm bg-white/90" />
          </div>
          <div>
            <label className="text-xs text-white/70 block mb-1">Pôle</label>
            <select name="pole" required className="w-full rounded-xl px-3 py-2 text-sm bg-white/90">
              <option value="location">Location</option>
              <option value="transaction">Transaction</option>
            </select>
          </div>
          <button className="rounded-xl px-4 py-2 text-sm font-medium bg-amber-500 text-forest-900 hover:bg-amber-400 transition">
            Créer le profil
          </button>
        </form>
        <p className="text-xs text-white/50 mt-3">
          L'envoi automatique d'email d'invitation nécessite de relier une boîte mail (voir « Connexion email », bientôt
          disponible). En attendant, un lien d'activation à transmettre toi-même apparaît ci-dessous après création.
        </p>
      </div>

      <div className="glass-card-light rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-ink/5 text-ink/60 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-3">Nom</th>
              <th className="text-left px-4 py-3">Email</th>
              <th className="text-left px-4 py-3">Rôle</th>
              <th className="text-left px-4 py-3">Statut</th>
              <th className="text-left px-4 py-3">CA</th>
              <th className="text-left px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {withCA.map((m: any) => (
              <tr key={m.id} className="border-t border-ink/10">
                <td className="px-4 py-3 text-ink">{m.full_name}</td>
                <td className="px-4 py-3 text-ink/70">{m.email}</td>
                <td className="px-4 py-3 text-ink/70">{roleLabel(m.role)}</td>
                <td className="px-4 py-3">
                  {m.status === "actif" && (
                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-forest-50 text-forest-700">Actif</span>
                  )}
                  {m.status === "invite" && (
                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100 text-amber-600">
                      Invitation en attente
                    </span>
                  )}
                  {m.status === "desactive" && (
                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-red-100 text-red-600">Désactivé</span>
                  )}
                  {m.status === "invite" && m.invite_token && (
                    <p className="text-[10px] text-ink/40 mt-1 break-all">/invite/{m.invite_token}</p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-forest-700">{m.ca.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €</p>
                  <p className="text-[10px] text-ink/40">{m.detail}</p>
                </td>
                <td className="px-4 py-3">
                  {m.status === "desactive" ? (
                    <form action={reactivateCommercial}>
                      <input type="hidden" name="id" value={m.id} />
                      <button className="text-xs text-forest-700 hover:underline">Réactiver</button>
                    </form>
                  ) : (
                    <form action={revokeCommercial}>
                      <input type="hidden" name="id" value={m.id} />
                      <button className="text-xs text-red-600 hover:underline">Désactiver</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {withCA.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ink/50">
                  Aucun profil commercial pour l'instant.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
