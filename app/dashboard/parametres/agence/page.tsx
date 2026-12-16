import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getAgencyProfile, updateAgencyProfile } from "@/lib/actions";

export default async function AgenceParametresPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect("/dashboard/parametres");

  const agency = await getAgencyProfile(session.agencyId);

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold text-ink mb-1">Paramètres de l&apos;agence</h1>
      <p className="text-ink/75 mb-6">
        Ces informations alimentent vos documents (baux, quittances) et la conformité loi Hoguet. Elles sont
        propres à <strong>{agency?.name}</strong>.
      </p>

      <form action={updateAgencyProfile} className="glass-card rounded-2xl p-6 space-y-5">
        <div>
          <label className="text-xs font-medium text-ink/70 block mb-1">Logo de l&apos;agence (URL de l&apos;image)</label>
          <input
            name="logoUrl"
            type="url"
            defaultValue={agency?.logo_url || ""}
            placeholder="https://…/logo.png"
            className="w-full rounded-xl px-3 py-2 text-sm bg-white/90"
          />
          <p className="text-[11px] text-ink/45 mt-1">
            Collez le lien d&apos;une image déjà hébergée. L&apos;envoi direct d&apos;un fichier depuis votre ordinateur
            demande d&apos;activer un espace de stockage côté Vercel — possible si vous le souhaitez.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-ink/70 block mb-1">SIRET</label>
            <input name="siret" defaultValue={agency?.siret || ""} className="w-full rounded-xl px-3 py-2 text-sm bg-white/90" />
          </div>
          <div>
            <label className="text-xs font-medium text-ink/70 block mb-1">Téléphone</label>
            <input name="phone" defaultValue={agency?.phone || ""} className="w-full rounded-xl px-3 py-2 text-sm bg-white/90" />
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-ink/70 block mb-1">Adresse de l&apos;agence</label>
          <input name="address" defaultValue={agency?.address || ""} className="w-full rounded-xl px-3 py-2 text-sm bg-white/90" />
        </div>

        <div>
          <label className="text-xs font-medium text-ink/70 block mb-1">IBAN (encaissements SEPA)</label>
          <input name="iban" defaultValue={agency?.iban || ""} className="w-full rounded-xl px-3 py-2 text-sm bg-white/90" />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-ink/70 block mb-1">N° de carte professionnelle</label>
            <input
              name="cartePro"
              defaultValue={agency?.carte_pro_number || ""}
              placeholder="ex. CPI 3401 2026 000 012345"
              className="w-full rounded-xl px-3 py-2 text-sm bg-white/90"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-ink/70 block mb-1">Caisse de garantie (loi Hoguet)</label>
            <input
              name="caisseGarantie"
              defaultValue={agency?.caisse_garantie || ""}
              placeholder="ex. GALIAN, SOCAF…"
              className="w-full rounded-xl px-3 py-2 text-sm bg-white/90"
            />
          </div>
        </div>

        <button type="submit" className="bg-forest-700 text-white rounded-xl px-5 py-2.5 text-sm font-medium">
          Enregistrer
        </button>
      </form>
    </div>
  );
}
