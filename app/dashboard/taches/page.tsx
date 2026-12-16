import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { createTask, updateTaskStatus, deleteTask } from "@/lib/actions";
import { getCoverPhotosForProperties } from "@/lib/photo-actions";
import { redirect } from "next/navigation";
import Modal from "@/components/Modal";

const VIEWS = [
  { key: "mes_taches", label: "Mes tâches" },
  { key: "equipe", label: "Tâches de l'équipe" },
  { key: "aujourdhui", label: "Aujourd'hui" },
  { key: "semaine", label: "Cette semaine" },
  { key: "retard", label: "En retard" },
  { key: "bloque", label: "Bloqué" },
];

const STATUS_LABEL: Record<string, string> = {
  a_traiter: "À traiter",
  en_cours: "En cours",
  en_attente: "En attente",
  bloque: "Bloqué",
  termine: "Terminé",
  annule: "Annulé",
};

const PRIORITY_COLOR: Record<string, string> = {
  haute: "bg-red-100 text-red-600",
  normale: "bg-amber-100 text-amber-600",
  basse: "bg-forest-50 text-forest-700",
};

export default async function TachesPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; property_id?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  const agencyId = session.agencyId;
  const sp = await searchParams;
  const view = sp.view || "mes_taches";
  const prefillPropertyId = sp.property_id || "";

  const todayISO = new Date().toISOString().slice(0, 10);
  const weekAheadISO = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 10);

  let where = "t.agency_id = $1 AND t.status != 'termine' AND t.status != 'annule'";
  const params: any[] = [agencyId];

  if (view === "mes_taches") {
    where += " AND t.assigned_to = $2";
    params.push(session.userId);
  } else if (view === "aujourdhui") {
    where += " AND t.due_date = $2";
    params.push(todayISO);
  } else if (view === "semaine") {
    where += " AND t.due_date BETWEEN $2 AND $3";
    params.push(todayISO, weekAheadISO);
  } else if (view === "retard") {
    where += " AND t.due_date < $2";
    params.push(todayISO);
  } else if (view === "bloque") {
    where += " AND t.status = 'bloque'";
  }
  // "equipe" = pas de filtre supplémentaire (toutes les tâches de l'agence)

  const tasks = await query<any>(
    `SELECT t.*, p.label as property_label, u.full_name as assignee_name
     FROM tasks t
     LEFT JOIN properties p ON p.id = t.property_id
     LEFT JOIN users u ON u.id = t.assigned_to
     WHERE ${where}
     ORDER BY
       CASE t.priority WHEN 'haute' THEN 0 WHEN 'normale' THEN 1 ELSE 2 END,
       t.due_date ASC NULLS LAST, t.created_at DESC`,
    params
  );

  const properties = await query<any>(
    "SELECT id, label FROM properties WHERE agency_id = $1 ORDER BY label",
    [agencyId]
  );
  const coverPhotos = await getCoverPhotosForProperties(tasks.map((t: any) => t.property_id).filter(Boolean));
  const team = await query<any>(
    "SELECT id, full_name FROM users WHERE agency_id = $1 AND status = 'actif' ORDER BY full_name",
    [agencyId]
  );

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-1">
        <h1 className="text-2xl font-semibold text-ink">Tâches</h1>
        <Modal buttonLabel="Nouvelle tâche" title="Nouvelle tâche" id="ajouter">
          <form action={createTask} className="grid sm:grid-cols-2 gap-3">
            <input
              name="title"
              required
              placeholder="Titre"
              className="sm:col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm"
            />
            <select name="property_id" defaultValue={prefillPropertyId} className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="">Bien lié —</option>
              {properties.map((p: any) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
            <select name="category" className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="autre">Catégorie —</option>
              <option value="administratif">Administratif</option>
              <option value="technique">Technique</option>
              <option value="financier">Financier</option>
              <option value="relance">Relance</option>
              <option value="commercial">Commercial</option>
            </select>
            <select name="priority" className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="normale">Priorité normale</option>
              <option value="haute">Priorité haute</option>
              <option value="basse">Priorité basse</option>
            </select>
            <input name="due_date" type="date" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
            <select name="assigned_to" className="sm:col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm">
              <option value="">Assigné à (moi par défaut)</option>
              {team.map((u: any) => (
                <option key={u.id} value={u.id}>{u.full_name}</option>
              ))}
            </select>
            <button className="sm:col-span-2 rounded-lg px-4 py-2 text-sm font-medium bg-forest-700 text-white hover:bg-forest-900 transition">
              Créer
            </button>
          </form>
        </Modal>
      </div>
      <p className="text-ink/75 mb-6">Moteur de tâches — relances, interventions, suivis administratifs.</p>

      <div className="glass-card rounded-full p-1 flex flex-wrap gap-1 text-xs font-medium mb-6 w-fit">
        {VIEWS.map((v) => (
          <a
            key={v.key}
            href={`/dashboard/taches?view=${v.key}`}
            className={`px-3 py-1.5 rounded-full transition ${
              view === v.key ? "bg-forest-700 text-white" : "text-ink/75 hover:text-ink"
            }`}
          >
            {v.label}
          </a>
        ))}
      </div>

      <div className="space-y-3">
        {tasks.map((t: any) => (
          <div key={t.id} className="glass-card-light rounded-2xl p-4 flex items-center justify-between gap-4">
            <div className="min-w-0 flex items-center gap-3">
              {t.property_id && (
                <div className="h-10 w-10 shrink-0 rounded-lg overflow-hidden bg-forest-50 flex items-center justify-center">
                  {coverPhotos[t.property_id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={coverPhotos[t.property_id]} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-forest-300 text-sm" aria-hidden>🏠</span>
                  )}
                </div>
              )}
              <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${PRIORITY_COLOR[t.priority]}`}>
                  {t.priority}
                </span>
                <p className="text-sm font-medium text-ink truncate">{t.title}</p>
              </div>
              <p className="text-xs text-ink/50">
                {t.property_label ? `${t.property_label} · ` : ""}
                {t.assignee_name ? `${t.assignee_name} · ` : ""}
                {t.due_date ? `échéance ${t.due_date}` : "sans échéance"}
              </p>
              </div>
            </div>
            <form action={updateTaskStatus} className="flex items-center gap-2 shrink-0">
              <input type="hidden" name="id" value={t.id} />
              <select
                name="status"
                defaultValue={t.status}
                className="rounded-lg px-2 py-1.5 text-xs bg-white border border-ink/10"
              >
                {Object.entries(STATUS_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
              <button className="text-xs bg-forest-700 text-white rounded-lg px-2 py-1.5" title="Mettre à jour">
                →
              </button>
            </form>
            <form action={deleteTask}>
              <input type="hidden" name="id" value={t.id} />
              <button className="text-xs text-red-500 hover:underline shrink-0">Suppr.</button>
            </form>
          </div>
        ))}
        {tasks.length === 0 && (
          <div className="glass-card-light rounded-2xl p-6 text-center text-ink/50 text-sm">
            Aucune tâche dans cette vue.
          </div>
        )}
      </div>
    </div>
  );
}
