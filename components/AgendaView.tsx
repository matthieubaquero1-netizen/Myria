import { query } from "@/lib/db";
import { createAgendaEvent, deleteAgendaEvent } from "@/lib/actions";
import Link from "next/link";

const CATEGORY_LABEL: Record<string, string> = {
  rdv: "Rendez-vous",
  visite: "Visite",
  signature: "Signature",
  etat_des_lieux: "État des lieux",
  autre: "Autre",
};

// Couleurs par catégorie — fond + bordure + texte, façon blocs calendrier.
// Note : "amber" et "emerald" sont les noms de l'accent de marque (bleu) dans ce thème,
// donc les catégories utilisent d'autres teintes Tailwind (orange, green) pour rester
// de vraies couleurs distinctes et lisibles sur fond clair.
const CATEGORY_STYLE: Record<string, string> = {
  rdv: "bg-sky-100 border-sky-300 text-sky-700",
  visite: "bg-orange-100 border-orange-300 text-orange-700",
  signature: "bg-green-100 border-green-300 text-green-700",
  etat_des_lieux: "bg-violet-100 border-violet-300 text-violet-700",
  autre: "bg-ink/8 border-ink/20 text-ink/70",
};
const CATEGORY_DOT: Record<string, string> = {
  rdv: "bg-sky-500",
  visite: "bg-orange-500",
  signature: "bg-green-500",
  etat_des_lieux: "bg-violet-500",
  autre: "bg-ink/50",
};

const DAY_LABELS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const MONTH_LABELS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

const HOUR_START = 7;
const HOUR_END = 20;
const HOUR_PX = 56;

