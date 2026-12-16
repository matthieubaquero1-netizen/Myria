import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { listCallRequests, updateCallRequestStatus } from "@/lib/actions";
import { isMyriaOwner } from "@/lib/rbac";

const STATUSES = ["nouveau", "contacté", "converti", "perdu"];

const STATUS_STYLE: Record<string, string> = {
  nouveau: "bg-amber-100 text-amber-600",
  "contacté": "bg-forest-50 text-forest-700",
  converti: "bg-emerald-100 text-emerald-700",
  perdu: "bg-ink/10 text-ink/50",
};

export default async function DemandesRdvPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!isMyriaOwner(session)) redirect("/dashboard");

  const requests = await listCallRequests();

  return (
    <div>
      <h1 className="text-2xl font-semibold text-ink mb-1">Demandes de rendez-vous</h1>
      <p className="text-ink/75 mb-6">
        Toutes agences confondues — déclenchées depuis la checklist d&apos;onboarding en version gratuite.
      </p>

      {requests.length === 0 ? (
        <div className="glass-card rounded-2xl p-6 text-sm text-ink/60">Aucune demande pour l&apos;instant.</div>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <div key={r.id} className="glass-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center gap-4 md:gap-6">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-ink font-semibold">{r.full_name}</p>
                  <span className={`text-[10px] uppercase tracking-wide rounded-full px-2 py-0.5 ${STATUS_STYLE[r.status] || ""}`}>
                    {r.status}
                  </span>
                </div>
                <p className="text-sm text-ink/60">{r.agency_name}</p>
                <p className="text-sm text-ink/70 mt-1">
                  {r.email}
                  {r.phone ? ` · ${r.phone}` : ""}
                </p>
                {r.availability && <p className="text-xs text-ink/50 mt-1">Dispo : {r.availability}</p>}
                {r.message && <p className="text-xs text-ink/50 mt-1">{r.message}</p>}
                <p className="text-[11px] text-ink/40 mt-1">
                  {new Date(r.created_at).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </div>
              <form action={updateCallRequestStatus} className="flex items-center gap-2 shrink-0">
                <input type="hidden" name="id" value={r.id} />
                <select name="status" defaultValue={r.status} className="rounded-xl px-3 py-2 text-sm bg-white/90">
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button type="submit" className="text-xs font-medium text-forest-700 px-3 py-2">
                  Mettre à jour
                </button>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
