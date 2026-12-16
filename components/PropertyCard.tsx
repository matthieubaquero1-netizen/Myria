import Link from "next/link";

export type PropertyCardData = {
  id: number;
  label: string;
  address: string;
  city?: string | null;
  type: string;
  rooms?: number | null;
  surface_m2?: number | null;
  status: string;
  owner_name?: string | null;
  owner_id?: number | null;
  tenant_name?: string | null;
  rent?: number | null;
  estimated_value?: number | null;
  coverUrl?: string | null;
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

export default function PropertyCard({ property }: { property: PropertyCardData }) {
  const p = property;
  const priceLabel =
    p.rent != null
      ? `${Number(p.rent).toLocaleString("fr-FR")} €/mois`
      : p.estimated_value != null
      ? `${Number(p.estimated_value).toLocaleString("fr-FR")} € est.`
      : null;

  return (
    <div className="group relative glass-card-light rounded-2xl overflow-hidden transition hover:shadow-lg">
      <Link href={`/dashboard/biens/${p.id}`} className="block">
        <div className="relative aspect-[4/3] bg-forest-50 overflow-hidden">
          {p.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={p.coverUrl}
              alt={p.label}
              className="w-full h-full object-cover transition duration-300 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-forest-300">
              <span className="text-5xl" aria-hidden>🏠</span>
            </div>
          )}
          <span className={`absolute top-3 right-3 px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLOR[p.status] || "bg-ink/10 text-ink/60"}`}>
            {STATUS_LABEL[p.status] || p.status}
          </span>

          {/* Actions au survol */}
          <div className="absolute inset-0 bg-ink/0 group-hover:bg-ink/30 transition flex items-end justify-end p-3 opacity-0 group-hover:opacity-100">
            <div className="flex gap-1.5">
              {p.owner_id && (
                <span
                  title={`Propriétaire : ${p.owner_name}`}
                  className="h-8 w-8 rounded-full bg-white/90 flex items-center justify-center text-xs"
                >
                  🧑‍💼
                </span>
              )}
              {p.tenant_name && (
                <span title={`Locataire : ${p.tenant_name}`} className="h-8 w-8 rounded-full bg-white/90 flex items-center justify-center text-xs">
                  🧍
                </span>
              )}
              <span title="Voir la fiche" className="h-8 w-8 rounded-full bg-white/90 flex items-center justify-center text-xs">
                👁️
              </span>
            </div>
          </div>
        </div>

        <div className="p-4">
          <p className="font-semibold text-ink truncate">{p.label}</p>
          <p className="text-sm text-ink/60 truncate">{p.address}{p.city ? `, ${p.city}` : ""}</p>
          <div className="flex items-center gap-3 mt-2 text-xs text-ink/55">
            <span className="capitalize">{p.type}</span>
            {p.rooms ? <span>· {p.rooms} pièce{p.rooms > 1 ? "s" : ""}</span> : null}
            {p.surface_m2 ? <span>· {p.surface_m2} m²</span> : null}
          </div>
          <div className="flex items-center justify-between mt-3">
            <span className="text-sm font-semibold text-forest-700">{priceLabel || "—"}</span>
            {p.owner_name && <span className="text-xs text-ink/50 truncate max-w-[45%]">{p.owner_name}</span>}
          </div>
        </div>
      </Link>
    </div>
  );
}
