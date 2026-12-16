import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { createOffer, updateOfferStatus } from "@/lib/actions";
import Modal from "@/components/Modal";

const STATUS_LABEL: Record<string, string> = {
  en_attente: "En attente",
  acceptee: "Acceptée",
  refusee: "Refusée",
};
const STATUS_COLOR: Record<string, string> = {
  en_attente: "bg-amber-100 text-amber-600",
  acceptee: "bg-forest-50 text-forest-700",
  refusee: "bg-ink/5 text-ink/50",
};

export default async function OffresPage() {
  const session = await getSession();
  const agencyId = session!.agencyId;

  const offers = await query<any>(
    `SELECT o.*, m.label as mandate_label, b.full_name as buyer_name
     FROM offers o
     JOIN sale_mandates m ON m.id = o.mandate_id
     JOIN buyers b ON b.id = o.buyer_id
     WHERE o.agency_id = $1 ORDER BY o.created_at DESC`,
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
      <div className="flex items-start justify-between gap-4 mb-1">
        <h1 className="text-2xl font-semibold text-ink">Offres</h1>
        <Modal buttonLabel="Enregistrer une offre" title="Enregistrer une offre" id="ajouter">
          <form action={createOffer} className="grid grid-cols-2 gap-3">
            <select name="mandate_id" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="">— Bien —</option>
              {mandates.map((m: any) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
            <select name="buyer_id" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="">— Acheteur —</option>
              {buyers.map((b: any) => (
                <option key={b.id} value={b.id}>{b.full_name}</option>
              ))}
            </select>
            <input name="amount" type="number" placeholder="Montant (€)" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <button type="submit" className="col-span-2 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">
              Enregistrer
            </button>
          </form>
        </Modal>
      </div>
      <p className="text-ink/75 mb-6">{offers.length} offre(s) reçue(s).</p>

      <div className="glass-card-light rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-forest-50 text-ink/70">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Bien</th>
              <th className="text-left px-4 py-2 font-medium">Acheteur</th>
              <th className="text-left px-4 py-2 font-medium">Montant</th>
              <th className="text-left px-4 py-2 font-medium">Statut</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {offers.map((o: any) => (
              <tr key={o.id} className="border-t border-forest-50">
                <td className="px-4 py-3">{o.mandate_label}</td>
                <td className="px-4 py-3 text-ink/70">{o.buyer_name}</td>
                <td className="px-4 py-3 text-ink/70">{Number(o.amount).toLocaleString("fr-FR")} €</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLOR[o.status]}`}>
                    {STATUS_LABEL[o.status]}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {o.status === "en_attente" && (
                    <div className="flex gap-2 justify-end">
                      <form action={updateOfferStatus}>
                        <input type="hidden" name="id" value={o.id} />
                        <input type="hidden" name="status" value="acceptee" />
                        <button className="text-forest-700 text-xs font-medium hover:underline">Accepter</button>
                      </form>
                      <form action={updateOfferStatus}>
                        <input type="hidden" name="id" value={o.id} />
                        <input type="hidden" name="status" value="refusee" />
                        <button className="text-ink/50 text-xs font-medium hover:underline">Refuser</button>
                      </form>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {offers.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-ink/50">Aucune offre pour l'instant.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
