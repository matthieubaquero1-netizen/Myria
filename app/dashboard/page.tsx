import { getSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { defaultPathFor } from "@/lib/rbac";
import AssistantBox from "@/components/AssistantBox";
import { GESTION_LOCATION_ROUTES, GESTION_SUGGESTIONS } from "@/lib/assistant-routes";

export default async function DashboardHome() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect(defaultPathFor(session));
  const agencyId = session.agencyId;

  const propertiesCount = Number(
    (await queryOne<any>("SELECT COUNT(*) as c FROM properties WHERE agency_id = $1", [agencyId]))?.c ?? 0
  );
  const rentedCount = Number(
    (
      await queryOne<any>(
        "SELECT COUNT(*) as c FROM properties WHERE agency_id = $1 AND status = 'loue'",
        [agencyId]
      )
    )?.c ?? 0
  );
  const tenantsCount = Number(
    (await queryOne<any>("SELECT COUNT(*) as c FROM tenants WHERE agency_id = $1", [agencyId]))?.c ?? 0
  );
  const ownersCount = Number(
    (await queryOne<any>("SELECT COUNT(*) as c FROM owners WHERE agency_id = $1", [agencyId]))?.c ?? 0
  );
  const monthlyRent = Number(
    (
      await queryOne<any>(
        "SELECT COALESCE(SUM(rent_amount + charges_amount), 0) as t FROM leases WHERE agency_id = $1 AND status = 'actif'",
        [agencyId]
      )
    )?.t ?? 0
  );
  const unpaidReceipts = Number(
    (
      await queryOne<any>(
        "SELECT COUNT(*) as c FROM receipts WHERE agency_id = $1 AND status != 'payee'",
        [agencyId]
      )
    )?.c ?? 0
  );

  const latestPayments = await query<any>(
    `SELECT r.*, p.label as property_label, t.full_name as tenant_name
     FROM receipts r
     JOIN leases l ON l.id = r.lease_id
     JOIN properties p ON p.id = l.property_id
     JOIN tenants t ON t.id = l.tenant_id
     WHERE r.agency_id = $1 AND r.status = 'payee'
     ORDER BY r.paid_at DESC NULLS LAST, r.id DESC
     LIMIT 5`,
    [agencyId]
  );

  const monthlyCA = await query<any>(
    `SELECT period, SUM(total_amount) * 0.08 as ca
     FROM receipts WHERE agency_id = $1 AND status = 'payee'
     GROUP BY period ORDER BY period DESC LIMIT 6`,
    [agencyId]
  );
  const maxMonthlyCA = Math.max(1, ...monthlyCA.map((m: any) => Number(m.ca)));

  // --- Priorités intelligentes (signaux réels, pas de score inventé) ---
  const unpaidDetail = await query<any>(
    `SELECT r.id, r.total_amount, r.period, p.label as property_label, t.full_name as tenant_name
     FROM receipts r
     JOIN leases l ON l.id = r.lease_id
     JOIN properties p ON p.id = l.property_id
     JOIN tenants t ON t.id = l.tenant_id
     WHERE r.agency_id = $1 AND r.status != 'payee'
     ORDER BY r.total_amount DESC LIMIT 5`,
    [agencyId]
  );
  const overdueTasks = await query<any>(
    `SELECT t.id, t.title, t.due_date, p.label as property_label
     FROM tasks t LEFT JOIN properties p ON p.id = t.property_id
     WHERE t.agency_id = $1 AND t.status NOT IN ('termine','annule') AND t.due_date < CURRENT_DATE
     ORDER BY t.due_date ASC LIMIT 5`,
    [agencyId]
  );
  const upcomingLeaseEnds = await query<any>(
    `SELECT l.id, l.end_date, p.label as property_label, te.full_name as tenant_name
     FROM leases l
     JOIN properties p ON p.id = l.property_id
     JOIN tenants te ON te.id = l.tenant_id
     WHERE l.agency_id = $1 AND l.status = 'actif' AND l.end_date IS NOT NULL
       AND l.end_date::date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '60 days'
     ORDER BY l.end_date ASC LIMIT 5`,
    [agencyId]
  );
  const vacantProperties = await query<any>(
    `SELECT id, label, city FROM properties WHERE agency_id = $1 AND status != 'loue' ORDER BY created_at DESC LIMIT 5`,
    [agencyId]
  );

  type Priority = {
    level: "haute" | "normale" | "basse";
    title: string;
    context: string;
    reason: string;
    action: string;
    href: string;
  };
  const priorities: Priority[] = [
    ...unpaidDetail.map((r: any) => ({
      level: "haute" as const,
      title: `Impayé — ${r.tenant_name}`,
      context: `${r.property_label} · période ${r.period}`,
      reason: `${Number(r.total_amount).toLocaleString("fr-FR")} € non encaissés`,
      action: "Relancer / encaisser",
      href: "/dashboard/quittances",
    })),
    ...overdueTasks.map((t: any) => ({
      level: "haute" as const,
      title: `Tâche en retard — ${t.title}`,
      context: t.property_label || "Sans bien lié",
      reason: `Échéance dépassée depuis le ${t.due_date}`,
      action: "Traiter la tâche",
      href: "/dashboard/taches?view=retard",
    })),
    ...upcomingLeaseEnds.map((l: any) => ({
      level: "normale" as const,
      title: `Bail arrivant à échéance — ${l.tenant_name}`,
      context: l.property_label,
      reason: `Fin de bail le ${l.end_date}`,
      action: "Préparer renouvellement ou sortie",
      href: "/dashboard/baux",
    })),
    ...vacantProperties.map((p: any) => ({
      level: "basse" as const,
      title: `Logement vacant — ${p.label}`,
      context: p.city || "",
      reason: "Aucun bail actif sur ce bien",
      action: "Remettre en location",
      href: `/dashboard/biens/${p.id}/relocation`,
    })),
  ].slice(0, 8);

  const occupancy = propertiesCount > 0 ? Math.round((rentedCount / propertiesCount) * 100) : 0;

  // --- Chiffre d'affaires réel par métier (Transaction / Location / Gestion) ---
  const caTransaction = Number(
    (
      await queryOne<any>(
        "SELECT COALESCE(SUM(price * commission_pct / 100), 0) as t FROM sale_mandates WHERE agency_id = $1 AND stage = 'vendu'",
        [agencyId]
      )
    )?.t ?? 0
  );
  const caLocation = Number(
    (await queryOne<any>("SELECT COALESCE(SUM(location_fee), 0) as t FROM leases WHERE agency_id = $1", [agencyId]))
      ?.t ?? 0
  );
  const caGestion = Number(
    (
      await queryOne<any>(
        `SELECT COALESCE(SUM(r.total_amount * l.gestion_fee_pct / 100), 0) as t
         FROM receipts r JOIN leases l ON l.id = r.lease_id
         WHERE r.agency_id = $1 AND r.status = 'payee'`,
        [agencyId]
      )
    )?.t ?? 0
  );
  const caAgenceHT = caTransaction + caLocation + caGestion;

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (occupancy / 100) * circumference;

  return (
    <div>
      {/* Hero */}
      <div className="glass-card rounded-3xl p-8 mb-6 flex flex-col md:flex-row items-center justify-between gap-8">
        <div>
          <p className="text-white/70 text-sm mb-2">Mon cockpit</p>
          <h1 className="text-3xl md:text-4xl font-bold text-white leading-tight mb-2">
            Votre portefeuille tourne à <span className="text-amber-400">{occupancy >= 70 ? "plein régime" : "surveiller"}</span> cette semaine
          </h1>
          <div className="flex gap-6 mt-5">
            <div>
              <p className="text-2xl font-semibold text-white">{propertiesCount}</p>
              <p className="text-xs text-white/60">Biens</p>
            </div>
            <div>
              <p className="text-2xl font-semibold text-white">{tenantsCount}</p>
              <p className="text-xs text-white/60">Locataires</p>
            </div>
            <div>
              <p className="text-2xl font-semibold text-white">{monthlyRent.toLocaleString("fr-FR")} €</p>
              <p className="text-xs text-white/60">Loyers / mois</p>
            </div>
          </div>
        </div>
        <div className="relative shrink-0">
          <svg width="140" height="140" viewBox="0 0 140 140">
            <circle cx="70" cy="70" r={radius} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="12" />
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="#e9b44c"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              transform="rotate(-90 70 70)"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-2xl font-bold text-white">{occupancy}%</span>
          </div>
        </div>
      </div>

      {/* Priorités intelligentes */}
      <div className="glass-card rounded-2xl p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-white">Ce que vous devez traiter aujourd'hui</h2>
          <Link href="/dashboard/taches" className="glass-pill px-3 py-1 text-xs text-white/80 hover:text-white">
            Voir toutes les tâches
          </Link>
        </div>
        {priorities.length === 0 ? (
          <p className="text-sm text-white/60">
            Rien à signaler : aucun impayé, aucune tâche en retard, aucune échéance proche, aucun logement vacant.
          </p>
        ) : (
          <div className="space-y-2">
            {priorities.map((p, i) => (
              <Link
                key={i}
                href={p.href}
                className="flex items-center justify-between gap-4 glass-card-light rounded-xl p-3.5 hover:ring-2 hover:ring-amber-400/50 transition"
              >
                <div className="min-w-0 flex items-start gap-3">
                  <span
                    className={`shrink-0 mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      p.level === "haute"
                        ? "bg-red-100 text-red-600"
                        : p.level === "normale"
                        ? "bg-amber-100 text-amber-600"
                        : "bg-forest-50 text-forest-700"
                    }`}
                  >
                    {p.level}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{p.title}</p>
                    <p className="text-xs text-ink/50">{p.context} · {p.reason}</p>
                  </div>
                </div>
                <span className="text-xs font-medium text-forest-700 shrink-0">{p.action} →</span>
              </Link>
            ))}
          </div>
        )}
        <p className="text-[10px] text-white/35 mt-3">
          Classement par signal réel (impayés, tâches en retard, échéances de bail, vacance) — pas de score prédictif,
          le module IA d'analyse de risque arrivera avec la phase budgetée du cahier des charges.
        </p>
      </div>

      <h2 className="text-sm font-semibold text-white/85 mb-3">Chiffre d'affaires du groupe — par métier</h2>
      <div className="grid md:grid-cols-4 gap-4 mb-8">
        <div className="glass-emerald rounded-2xl p-6 flex flex-col justify-between">
          <p className="text-sm text-white/70">Total agence HT</p>
          <p className="text-4xl font-bold text-white mt-3">
            {caAgenceHT.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €
          </p>
          <p className="text-xs text-white/50 mt-2">Transaction + Location + Gestion, cumulé</p>
        </div>
        <Link href="/transaction/mandats" className="glass-card-light rounded-2xl p-5 hover:ring-2 hover:ring-forest-200 transition">
          <p className="text-xs text-ink/60">Honoraires Transaction</p>
          <p className="text-2xl font-semibold text-forest-700 mt-1">
            {caTransaction.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €
          </p>
          <p className="text-[10px] text-ink/40 mt-1">Commissions sur ventes conclues</p>
        </Link>
        <Link href="/dashboard/baux" className="glass-card-light rounded-2xl p-5 hover:ring-2 hover:ring-forest-200 transition">
          <p className="text-xs text-ink/60">Honoraires Location</p>
          <p className="text-2xl font-semibold text-forest-700 mt-1">
            {caLocation.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €
          </p>
          <p className="text-[10px] text-ink/40 mt-1">Frais de mise en location uniquement</p>
        </Link>
        <Link href="/dashboard/quittances" className="glass-card-light rounded-2xl p-5 hover:ring-2 hover:ring-forest-200 transition">
          <p className="text-xs text-ink/60">Honoraires Gestion</p>
          <p className="text-2xl font-semibold text-forest-700 mt-1">
            {caGestion.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €
          </p>
          <p className="text-[10px] text-ink/40 mt-1">% de gestion sur quittances encaissées</p>
        </Link>
      </div>

      <h2 className="text-sm font-semibold text-white/85 mb-3">Votre espace de travail</h2>
      <div className="grid md:grid-cols-3 gap-4 mb-4">
        <div className="glass-card-light rounded-2xl p-5 md:col-span-1">
          <p className="text-xs text-ink/60">Loyers encaissés / mois</p>
          <p className="text-2xl font-semibold text-forest-700 mt-1">{monthlyRent.toLocaleString("fr-FR")} €</p>
        </div>
        <div className="glass-card-light rounded-2xl p-5">
          <p className="text-xs text-ink/60">Quittances en attente</p>
          <p className="text-2xl font-semibold text-amber-600 mt-1">{unpaidReceipts}</p>
        </div>
        <div className="glass-card-light rounded-2xl p-5">
          <p className="text-xs text-ink/60">Occupation</p>
          <p className="text-2xl font-semibold text-forest-700 mt-1">{occupancy}% <span className="text-sm text-ink/40">({rentedCount}/{propertiesCount})</span></p>
        </div>
        <div className="glass-card-light rounded-2xl p-5">
          <p className="text-xs text-ink/60">Interventions urgentes</p>
          <p className="text-2xl font-semibold text-forest-700 mt-1">0</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Biens", value: propertiesCount },
          { label: "Propriétaires", value: ownersCount },
          { label: "Locataires", value: tenantsCount },
        ].map((c) => (
          <div key={c.label} className="glass-card-light rounded-2xl p-5">
            <p className="text-sm text-ink/60">{c.label}</p>
            <p className="text-2xl font-semibold text-forest-700 mt-1">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mt-6">
        {/* Derniers paiements */}
        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">Derniers paiements</h2>
            <Link href="/dashboard/quittances" className="glass-pill px-3 py-1 text-xs text-white/80 hover:text-white">
              Tout voir
            </Link>
          </div>
          {latestPayments.length === 0 ? (
            <p className="text-sm text-white/60">
              Aucun paiement enregistré.{" "}
              <Link href="/dashboard/quittances" className="text-amber-400 hover:underline">
                En créer un
              </Link>
              .
            </p>
          ) : (
            <ul className="space-y-3">
              {latestPayments.map((r: any) => (
                <li key={r.id} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="text-white/90">{r.tenant_name}</p>
                    <p className="text-xs text-white/50">
                      {r.property_label} · {r.period}
                    </p>
                  </div>
                  <p className="font-semibold text-amber-400">
                    {Number(r.total_amount).toLocaleString("fr-FR")} €
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Interventions en cours */}
        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">Interventions en cours</h2>
            <Link
              href="/dashboard/exploitation"
              className="glass-pill px-3 py-1 text-xs text-white/80 hover:text-white flex items-center gap-1"
            >
              Tout voir ↗
            </Link>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-forest-400 text-xl leading-none mt-0.5">🛡️</span>
            <div>
              <p className="text-sm text-white/80">Aucune intervention en cours.</p>
              <p className="text-xs text-white/45 mt-1">
                Le suivi des prestataires et interventions (module Exploitation) arrive bientôt.
              </p>
            </div>
          </div>
        </div>

        {/* CA HT par mois */}
        <div className="glass-card rounded-2xl p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">CA HT par mois</h2>
            <Link href="/dashboard/quittances" className="glass-pill px-3 py-1 text-xs text-white/80 hover:text-white">
              Détail
            </Link>
          </div>
          {monthlyCA.length === 0 ? (
            <p className="text-sm text-white/60">Aucun honoraire encaissé ni prestation facturée.</p>
          ) : (
            <div className="space-y-3">
              {[...monthlyCA].reverse().map((m: any) => {
                const value = Number(m.ca);
                const pct = Math.max(4, Math.round((value / maxMonthlyCA) * 100));
                return (
                  <div key={m.period} className="flex items-center gap-3">
                    <span className="text-xs text-white/60 w-16 shrink-0">{m.period}</span>
                    <div className="flex-1 h-2.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-sm font-semibold text-white w-20 text-right shrink-0">
                      {value.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €
                    </span>
                  </div>
                );
              })}
              <p className="text-xs text-white/40 pt-1">
                Honoraires de gestion estimés (8% des quittances payées, par mois).
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-6">
        <AssistantBox routes={GESTION_LOCATION_ROUTES} suggestions={GESTION_SUGGESTIONS} />
      </div>
    </div>
  );
}
