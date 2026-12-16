import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { createMandate, updateMandateCommission } from "@/lib/actions";
import Link from "next/link";
import Modal from "@/components/Modal";

const STAGE_LABEL: Record<string, string> = {
  prospection: "Prospection",
  mandat: "Mandat signé",
  visites: "En visites",
  offre: "Offre en cours",
  vendu: "Vendu",
};

export default async function MandatsPage() {
  const session = await getSession();
  const agencyId = session!.agencyId;
  const isCommercial = session!.role === "commercial_transaction";

  const mandates = isCommercial
    ? await query<any>(
        `SELECT m.*, o.full_name as owner_name
         FROM sale_mandates m
         LEFT JOIN owners o ON o.id = m.owner_id
         WHERE m.agency_id = $1 AND m.agent_id = $2 ORDER BY m.created_at DESC`,
        [agencyId, session!.userId]
      )
    : await query<any>(
        `SELECT m.*, o.full_name as owner_name, u.full_name as agent_name
         FROM sale_mandates m
         LEFT JOIN owners o ON o.id = m.owner_id
         LEFT JOIN users u ON u.id = m.agent_id
         WHERE m.agency_id = $1 ORDER BY m.created_at DESC`,
        [agencyId]
      );
  const owners = await query<any>("SELECT id, full_name FROM owners WHERE agency_id = $1 ORDER BY full_name", [
    agencyId,
  ]);
  const agents = isCommercial
    ? []
    : await query<any>(
        "SELECT id, full_name FROM users WHERE agency_id = $1 AND role = 'commercial_transaction' AND status = 'actif' ORDER BY full_name",
        [agencyId]
      );

  const caRealise = mandates
    .filter((m: any) => m.stage === "vendu")
    .reduce((sum: number, m: any) => sum + Number(m.price) * (Number(m.commission_pct) / 100), 0);
  const caPotentiel = mandates
    .filter((m: any) => m.stage !== "vendu")
    .reduce((sum: number, m: any) => sum + Number(m.price) * (Number(m.commission_pct) / 100), 0);

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-1">
        <h1 className="text-2xl font-semibold text-ink">Biens à vendre</h1>
        <Modal buttonLabel="Ajouter un mandat" title="Ajouter un mandat" id="ajouter">
          <form action={createMandate} className="grid grid-cols-2 gap-3">
            <input name="label" placeholder="Libellé (ex. T3 vue mer)" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <select name="type" className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="appartement">Appartement</option>
              <option value="maison">Maison</option>
              <option value="terrain">Terrain</option>
              <option value="local">Local commercial</option>
            </select>
            <select name="mandate_type" className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="simple">Mandat simple</option>
              <option value="exclusif">Mandat exclusif</option>
            </select>
            <input name="address" placeholder="Adresse" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="city" placeholder="Ville" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="price" type="number" placeholder="Prix (€)" required className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="commission_pct" type="number" step="0.1" defaultValue={4} placeholder="Commission (%)" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <select name="owner_id" className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="">— Propriétaire —</option>
              {owners.map((o: any) => (
                <option key={o.id} value={o.id}>{o.full_name}</option>
              ))}
            </select>
            {!isCommercial && (
              <select name="agent_id" className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm">
                <option value="">Sans commercial (géré par vous)</option>
                {agents.map((a: any) => (
                  <option key={a.id} value={a.id}>{a.full_name}</option>
                ))}
              </select>
            )}
            <button type="submit" className="col-span-2 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">
              Ajouter le mandat
            </button>
          </form>
        </Modal>
      </div>
      <p className="text-ink/75 mb-6">{mandates.length} mandat(s) de vente.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <div className="glass-emerald rounded-2xl p-5">
          <p className="text-xs text-white/70 mb-1">Chiffre d'affaires réalisé (ventes conclues)</p>
          <p className="text-2xl font-bold text-white">{caRealise.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €</p>
        </div>
        <div className="glass-card-light rounded-2xl p-5">
          <p className="text-xs text-ink/60 mb-1">Chiffre d'affaires potentiel (mandats en cours)</p>
          <p className="text-2xl font-bold text-ink">{caPotentiel.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €</p>
        </div>
      </div>


      <div className="glass-card-light rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-ink/70">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Bien</th>
              <th className="text-left px-4 py-2 font-medium">Adresse</th>
              <th className="text-left px-4 py-2 font-medium">Propriétaire</th>
              <th className="text-left px-4 py-2 font-medium">Mandat</th>
              {!isCommercial && <th className="text-left px-4 py-2 font-medium">Commercial</th>}
              <th className="text-left px-4 py-2 font-medium">Étape</th>
              <th className="text-left px-4 py-2 font-medium">Prix / Commission</th>
              <th className="text-left px-4 py-2 font-medium">CA</th>
              <th className="text-left px-4 py-2 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {mandates.map((m: any) => (
              <tr key={m.id} className="border-t border-forest-50">
                <td className="px-4 py-3">
                  {m.label} <span className="text-ink/50">· {m.type}</span>
                  {m.is_demo && <span className="ml-2 text-[0.65rem] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-600 align-middle">DEMO</span>}
                </td>
                <td className="px-4 py-3 text-ink/70">{m.address}{m.city ? `, ${m.city}` : ""}</td>
                <td className="px-4 py-3 text-ink/70">{m.owner_name || "—"}</td>
                <td className="px-4 py-3 text-ink/70">{m.mandate_type === "exclusif" ? "Exclusif" : "Simple"}</td>
                {!isCommercial && <td className="px-4 py-3 text-ink/70">{m.agent_name || "—"}</td>}
                <td className="px-4 py-3">
                  <span className="px-2 py-1 rounded-full text-xs font-medium bg-forest-50 text-forest-700">
                    {STAGE_LABEL[m.stage]}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <form action={updateMandateCommission} className="flex items-center gap-1 flex-wrap">
                    <input type="hidden" name="id" value={m.id} />
                    <input
                      name="price"
                      type="number"
                      defaultValue={Number(m.price)}
                      className="w-24 rounded-lg border border-forest-100 px-2 py-1 text-sm"
                      title="Prix de vente"
                    />
                    <span className="text-ink/50 text-xs">€ ×</span>
                    <input
                      name="commission_pct"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      defaultValue={Number(m.commission_pct)}
                      className="w-14 rounded-lg border border-forest-100 px-2 py-1 text-sm"
                      title="Commission"
                    />
                    <span className="text-ink/50 text-xs">%</span>
                    <button type="submit" className="text-xs text-forest-700 font-medium hover:underline" title="Mettre à jour">
                      OK
                    </button>
                  </form>
                </td>
                <td className={`px-4 py-3 font-medium ${m.stage === "vendu" ? "text-forest-700" : "text-ink/50"}`}>
                  {(Number(m.price) * (Number(m.commission_pct) / 100)).toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €
                  {m.stage === "vendu" && <span className="ml-1 text-[0.65rem] text-forest-500">(encaissé)</span>}
                </td>
                <td className="px-4 py-3">
                  <Link href={`/transaction/mandats/${m.id}`} className="text-xs text-ink/60 hover:text-ink font-medium hover:underline">
                    Modifier
                  </Link>
                </td>
              </tr>
            ))}
            {mandates.length === 0 && (
              <tr><td colSpan={isCommercial ? 8 : 9} className="px-4 py-6 text-center text-ink/50">Aucun mandat pour l'instant.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
