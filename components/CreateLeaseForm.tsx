"use client";

import { useState } from "react";
import { createLease } from "@/lib/actions";

type Option = { id: number; label?: string; full_name?: string };

export default function CreateLeaseForm({
  properties,
  tenants,
  agents,
}: {
  properties: Option[];
  tenants: Option[];
  agents: Option[];
}) {
  const [category, setCategory] = useState<"habitation" | "commercial">("habitation");

  return (
    <form action={createLease} className="grid grid-cols-2 gap-3">
      <div className="col-span-2 flex gap-2 mb-1">
        <button
          type="button"
          onClick={() => setCategory("habitation")}
          className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${
            category === "habitation" ? "bg-forest-700 text-white" : "bg-forest-50 text-ink/70"
          }`}
        >
          Bail d'habitation
        </button>
        <button
          type="button"
          onClick={() => setCategory("commercial")}
          className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${
            category === "commercial" ? "bg-forest-700 text-white" : "bg-forest-50 text-ink/70"
          }`}
        >
          Bail commercial (3/6/9)
        </button>
      </div>
      <input type="hidden" name="bail_category" value={category} />

      <select name="property_id" required className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
        <option value="">Bien</option>
        {properties.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
      </select>
      <select name="tenant_id" required className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
        <option value="">{category === "commercial" ? "Locataire (preneur)" : "Locataire"}</option>
        {tenants.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
      </select>
      <input
        name="rent_amount"
        type="number"
        step="0.01"
        placeholder={category === "commercial" ? "Loyer (€)" : "Loyer (€)"}
        required
        className="rounded-lg border border-forest-100 px-3 py-2 text-sm"
      />
      <input name="charges_amount" type="number" step="0.01" placeholder="Charges (€)" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
      <input name="deposit_amount" type="number" step="0.01" placeholder="Dépôt de garantie (€)" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
      <input name="start_date" type="date" required className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
      <input name="end_date" type="date" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />

      {category === "habitation" ? (
        <input name="irl_index" type="number" step="0.01" placeholder="Indice IRL (ancien champ, optionnel)" className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
      ) : null}

      <input name="location_fee" type="number" step="0.01" placeholder="Honoraires location (€)" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
      <input name="gestion_fee_pct" type="number" step="0.1" defaultValue={8} placeholder="% gestion" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />

      <select name="agent_id" className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm">
        <option value="">Sans commercial (géré par vous)</option>
        {agents.map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
      </select>

      {category === "commercial" && (
        <div className="col-span-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3 grid grid-cols-2 gap-3">
          <p className="col-span-2 text-xs font-semibold text-amber-700">Clauses spécifiques au bail commercial</p>
          <input name="destination" placeholder="Destination des locaux (ex. commerce de détail)" className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <select name="duree_ferme_annees" className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
            <option value="">Durée ferme</option>
            <option value="3">3 ans</option>
            <option value="6">6 ans</option>
            <option value="9">9 ans</option>
          </select>
          <select name="indice_type" className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
            <option value="ILC">Indice ILC (commerces)</option>
            <option value="ILAT">Indice ILAT (activités tertiaires)</option>
          </select>
          <input name="indice_reference_valeur" type="number" step="0.01" placeholder="Valeur de l'indice à la signature" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <input name="indice_reference_trimestre" placeholder="Trimestre (ex. 2026-T3)" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <textarea name="charges_refacturables" placeholder="Charges refacturables au preneur (taxe foncière, grosses réparations…)" rows={2} className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <label className="col-span-2 flex items-center gap-2 text-sm text-ink/80">
            <input name="rent_ht" type="checkbox" className="rounded" /> Loyer exprimé hors taxes (HT)
          </label>
          <label className="col-span-2 flex items-center gap-2 text-sm text-ink/80">
            <input name="clause_resolutoire" type="checkbox" className="rounded" /> Clause résolutoire prévue au bail
          </label>
        </div>
      )}

      {category === "habitation" && (
        <div className="col-span-2 rounded-xl border border-forest-100 bg-forest-50/50 p-3 grid grid-cols-2 gap-3">
          <p className="col-span-2 text-xs font-semibold text-forest-700">Indexation (optionnel, active la révision annuelle automatique)</p>
          <input name="indice_reference_valeur" type="number" step="0.01" placeholder="Valeur de l'indice IRL à la signature" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
          <input name="indice_reference_trimestre" placeholder="Trimestre (ex. 2026-T3)" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
        </div>
      )}

      <button type="submit" className="col-span-2 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">
        Créer le bail
      </button>
    </form>
  );
}
