import { getSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function PilotagePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect("/dashboard");
  const agencyId = session.agencyId;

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

  const teamCount = Number(
    (
      await queryOne<any>(
        "SELECT COUNT(*) as c FROM users WHERE agency_id = $1 AND role != 'admin' AND status = 'actif'",
        [agencyId]
      )
    )?.c ?? 0
  );
  const mandatesEnCours = Number(
    (
      await queryOne<any>(
        "SELECT COUNT(*) as c FROM sale_mandates WHERE agency_id = $1 AND stage != 'vendu'",
        [agencyId]
      )
    )?.c ?? 0
  );
  const activeLeasesCount = Number(
    (await queryOne<any>("SELECT COUNT(*) as c FROM leases WHERE agency_id = $1 AND status = 'actif'", [agencyId]))
      ?.c ?? 0
  );

  const recentSales = await query<any>(
    `SELECT label, city, price, commission_pct, u.full_name as agent_name
     FROM sale_mandates m LEFT JOIN users u ON u.id = m.agent_id
     WHERE m.agency_id = $1 AND m.stage = 'vendu'
     ORDER BY m.id DESC LIMIT 5`,
    [agencyId]
  );
  const recentLeases = await query<any>(
    `SELECT l.location_fee, l.gestion_fee_pct, l.start_date, p.label as property_label, te.full_name as tenant_name
     FROM leases l JOIN properties p ON p.id = l.property_id JOIN tenants te ON te.id = l.tenant_id
     WHERE l.agency_id = $1
     ORDER BY l.start_date DESC LIMIT 5`,
    [agencyId]
  );

  return (
    <div>
      <div className="glass-card rounded-3xl p-8 mb-6">
        <p className="text-white/70 text-sm mb-2">Pilotage de l'agence</p>
        <h1 className="text-3xl md:text-4xl font-bold text-white leading-tight mb-2">
          Vue d'ensemble, tous métiers confondus
        </h1>
        <p className="text-white/60 text-sm">
          Transaction, location et gestion locative — un seul coup d'œil sur la performance globale de l'agence,
          indépendamment des cockpits opérationnels de chaque pôle.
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

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        <div className="glass-card-light rounded-2xl p-5">
          <p className="text-sm text-ink/60">Collaborateurs actifs</p>
          <p className="text-2xl font-semibold text-forest-700 mt-1">{teamCount}</p>
        </div>
        <div className="glass-card-light rounded-2xl p-5">
          <p className="text-sm text-ink/60">Mandats en cours</p>
          <p className="text-2xl font-semibold text-forest-700 mt-1">{mandatesEnCours}</p>
        </div>
        <div className="glass-card-light rounded-2xl p-5">
          <p className="text-sm text-ink/60">Baux actifs</p>
          <p className="text-2xl font-semibold text-forest-700 mt-1">{activeLeasesCount}</p>
        </div>
        <Link href="/dashboard/parametres/equipe" className="glass-card-light rounded-2xl p-5 hover:ring-2 hover:ring-forest-200 transition flex items-center justify-center">
          <p className="text-sm font-medium text-forest-700">Gérer l'équipe →</p>
        </Link>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="glass-card rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white mb-4">Dernières ventes conclues</h2>
          {recentSales.length === 0 ? (
            <p className="text-sm text-white/60">Aucune vente conclue pour l'instant.</p>
          ) : (
            <ul className="space-y-3">
              {recentSales.map((s: any, i: number) => (
                <li key={i} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="text-white/90">{s.label}{s.city ? ` — ${s.city}` : ""}</p>
                    <p className="text-xs text-white/50">{s.agent_name || "—"}</p>
                  </div>
                  <p className="font-semibold text-amber-400">
                    {(Number(s.price) * (Number(s.commission_pct) / 100)).toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="glass-card rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white mb-4">Derniers baux (honoraires de location)</h2>
          {recentLeases.length === 0 ? (
            <p className="text-sm text-white/60">Aucun bail pour l'instant.</p>
          ) : (
            <ul className="space-y-3">
              {recentLeases.map((l: any, i: number) => (
                <li key={i} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="text-white/90">{l.property_label}</p>
                    <p className="text-xs text-white/50">{l.tenant_name} · {l.start_date}</p>
                  </div>
                  <p className="font-semibold text-amber-400">
                    {Number(l.location_fee).toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
