import { getSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { updateMandateStage } from "@/lib/actions";
import { redirect } from "next/navigation";
import AssistantBox from "@/components/AssistantBox";
import { TRANSACTION_ROUTES, TRANSACTION_SUGGESTIONS } from "@/lib/assistant-routes";

const STAGES = [
  { key: "prospection", label: "Prospection" },
  { key: "mandat", label: "Mandat signé" },
  { key: "visites", label: "En visites" },
  { key: "offre", label: "Offre en cours" },
  { key: "vendu", label: "Vendu" },
];

export default async function TransactionDashboard() {
  const session = await getSession();
  if (!session) redirect("/login");
  const agencyId = session.agencyId;
  const isCommercial = session.role === "commercial_transaction";

  const mandates = isCommercial
    ? await query<any>(
        "SELECT * FROM sale_mandates WHERE agency_id = $1 AND agent_id = $2 ORDER BY created_at DESC",
        [agencyId, session.userId]
      )
    : await query<any>(
        `SELECT m.*, u.full_name as agent_name FROM sale_mandates m
         LEFT JOIN users u ON u.id = m.agent_id
         WHERE m.agency_id = $1 ORDER BY m.created_at DESC`,
        [agencyId]
      );
  const buyersCount = Number(
    (await queryOne<any>("SELECT COUNT(*) as c FROM buyers WHERE agency_id = $1", [agencyId]))?.c ?? 0
  );
  const activeOffersCount = Number(
    (
      await queryOne<any>(
        "SELECT COUNT(*) as c FROM offers WHERE agency_id = $1 AND status = 'en_attente'",
        [agencyId]
      )
    )?.c ?? 0
  );
  const volumeEnCours = mandates
    .filter((m: any) => m.stage !== "vendu")
    .reduce((sum: number, m: any) => sum + Number(m.price), 0);
  const monCA = mandates
    .filter((m: any) => m.stage === "vendu")
    .reduce((sum: number, m: any) => sum + Number(m.price) * (Number(m.commission_pct) / 100), 0);

  return (
    <div>
      <div className="glass-card rounded-3xl p-8 mb-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
        <div>
          <p className="text-white/70 text-sm mb-2">Pôle Transaction{isCommercial ? " — votre activité" : ""}</p>
          <h1 className="text-3xl md:text-4xl font-bold text-white leading-tight">
            {mandates.length} mandat(s) {isCommercial ? "à votre nom" : "en portefeuille"}
          </h1>
        </div>
        <div className="flex gap-8">
          {isCommercial ? (
            <div>
              <p className="text-xs text-white/60 mb-1">Votre chiffre d'affaires (ventes conclues)</p>
              <p className="text-xl font-semibold text-amber-400">{monCA.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €</p>
            </div>
          ) : (
            <>
              <div>
                <p className="text-xs text-white/60 mb-1">Chiffre d'affaires agence (ventes conclues)</p>
                <p className="text-xl font-semibold text-amber-400">{monCA.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €</p>
              </div>
              <div>
                <p className="text-xs text-white/60 mb-1">Volume en cours</p>
                <p className="text-xl font-semibold text-white">{volumeEnCours.toLocaleString("fr-FR")} €</p>
              </div>
            </>
          )}
          <div>
            <p className="text-xs text-white/60 mb-1">Acheteurs</p>
            <p className="text-xl font-semibold text-white">{buyersCount}</p>
          </div>
          <div>
            <p className="text-xs text-white/60 mb-1">Offres en attente</p>
            <p className="text-xl font-semibold text-white">{activeOffersCount}</p>
          </div>
        </div>
      </div>

      <h2 className="text-sm font-semibold text-white/85 mb-3">Pipeline</h2>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {STAGES.map((stage) => {
          const items = mandates.filter((m: any) => m.stage === stage.key);
          return (
            <div key={stage.key} className="glass-card-light rounded-2xl p-3 min-h-[200px]">
              <p className="text-xs font-semibold text-ink/60 mb-3 px-1">
                {stage.label} · {items.length}
              </p>
              <div className="space-y-2">
                {items.map((m: any) => (
                  <div key={m.id} className="bg-white rounded-xl p-3 border border-forest-100">
                    <p className="text-sm font-medium text-ink">{m.label}</p>
                    <p className="text-xs text-ink/50 mb-2">
                      {Number(m.price).toLocaleString("fr-FR")} €
                      {!isCommercial && m.agent_name ? ` · ${m.agent_name}` : ""}
                    </p>
                    <form action={updateMandateStage} className="flex gap-1">
                      <input type="hidden" name="id" value={m.id} />
                      <select
                        name="stage"
                        defaultValue={m.stage}
                        className="flex-1 text-xs rounded-lg border border-forest-100 px-2 py-1"
                      >
                        {STAGES.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <button className="text-xs bg-forest-700 text-white rounded-lg px-2" title="Déplacer">
                        →
                      </button>
                    </form>
                  </div>
                ))}
                {items.length === 0 && <p className="text-xs text-ink/30 px-1">—</p>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6">
        <AssistantBox routes={TRANSACTION_ROUTES} suggestions={TRANSACTION_SUGGESTIONS} />
      </div>
    </div>
  );
}
