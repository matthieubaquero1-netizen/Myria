"use client";

import { useState } from "react";

const ETAT_COEF: Record<string, number> = {
  neuf: 1.1,
  bon: 1.0,
  travaux: 0.85,
};

export default function EstimationPage() {
  const [surface, setSurface] = useState(50);
  const [prixM2, setPrixM2] = useState(3000);
  const [etat, setEtat] = useState("bon");

  const estimation = Math.round(surface * prixM2 * ETAT_COEF[etat]);
  const fourchetteBasse = Math.round(estimation * 0.93);
  const fourchetteHaute = Math.round(estimation * 1.07);

  return (
    <div>
      <h1 className="text-2xl font-semibold text-white mb-1">Assistant d'estimation</h1>
      <p className="text-white/75 mb-6">Estimation indicative basée sur la surface, le prix au m² du secteur et l'état du bien.</p>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="glass-card-light rounded-2xl p-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-ink/60 block mb-1">Surface (m²)</label>
            <input
              type="number"
              value={surface}
              onChange={(e) => setSurface(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-forest-100 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-ink/60 block mb-1">Prix moyen au m² du secteur (€)</label>
            <input
              type="number"
              value={prixM2}
              onChange={(e) => setPrixM2(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-forest-100 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-ink/60 block mb-1">État du bien</label>
            <select
              value={etat}
              onChange={(e) => setEtat(e.target.value)}
              className="w-full rounded-lg border border-forest-100 px-3 py-2 text-sm"
            >
              <option value="neuf">Neuf / rénové</option>
              <option value="bon">Bon état</option>
              <option value="travaux">Travaux à prévoir</option>
            </select>
          </div>
          <p className="text-xs text-ink/40">
            Estimation indicative — ne remplace pas une estimation terrain réalisée par un professionnel.
          </p>
        </div>

        <div className="glass-card rounded-2xl p-6 flex flex-col justify-center items-center text-center">
          <p className="text-white/70 text-sm mb-2">Valeur estimée</p>
          <p className="text-4xl font-bold text-white mb-3">{estimation.toLocaleString("fr-FR")} €</p>
          <p className="text-white/60 text-sm">
            Fourchette : {fourchetteBasse.toLocaleString("fr-FR")} € — {fourchetteHaute.toLocaleString("fr-FR")} €
          </p>
        </div>
      </div>
    </div>
  );
}
