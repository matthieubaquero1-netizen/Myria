import { query } from "@/lib/db";
import { createAgendaEvent, deleteAgendaEvent } from "@/lib/actions";

const CATEGORY_LABEL: Record<string, string> = {
  rdv: "Rendez-vous",
  visite: "Visite",
  signature: "Signature",
  etat_des_lieux: "État des lieux",
  autre: "Autre",
};

const CATEGORY_COLOR: Record<string, string> = {
  rdv: "bg-sky-50 text-sky-700",
  visite: "bg-amber-50 text-amber-700",
  signature: "bg-forest-50 text-forest-700",
  etat_des_lieux: "bg-violet-50 text-violet-700",
  autre: "bg-ink/5 text-ink/60",
};

function formatDay(d: Date) {
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export default async function AgendaView({
  agencyId,
  userId,
  isAdmin,
}: {
  agencyId: number;
  userId: number;
  isAdmin: boolean;
}) {
  const events = await query<any>(
    `SELECT * FROM agenda_events WHERE agency_id = $1 ORDER BY start_at ASC`,
    [agencyId]
  );

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const grouped = new Map<string, any[]>();
  for (const ev of events) {
    const d = new Date(ev.start_at);
    const key = d.toISOString().slice(0, 10);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(ev);
  }
  const days = [...grouped.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));

  return (
    <div>
      <h1 className="text-2xl font-semibold text-white mb-1">Agenda partagé</h1>
      <p className="text-white/75 mb-6">
        Un seul calendrier pour toute l'équipe — commercial location, commercial transaction et gestion voient les
        mêmes événements.
      </p>

      <form action={createAgendaEvent} className="glass-card-light rounded-2xl p-5 mb-8 grid grid-cols-2 gap-3">
        <input
          name="title"
          placeholder="Titre (ex. Visite T2 Centre avec M. Martin)"
          required
          className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm"
        />
        <select name="category" defaultValue="rdv" className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
          <option value="rdv">Rendez-vous</option>
          <option value="visite">Visite</option>
          <option value="signature">Signature</option>
          <option value="etat_des_lieux">État des lieux</option>
          <option value="autre">Autre</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-ink/70">
          <input type="checkbox" name="all_day" className="rounded border-forest-200" /> Journée entière
        </label>
        <input name="start_date" type="date" required className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
        <input name="start_time" type="time" defaultValue="09:00" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
        <input name="end_date" type="date" placeholder="Date de fin (optionnel)" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
        <input name="end_time" type="time" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
        <textarea
          name="description"
          placeholder="Détails (adresse, contact, notes...)"
          rows={2}
          className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="col-span-2 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition"
        >
          Ajouter à l'agenda commun
        </button>
      </form>

      <div className="space-y-6">
        {days.length === 0 && (
          <div className="glass-card-light rounded-2xl p-8 text-center text-ink/50">
            Aucun événement pour l'instant. Ajoutez le premier rendez-vous ci-dessus.
          </div>
        )}
        {days.map(([key, dayEvents]) => {
          const d = new Date(key + "T00:00:00");
          const isPast = d < todayStart;
          const isToday = d.getTime() === todayStart.getTime();
          return (
            <div key={key}>
              <p
                className={`text-xs font-semibold uppercase tracking-wide mb-2 ${
                  isPast ? "text-white/35" : isToday ? "text-amber-400" : "text-white/70"
                }`}
              >
                {isToday ? "Aujourd'hui — " : ""}
                {formatDay(d)}
              </p>
              <div className={`space-y-2 ${isPast ? "opacity-50" : ""}`}>
                {dayEvents.map((ev: any) => {
                  const start = new Date(ev.start_at);
                  const end = ev.end_at ? new Date(ev.end_at) : null;
                  const canDelete = isAdmin || ev.created_by === userId;
                  return (
                    <div key={ev.id} className="glass-card-light rounded-xl p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[0.68rem] font-medium ${
                              CATEGORY_COLOR[ev.category] || CATEGORY_COLOR.autre
                            }`}
                          >
                            {CATEGORY_LABEL[ev.category] || ev.category}
                          </span>
                          <span className="text-sm font-medium text-ink truncate">{ev.title}</span>
                        </div>
                        <p className="text-xs text-ink/60">
                          {ev.all_day
                            ? "Journée entière"
                            : `${start.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}${
                                end ? ` – ${end.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : ""
                              }`}
                          {" · "}Créé par {ev.created_by_name || "—"}
                        </p>
                        {ev.description && <p className="text-xs text-ink/50 mt-1">{ev.description}</p>}
                      </div>
                      {canDelete && (
                        <form action={deleteAgendaEvent}>
                          <input type="hidden" name="id" value={ev.id} />
                          <button className="text-xs text-amber-600 font-medium hover:underline shrink-0">
                            Supprimer
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