// Les timestamps sont stockés en UTC ; le serveur (Vercel) tourne lui en UTC alors que
// l'agence est en France. On ramène chaque instant à une "date fantôme" dont les getters
// locaux (getHours, getDate...) reflètent l'heure de Paris, quel que soit le fuseau du process.
function toParis(d: Date) {
  return new Date(d.toLocaleString("en-US", { timeZone: "Europe/Paris" }));
}

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}
function startOfWeekMonday(d: Date) {
  const r = new Date(d);
  const dow = (r.getDay() + 6) % 7; // 0 = lundi
  r.setDate(r.getDate() - dow);
  r.setHours(0, 0, 0, 0);
  return r;
}
function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export default async function AgendaView({
  agencyId,
  userId,
  isAdmin,
  basePath,
  view,
  dateParam,
}: {
  agencyId: number;
  userId: number;
  isAdmin: boolean;
  basePath: string; // "/dashboard/agenda" ou "/transaction/agenda"
  view: "day" | "week" | "month";
  dateParam?: string;
}) {
  const today = toParis(new Date());
  today.setHours(0, 0, 0, 0);
  const focusDate = dateParam ? new Date(dateParam + "T00:00:00") : today;

  const weekStart = startOfWeekMonday(focusDate);
  const monthStart = startOfMonth(focusDate);
  const monthGridStart = startOfWeekMonday(monthStart);

  // Plage de requête large (couvre le mois affiché + marges) pour rester simple et correcte
  // quelle que soit la vue active.
  const rangeStart = view === "month" ? monthGridStart : view === "day" ? focusDate : weekStart;
  const rangeEnd =
    view === "month"
      ? addDays(monthGridStart, 42)
      : view === "day"
      ? addDays(focusDate, 1)
      : addDays(weekStart, 7);

  const events = await query<any>(
    `SELECT * FROM agenda_events
     WHERE agency_id = $1 AND start_at >= $2 AND start_at < $3
     ORDER BY start_at ASC`,
    [agencyId, rangeStart.toISOString(), rangeEnd.toISOString()]
  );

  // --- Résumé de la semaine affichée ---
  const weekEvents = await query<any>(
    `SELECT * FROM agenda_events WHERE agency_id = $1 AND start_at >= $2 AND start_at < $3`,
    [agencyId, weekStart.toISOString(), addDays(weekStart, 7).toISOString()]
  );
  const byCategory: Record<string, number> = {};
  let totalHours = 0;
  for (const ev of weekEvents) {
    byCategory[ev.category] = (byCategory[ev.category] || 0) + 1;
    if (ev.end_at) {
      totalHours += (new Date(ev.end_at).getTime() - new Date(ev.start_at).getTime()) / 3_600_000;
    } else if (!ev.all_day) {
      totalHours += 1;
    }
  }
  const workTargetHours = 35;
  const workloadPct = Math.min(100, Math.round((totalHours / workTargetHours) * 100));

  function dateHref(d: Date, v: "day" | "week" | "month" = view) {
    return `${basePath}?view=${v}&date=${ymd(d)}`;
  }

  const prevDate =
    view === "month" ? addDays(monthStart, -1) : view === "day" ? addDays(focusDate, -1) : addDays(weekStart, -7);
  const nextDate =
    view === "month" ? addDays(monthStart, 32) : view === "day" ? addDays(focusDate, 1) : addDays(weekStart, 7);

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const monthDays = Array.from({ length: 42 }, (_, i) => addDays(monthGridStart, i));
  const miniMonthDays = monthDays; // réutilisé pour le mini-calendrier de gauche

  function eventsOnDay(d: Date) {
    return events.filter((ev: any) => isSameDay(toParis(new Date(ev.start_at)), d));
  }

  const hours = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i);

  function titleLabel() {
    if (view === "month") return `${MONTH_LABELS[monthStart.getMonth()]} ${monthStart.getFullYear()}`;
    if (view === "day")
      return `${focusDate.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} ${focusDate.getFullYear()}`;
    const end = addDays(weekStart, 6);
    return weekStart.getMonth() === end.getMonth()
      ? `${MONTH_LABELS[weekStart.getMonth()]} ${weekStart.getFullYear()}`
      : `${MONTH_LABELS[weekStart.getMonth()]} – ${MONTH_LABELS[end.getMonth()]} ${end.getFullYear()}`;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink mb-1">Agenda partagé</h1>
          <p className="text-ink/60 text-sm">
            Un seul calendrier pour toute l'équipe — location, transaction et gestion voient les mêmes événements.
          </p>
        </div>
        <details className="relative">
          <summary className="list-none cursor-pointer bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">
            + Nouvel événement
          </summary>
          <form
            action={createAgendaEvent}
            className="absolute right-0 mt-2 z-20 glass-card-light rounded-2xl p-5 grid grid-cols-2 gap-3 w-[26rem] shadow-xl"
          >
            <input
              name="title"
              placeholder="Titre (ex. Visite T2 Centre)"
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
            <input
              name="start_date"
              type="date"
              defaultValue={ymd(focusDate)}
              required
              className="rounded-lg border border-forest-100 px-3 py-2 text-sm"
            />
            <input name="start_time" type="time" defaultValue="09:00" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="end_date" type="date" placeholder="Fin (optionnel)" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <input name="end_time" type="time" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <textarea
              name="description"
              placeholder="Détails..."
              rows={2}
              className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="col-span-2 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition"
            >
              Ajouter
            </button>
          </form>
        </details>
      </div>

      <div className="grid lg:grid-cols-[260px_1fr] gap-5">
        {/* --- Colonne de gauche : mini calendrier + résumé --- */}
        <div className="space-y-4">
          <div className="glass-card-light rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-ink">
                {MONTH_LABELS[focusDate.getMonth()]} {focusDate.getFullYear()}
              </p>
              <div className="flex gap-1">
                <Link href={dateHref(addDays(startOfMonth(focusDate), -1), view)} className="h-6 w-6 flex items-center justify-center rounded hover:bg-forest-50 text-ink/60">
                  ‹
                </Link>
                <Link href={dateHref(addDays(startOfMonth(focusDate), 32), view)} className="h-6 w-6 flex items-center justify-center rounded hover:bg-forest-50 text-ink/60">
                  ›
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {DAY_LABELS.map((d) => (
                <span key={d} className="text-[0.65rem] text-ink/40 font-medium">
                  {d[0]}
                </span>
              ))}
              {miniMonthDays.map((d, i) => {
                const inMonth = d.getMonth() === focusDate.getMonth();
                const selected = isSameDay(d, focusDate);
                const isToday = isSameDay(d, today);
                const hasEvents = events.some((ev: any) => isSameDay(toParis(new Date(ev.start_at)), d)) && view !== "month";
                return (
                  <Link
                    key={i}
                    href={dateHref(d, "day")}
                    className={`h-7 w-7 mx-auto flex items-center justify-center rounded-full text-xs transition ${
                      selected
                        ? "bg-forest-700 text-white font-semibold"
                        : isToday
                        ? "bg-amber-100 text-amber-600 font-semibold"
                        : inMonth
                        ? "text-ink/70 hover:bg-forest-50"
                        : "text-ink/25"
                    }`}
                  >
                    {d.getDate()}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="glass-card-light rounded-2xl p-4">
            <p className="text-sm font-semibold text-ink mb-1">Résumé de la semaine</p>
            <p className="text-xs text-ink/50 mb-3">
              {weekStart.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} → {addDays(weekStart, 6).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
            </p>
            <div className="flex items-center gap-4 mb-3">
              <div className="relative h-20 w-20 shrink-0">
                <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
                  <circle cx="40" cy="40" r="32" fill="none" stroke="#e8e4da" strokeWidth="10" />
                  <circle
                    cx="40"
                    cy="40"
                    r="32"
                    fill="none"
                    stroke="#2f5d4f"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 32}
                    strokeDashoffset={(1 - workloadPct / 100) * 2 * Math.PI * 32}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-bold text-ink">{weekEvents.length}</span>
                  <span className="text-[0.6rem] text-ink/50">événements</span>
                </div>
              </div>
              <div className="space-y-1 text-xs">
                {Object.entries(byCategory).map(([cat, n]) => (
                  <div key={cat} className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${CATEGORY_DOT[cat] || CATEGORY_DOT.autre}`} />
                    <span className="text-ink/70">{n} {CATEGORY_LABEL[cat] || cat}</span>
                  </div>
                ))}
                {Object.keys(byCategory).length === 0 && <p className="text-ink/40">Rien cette semaine</p>}
              </div>
            </div>
            <p className="text-[0.68rem] text-ink/50 mb-1">
              Charge estimée — {Math.round(totalHours)}h / {workTargetHours}h
            </p>
            <div className="h-2 rounded-full bg-forest-50 overflow-hidden">
              <div
                className={`h-full rounded-full ${workloadPct >= 90 ? "bg-amber-500" : "bg-forest-700"}`}
                style={{ width: `${workloadPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* --- Grille calendrier --- */}
        <div className="glass-card-light rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-forest-50">
            <div className="flex items-center gap-2">
              <Link href={dateHref(today, view)} className="px-3 py-1.5 text-xs font-medium text-ink/70 hover:text-ink hover:bg-forest-50 border border-forest-100 rounded-lg transition">
                Aujourd'hui
              </Link>
              <Link href={dateHref(prevDate, view)} className="h-8 w-8 flex items-center justify-center rounded-lg border border-forest-100 text-ink/60 hover:bg-forest-50">
                ←
              </Link>
              <Link href={dateHref(nextDate, view)} className="h-8 w-8 flex items-center justify-center rounded-lg border border-forest-100 text-ink/60 hover:bg-forest-50">
                →
              </Link>
              <p className="text-sm font-semibold text-ink ml-2 capitalize">{titleLabel()}</p>
            </div>
            <div className="flex rounded-lg border border-forest-100 overflow-hidden text-xs font-medium">
              {(["day", "week", "month"] as const).map((v) => (
                <Link
                  key={v}
                  href={dateHref(focusDate, v)}
                  className={`px-3 py-1.5 ${view === v ? "bg-forest-700 text-white" : "text-ink/60 hover:bg-forest-50"}`}
                >
                  {v === "day" ? "Jour" : v === "week" ? "Semaine" : "Mois"}
                </Link>
              ))}
            </div>
          </div>

          {view === "month" ? (
            <div className="grid grid-cols-7">
              {DAY_LABELS.map((d) => (
                <div key={d} className="text-center text-[0.68rem] font-semibold text-ink/40 py-2 border-b border-forest-50">
                  {d}
                </div>
              ))}
              {monthDays.map((d, i) => {
                const inMonth = d.getMonth() === monthStart.getMonth();
                const dayEvents = eventsOnDay(d);
                const isToday = isSameDay(d, today);
                return (
                  <Link
                    key={i}
                    href={dateHref(d, "day")}
                    className={`min-h-[86px] p-1.5 border-b border-r border-forest-50 flex flex-col gap-0.5 hover:bg-forest-50/50 transition ${
                      inMonth ? "" : "bg-forest-50/30"
                    }`}
                  >
                    <span
                      className={`text-xs h-5 w-5 flex items-center justify-center rounded-full ${
                        isToday ? "bg-forest-500 text-white font-semibold" : inMonth ? "text-ink/70" : "text-ink/30"
                      }`}
                    >
                      {d.getDate()}
                    </span>
                    {dayEvents.slice(0, 2).map((ev: any) => (
                      <span
                        key={ev.id}
                        className={`text-[0.62rem] px-1.5 py-0.5 rounded truncate border ${CATEGORY_STYLE[ev.category] || CATEGORY_STYLE.autre}`}
                      >
                        {ev.title}
                      </span>
                    ))}
                    {dayEvents.length > 2 && <span className="text-[0.6rem] text-ink/40 px-1">+{dayEvents.length - 2}</span>}
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="flex">
              <div className="w-14 shrink-0">
                <div className="h-12 border-b border-forest-50" />
                {hours.map((h) => (
                  <div key={h} className="relative border-b border-forest-50/60" style={{ height: HOUR_PX }}>
                    <span className="absolute -top-2 right-1 text-[0.65rem] text-ink/40">{h}h</span>
                  </div>
                ))}
              </div>
              <div className={`flex-1 grid`} style={{ gridTemplateColumns: `repeat(${view === "day" ? 1 : 7}, 1fr)` }}>
                {(view === "day" ? [focusDate] : weekDays).map((d, di) => {
                  const dayEvents = eventsOnDay(d);
                  const allDayEvents = dayEvents.filter((e: any) => e.all_day);
                  const timedEvents = dayEvents.filter((e: any) => !e.all_day);
                  const isToday = isSameDay(d, today);
                  return (
                    <div key={di} className="border-l border-forest-50 first:border-l-0">
                      <div className={`h-12 border-b border-forest-50 flex flex-col items-center justify-center ${isToday ? "bg-forest-50/70" : ""}`}>
                        <span className="text-[0.65rem] text-ink/40 uppercase">{DAY_LABELS[(d.getDay() + 6) % 7]}</span>
                        <span className={`text-sm font-semibold ${isToday ? "text-forest-700" : "text-ink/80"}`}>{d.getDate()}</span>
                      </div>
                      {allDayEvents.length > 0 && (
                        <div className="px-1 py-1 border-b border-forest-50 space-y-0.5">
                          {allDayEvents.map((ev: any) => (
                            <div key={ev.id} className={`text-[0.62rem] px-1.5 py-0.5 rounded truncate border ${CATEGORY_STYLE[ev.category] || CATEGORY_STYLE.autre}`}>
                              {ev.title}
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="relative" style={{ height: hours.length * HOUR_PX }}>
                        {hours.map((h) => (
                          <div key={h} className="absolute left-0 right-0 border-b border-forest-50/60" style={{ top: (h - HOUR_START) * HOUR_PX, height: HOUR_PX }} />
                        ))}
                        {timedEvents.map((ev: any) => {
                          const start = toParis(new Date(ev.start_at));
                          const end = ev.end_at ? toParis(new Date(ev.end_at)) : new Date(start.getTime() + 60 * 60000);
                          const startH = start.getHours() + start.getMinutes() / 60;
                          const endH = Math.max(startH + 0.5, end.getHours() + end.getMinutes() / 60);
                          const top = Math.max(0, (startH - HOUR_START) * HOUR_PX);
                          const height = Math.max(24, (endH - startH) * HOUR_PX - 2);
                          const canDelete = isAdmin || ev.created_by === userId;
                          return (
                            <div
                              key={ev.id}
                              className={`group absolute left-0.5 right-0.5 rounded-lg border px-2 py-1 overflow-hidden ${
                                CATEGORY_STYLE[ev.category] || CATEGORY_STYLE.autre
                              }`}
                              style={{ top, height }}
                              title={`${ev.title} · ${start.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}–${end.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} · ${ev.description || ""}`}
                            >
                              <p className="text-[0.68rem] font-semibold truncate leading-tight">{ev.title}</p>
                              <p className="text-[0.6rem] opacity-80 truncate">
                                {start.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} · {ev.created_by_name?.split(" ")[0]}
                              </p>
                              {canDelete && (
                                <form action={deleteAgendaEvent} className="absolute top-0.5 right-0.5 opacity-0 group-hover:opacity-100 transition">
                                  <input type="hidden" name="id" value={ev.id} />
                                  <button className="text-[0.6rem] bg-black/20 hover:bg-black/40 rounded px-1 leading-none">✕</button>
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
          )}
        </div>
      </div>
    </div>
  );
}
