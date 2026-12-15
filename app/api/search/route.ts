import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";

type Hit = { href: string; label: string; subtitle: string; group: string };

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ hits: [] }, { status: 401 });

  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2) return NextResponse.json({ hits: [] });

  const agencyId = session.agencyId;
  const like = `%${q}%`;
  const hits: Hit[] = [];
  const canLocation = session.role !== "commercial_transaction";
  const canTransaction = session.role !== "commercial_location";

  if (canLocation) {
    const [properties, owners, tenants, tasks] = await Promise.all([
      query<any>(
        `SELECT id, label, address FROM properties WHERE agency_id = $1 AND (label ILIKE $2 OR address ILIKE $2) LIMIT 5`,
        [agencyId, like]
      ),
      query<any>(
        `SELECT id, full_name, email FROM owners WHERE agency_id = $1 AND (full_name ILIKE $2 OR email ILIKE $2) LIMIT 5`,
        [agencyId, like]
      ),
      query<any>(
        `SELECT id, full_name, email FROM tenants WHERE agency_id = $1 AND (full_name ILIKE $2 OR email ILIKE $2) LIMIT 5`,
        [agencyId, like]
      ),
      query<any>(
        `SELECT id, title, status FROM tasks WHERE agency_id = $1 AND title ILIKE $2 LIMIT 5`,
        [agencyId, like]
      ),
    ]);
    for (const p of properties) hits.push({ href: "/dashboard/biens", label: p.label, subtitle: p.address, group: "Biens" });
    for (const o of owners) hits.push({ href: "/dashboard/proprietaires", label: o.full_name, subtitle: o.email || "Propriétaire", group: "Propriétaires" });
    for (const t of tenants) hits.push({ href: "/dashboard/locataires", label: t.full_name, subtitle: t.email || "Locataire", group: "Locataires" });
    for (const t of tasks) hits.push({ href: "/dashboard/taches", label: t.title, subtitle: `Tâche · ${t.status}`, group: "Tâches" });
  }

  if (canTransaction) {
    const [mandates, buyers] = await Promise.all([
      query<any>(
        `SELECT id, label, address FROM sale_mandates WHERE agency_id = $1 AND (label ILIKE $2 OR address ILIKE $2) LIMIT 5`,
        [agencyId, like]
      ),
      query<any>(
        `SELECT id, full_name, email FROM buyers WHERE agency_id = $1 AND (full_name ILIKE $2 OR email ILIKE $2) LIMIT 5`,
        [agencyId, like]
      ),
    ]);
    for (const m of mandates) hits.push({ href: "/transaction/mandats", label: m.label, subtitle: m.address, group: "Mandats" });
    for (const b of buyers) hits.push({ href: "/transaction/acheteurs", label: b.full_name, subtitle: b.email || "Acheteur", group: "Acheteurs" });
  }

  return NextResponse.json({ hits: hits.slice(0, 20) });
}
