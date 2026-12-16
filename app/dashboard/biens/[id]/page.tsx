import { getSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { updateProperty, deleteProperty } from "@/lib/actions";
import { getPropertyPhotos } from "@/lib/photo-actions";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import Modal from "@/components/Modal";
import PropertyPhotoManager from "@/components/PropertyPhotoManager";

const TYPE_LABELS: Record<string, string> = {
  appartement: "Appartement",
  maison: "Maison",
  local: "Local commercial",
  garage: "Garage",
};
const STATUS_LABEL: Record<string, string> = {
  disponible: "Disponible",
  loue: "Loué",
  vendu: "Vendu",
  en_syndic: "En syndic",
};
const STATUS_COLOR: Record<string, string> = {
  disponible: "bg-forest-50 text-forest-700",
  loue: "bg-amber-400/20 text-amber-600",
  vendu: "bg-amber-100 text-amber-600",
  en_syndic: "bg-forest-100 text-forest-700",
};
const DOC_CATEGORIES = ["plan", "document"];

export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const agencyId = session.agencyId;
  const { id } = await params;
  const propertyId = Number(id);

  const property = await queryOne<any>(
    `SELECT p.*, o.full_name as owner_name, o.id as owner_id, o.email as owner_email, o.phone as owner_phone
     FROM properties p LEFT JOIN owners o ON o.id = p.owner_id
     WHERE p.id = $1 AND p.agency_id = $2`,
    [propertyId, agencyId]
  );
  if (!property) notFound();

  const lease = await queryOne<any>(
    `SELECT l.*, t.full_name as tenant_name, t.email as tenant_email, t.phone as tenant_phone, u.full_name as agent_name
     FROM leases l
     JOIN tenants t ON t.id = l.tenant_id
     LEFT JOIN users u ON u.id = l.agent_id
     WHERE l.property_id = $1 AND l.agency_id = $2 AND l.status = 'actif'`,
    [propertyId, agencyId]
  );

  const receipts = lease
    ? await query<any>("SELECT * FROM receipts WHERE lease_id = $1 ORDER BY period DESC LIMIT 6", [lease.id])
    : [];

  const revisions = lease
    ? await query<any>("SELECT * FROM rent_revisions WHERE lease_id = $1 ORDER BY applied_at DESC LIMIT 5", [lease.id])
    : [];

  const owners = await query<any>("SELECT id, full_name FROM owners WHERE agency_id = $1 ORDER BY full_name", [agencyId]);
  const photos = await getPropertyPhotos(propertyId);
  const coverPhoto = photos.find((p: any) => p.is_cover) || photos[0];
  const documentPhotos = photos.filter((p: any) => DOC_CATEGORIES.includes(p.category));

  // Fil d'activité reconstruit à partir de vraies données horodatées (pas de journal fictif).
  const activity: { date: Date; label: string }[] = [
    { date: new Date(property.created_at), label: `Bien ajouté au portefeuille` },
  ];
  if (lease) activity.push({ date: new Date(`${lease.start_date}T00:00:00Z`), label: `Bail signé avec ${lease.tenant_name} — ${Number(lease.rent_amount).toLocaleString("fr-FR")} € + ${Number(lease.charges_amount).toLocaleString("fr-FR")} € de charges` });
  for (const r of revisions) activity.push({ date: new Date(r.applied_at), label: `Révision de loyer appliquée : ${Number(r.old_rent).toLocaleString("fr-FR")} € → ${Number(r.new_rent).toLocaleString("fr-FR")} € (${r.index_type} ${r.quarter})` });
  for (const r of receipts.filter((r: any) => r.status === "payee")) activity.push({ date: new Date(r.paid_at), label: `Quittance ${r.period} payée — ${Number(r.total_amount).toLocaleString("fr-FR")} €` });
  activity.sort((a, b) => b.date.getTime() - a.date.getTime());

  return (
    <div>
      <Link href="/dashboard/biens" className="inline-flex items-center gap-1.5 text-sm text-ink/60 hover:text-ink mb-4 transition">
        <span aria-hidden>←</span> Biens
      </Link>

      {/* En-tête */}
      <div className="relative rounded-3xl overflow-hidden mb-6 glass-card-light">
        <div className="relative h-56 sm:h-72 bg-forest-50">
          {coverPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverPhoto.url} alt={property.label} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-forest-300">
              <span className="text-7xl" aria-hidden>🏠</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent" />
          <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
            <div>
              <span className={`inline-block mb-2 px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLOR[property.status] || "bg-white/80 text-ink/60"}`}>
                {STATUS_LABEL[property.status] || property.status}
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-white drop-shadow">{property.label}</h1>
              <p className="text-white/85 text-sm">{property.address}{property.city ? `, ${property.city}` : ""} {property.postal_code ? `(${property.postal_code})` : ""}</p>
            </div>
            <div className="flex gap-2 shrink-0">
              <Modal buttonLabel="Modifier" title="Modifier le bien" id="modifier">
                <form action={updateProperty} className="grid grid-cols-2 gap-3">
                  <input type="hidden" name="id" value={property.id} />
                  <input name="label" defaultValue={property.label} placeholder="Libellé" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
                  <select name="type" defaultValue={property.type} className="rounded-lg border border-forest-100 px-3 py-2 text-sm">
                    {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <input name="floor" defaultValue={property.floor || ""} placeholder="Étage" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
                  <input name="address" defaultValue={property.address} placeholder="Adresse" required className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
                  <input name="postal_code" defaultValue={property.postal_code || ""} placeholder="Code postal" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
                  <input name="city" defaultValue={property.city || ""} placeholder="Ville" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
                  <input name="surface_m2" type="number" step="0.1" defaultValue={property.surface_m2 || ""} placeholder="Surface (m²)" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
                  <input name="rooms" type="number" defaultValue={property.rooms || ""} placeholder="Pièces" className="rounded-lg border border-forest-100 px-3 py-2 text-sm" />
                  <select name="owner_id" defaultValue={property.owner_id || ""} className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm">
                    <option value="">Sans propriétaire</option>
                    {owners.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}
                  </select>
                  <input name="estimated_value" type="number" defaultValue={property.estimated_value || ""} placeholder="Valeur estimée (€)" className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
                  <textarea name="features" defaultValue={property.features || ""} placeholder="Équipements (séparés par des virgules)" rows={2} className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
                  <textarea name="description" defaultValue={property.description || ""} placeholder="Description" rows={3} className="col-span-2 rounded-lg border border-forest-100 px-3 py-2 text-sm" />
                  <button type="submit" className="col-span-2 bg-forest-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-forest-900 transition">
                    Enregistrer
                  </button>
                </form>
              </Modal>
            </div>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Galerie */}
          <section className="glass-card-light rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-ink mb-3">Photos</h2>
            <PropertyPhotoManager propertyId={property.id} photos={photos} />
          </section>

          {/* Overview */}
          <section className="glass-card-light rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-ink mb-3">Aperçu</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div><p className="text-ink/50 text-xs mb-0.5">Type</p><p className="text-ink font-medium">{TYPE_LABELS[property.type] || property.type}</p></div>
              <div><p className="text-ink/50 text-xs mb-0.5">Surface</p><p className="text-ink font-medium">{property.surface_m2 ? `${property.surface_m2} m²` : "—"}</p></div>
              <div><p className="text-ink/50 text-xs mb-0.5">Pièces</p><p className="text-ink font-medium">{property.rooms || "—"}</p></div>
              <div><p className="text-ink/50 text-xs mb-0.5">Étage</p><p className="text-ink font-medium">{property.floor || "—"}</p></div>
            </div>
            {property.features && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {property.features.split(",").map((f: string, i: number) => f.trim() && (
                  <span key={i} className="px-2 py-1 rounded-full bg-forest-50 text-forest-700 text-xs">{f.trim()}</span>
                ))}
              </div>
            )}
            {property.description && <p className="text-sm text-ink/70 mt-4 whitespace-pre-line">{property.description}</p>}
            {!property.description && !property.features && (
              <p className="text-sm text-ink/40 mt-3">Aucune description — complète la fiche via « Modifier ».</p>
            )}
          </section>

          {/* Financier */}
          <section className="glass-card-light rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-ink mb-3">Informations financières</h2>
            {lease ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                <div><p className="text-ink/50 text-xs mb-0.5">Loyer</p><p className="text-ink font-medium">{Number(lease.rent_amount).toLocaleString("fr-FR")} €</p></div>
                <div><p className="text-ink/50 text-xs mb-0.5">Charges</p><p className="text-ink font-medium">{Number(lease.charges_amount).toLocaleString("fr-FR")} €</p></div>
                <div><p className="text-ink/50 text-xs mb-0.5">Dépôt de garantie</p><p className="text-ink font-medium">{Number(lease.deposit_amount || 0).toLocaleString("fr-FR")} €</p></div>
                <div><p className="text-ink/50 text-xs mb-0.5">Honoraires gestion</p><p className="text-ink font-medium">{lease.gestion_fee_pct} %</p></div>
              </div>
            ) : (
              <p className="text-sm text-ink/60">Bien non loué actuellement{property.estimated_value ? ` — valeur estimée ${Number(property.estimated_value).toLocaleString("fr-FR")} €` : ""}.</p>
            )}
          </section>

          {/* Documents */}
          <section className="glass-card-light rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-ink mb-3">Documents</h2>
            {documentPhotos.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {documentPhotos.map((d: any) => (
                  <a key={d.id} href={d.url} target="_blank" rel="noreferrer" className="block rounded-lg overflow-hidden glass-card-light">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={d.url} alt="" className="w-full aspect-square object-cover" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink/40">Aucun plan ni document pour l'instant — ajoute-les depuis la galerie photo ci-dessus (catégorie « Plan » ou « Document »).</p>
            )}
            <p className="text-xs text-ink/40 mt-3">
              Le bail, le mandat et les diagnostics ne sont pas encore générés ou stockés comme fichiers dans Myria — seules les photos/plans/documents envoyés via la galerie apparaissent ici.
            </p>
          </section>
        </div>

        <div className="space-y-6">
          {/* Gestion */}
          <section className="glass-card-light rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-ink mb-3">Gestion</h2>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-ink/50 text-xs mb-0.5">Propriétaire</p>
                {property.owner_id ? (
                  <Link href={`/dashboard/proprietaires/${property.owner_id}`} className="text-forest-700 font-medium hover:underline">
                    {property.owner_name} →
                  </Link>
                ) : <p className="text-ink/40">Non renseigné</p>}
              </div>
              <div>
                <p className="text-ink/50 text-xs mb-0.5">Locataire actuel</p>
                <p className="text-ink font-medium">{lease?.tenant_name || "—"}</p>
                {lease?.tenant_email && <p className="text-ink/50 text-xs">{lease.tenant_email}{lease.tenant_phone ? ` · ${lease.tenant_phone}` : ""}</p>}
              </div>
              <div>
                <p className="text-ink/50 text-xs mb-0.5">Gestionnaire</p>
                <p className="text-ink font-medium">{lease?.agent_name || "Géré par l'agence"}</p>
              </div>
              {lease && (
                <div>
                  <p className="text-ink/50 text-xs mb-0.5">Dernières quittances</p>
                  <div className="space-y-1">
                    {receipts.slice(0, 3).map((r: any) => (
                      <div key={r.id} className="flex items-center justify-between text-xs">
                        <span className="text-ink/60">{r.period}</span>
                        <span className={r.status === "payee" ? "text-forest-700 font-medium" : "text-amber-600 font-medium"}>
                          {r.status === "payee" ? "Payée" : r.status === "en_retard" ? "En retard" : "Émise"}
                        </span>
                      </div>
                    ))}
                    {receipts.length === 0 && <p className="text-xs text-ink/40">Aucune quittance émise.</p>}
                  </div>
                  <Link href="/dashboard/baux" className="text-xs text-forest-700 font-medium hover:underline mt-2 inline-block">
                    Voir le bail →
                  </Link>
                </div>
              )}
              {!lease && property.status !== "loue" && (
                <Link href={`/dashboard/biens/${property.id}/relocation`} className="block text-center bg-forest-700 text-white rounded-lg px-3 py-2 text-xs font-medium hover:bg-forest-900 transition">
                  Remettre en location
                </Link>
              )}
            </div>
          </section>

          {/* Activité */}
          <section className="glass-card-light rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-ink mb-3">Activité</h2>
            <div className="space-y-2.5">
              {activity.slice(0, 10).map((a, i) => (
                <div key={i} className="text-xs">
                  <p className="text-ink/80">{a.label}</p>
                  <p className="text-ink/40">{a.date.toLocaleDateString("fr-FR")}</p>
                </div>
              ))}
            </div>
          </section>

          <form action={deleteProperty}>
            <input type="hidden" name="id" value={property.id} />
            <button className="w-full text-center text-amber-600 text-xs font-medium hover:underline py-2">
              Supprimer ce bien
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
