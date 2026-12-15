"use client";

import { loadDemoData, resetDemoData } from "@/lib/actions";

export default function DemoModeSection({
  loadedAt,
  counts,
}: {
  loadedAt: string | null;
  counts: { properties: string; owners: string; tenants: string; buyers: string; mandates: string };
}) {
  function onReset(e: React.FormEvent) {
    if (
      !window.confirm(
        "Réinitialiser le mode démonstration ? Toutes les données de démo (biens, clients, mandats, baux) seront supprimées. Vos données réelles ne seront jamais touchées."
      )
    ) {
      e.preventDefault();
    }
  }

  return (
    <div className="glass-card-light rounded-2xl p-5 mt-6">
      <div className="flex items-center justify-between gap-4 mb-3">
        <h2 className="text-sm font-semibold text-ink">Mode démonstration</h2>
        <span
          className={`text-xs font-medium px-2.5 py-1 rounded-full ${
            loadedAt ? "bg-forest-50 text-forest-700" : "bg-ink/5 text-ink/50"
          }`}
        >
          {loadedAt ? "Activé" : "Désactivé"}
        </span>
      </div>
      <p className="text-xs text-ink/60 mb-4">
        Charge un jeu de données fictif (biens, propriétaires, locataires, mandats, baux, tâches) pour tester le CRM
        en conditions réelles, sans toucher à vos données. Toujours identifiables et supprimables d'un clic.
      </p>
      {loadedAt && (
        <p className="text-xs text-ink/50 mb-4">
          Chargé le {new Date(loadedAt).toLocaleString("fr-FR")} · {counts.properties} biens · {counts.owners} propriétaires ·{" "}
          {counts.tenants} locataires · {counts.buyers} acheteurs · {counts.mandates} mandats
        </p>
      )}
      <div className="flex gap-3">
        <form action={loadDemoData}>
          <button
            type="submit"
            className="bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition"
          >
            {loadedAt ? "Recharger les données de démonstration" : "Charger les données de démonstration"}
          </button>
        </form>
        {loadedAt && (
          <form action={resetDemoData} onSubmit={onReset}>
            <button type="submit" className="text-amber-600 text-sm font-medium hover:underline">
              Réinitialiser
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
