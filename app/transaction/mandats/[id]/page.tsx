import { getSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { updateMandate } from "@/lib/actions";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";

export default async function EditMandatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect("/login");
  const isCommercial = session.role === "commercial_transaction";

  const mandate = isCommercial
    ? await queryOne<any>(
        "SELECT * FROM sale_mandates WHERE id = $1 AND agency_id = $2 AND agent_id = $3",
        [Number(id), session.agencyId, session.userId]
      )
    : await queryOne<any>("SELECT * FROM sale_mandates WHERE id = $1 AND agency_id = $2", [
        Number(id),
        session.agencyId,
      ]);
  if (!mandate) notFound();

  const owners = await query<any>("SELECT id, full_name FROM owners WHERE agency_id = $1 ORDER BY full_name", [
    session.agencyId,
  ]);
  const agents = isCommercial
    ? []
    : await query<any>(
        "SELECT id, full_name FROM users WHERE agency_id = $1 AND role = 'commercial_transaction' AND status = 'actif' ORDER BY full_name",
        [session.agencyId]
      );

  return (
    <div className="max-w-2xl">
      <Link
        href="/transaction/mandats"
        className="inline-flex items-center gap-2 text-white/80 hover:text-white text-sm font-medium mb-6 transition"
      >
        <span aria-hidden="true">←</span> Retour aux mandats
      </Link>

      <h1 className="text-2xl font-semibold text-white mb-1">Modifier le mandat</h1>
      <p className="text-white/75 mb-6">{mandate.label}</p>

      <form action={updateMandate} className="glass-card-light rounded-2xl p-6 grid grid-cols-2 gap-3">
        <input type="hidden" name="id" value={mandate.id} />
        <input
          name="label"
          defaultValue={mandate.label}
          placeholder="Libellé"
          required
          className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm"
        />
        <select name="type" defaultValue={mandate.type} className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
          <option value="appartement">Appartement</option>
          <option value="maison">Maison</option>
          <option value="terrain">Terrain</option>
          <option value="local">Local commercial</option>
        </select>
        <select
          name="mandate_type"
          defaultValue={mandate.mandate_type}
          className="rounded-lg border border-forest-100 px-3 py-2 text-sm"
        >
          <option value="simple">Mandat simple</option>
          <option value="exclusif">Mandat exclusif</option>
        </select>
        <input
          name="address"
          defaultValue={mandate.address}
          placeholder="Adresse"
          required
          className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm"
        />
        <input
          name="city"
          defaultValue={mandate.city || ""}
          placeholder="Ville"
          className="rounded-lg border border-forest-100 px-3 py-2 text-sm"
        />
        <input
          name="price"
          type="number"
          defaultValue={Number(mandate.price)}
          placeholder="Prix (€)"
          required
          className="rounded-lg border border-forest-100 px-3 py-2 text-sm"
        />
        <input
          name="commission_pct"
          type="number"
          step="0.1"
          min="0"
          max="100"
          defaultValue={Number(mandate.commission_pct)}
          placeholder="Commission (%)"
          className="rounded-lg border border-forest-100 px-3 py-2 text-sm"
        />
        <select
          name="owner_id"
          defaultValue={mandate.owner_id || ""}
          className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm"
        >
          <option value="">— Propriétaire —</option>
          {owners.map((o: any) => (
            <option key={o.id} value={o.id}>
              {o.full_name}
            </option>
          ))}
        </select>
        {!isCommercial && (
          <select
            name="agent_id"
            defaultValue={mandate.agent_id || ""}
            className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm"
          >
            <option value="">Sans commercial (géré par vous)</option>
            {agents.map((a: any) => (
              <option key={a.id} value={a.id}>
                {a.full_name}
              </option>
            ))}
          </select>
        )}
        <button
          type="submit"
          className="col-span-2 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition"
        >
          Enregistrer les modifications
        </button>
      </form>
    </div>
  );
}
