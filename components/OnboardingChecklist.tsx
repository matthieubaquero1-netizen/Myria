import Link from "next/link";
import { getOnboardingStatus } from "@/lib/actions";
import CallRequestModal from "@/components/CallRequestModal";

export default async function OnboardingChecklist({
  agencyId,
  fullName,
  email,
}: {
  agencyId: number;
  fullName: string;
  email: string;
}) {
  const status = await getOnboardingStatus(agencyId);

  const steps = [
    { done: status.logo, label: "Ajouter le logo de l'agence", href: "/dashboard/parametres/agence" },
    { done: status.identite, label: "Renseigner SIRET, adresse, téléphone et IBAN", href: "/dashboard/parametres/agence" },
    { done: status.cartePro, label: "Carte professionnelle et caisse de garantie (loi Hoguet)", href: "/dashboard/parametres/agence" },
    { done: false, label: "Connecter la boîte e-mail générale (Gmail ou Outlook)", soon: true },
  ];

  const remaining = steps.filter((s) => !s.done).length;
  if (remaining === 0) return null;

  return (
    <div className="glass-card rounded-2xl p-6 mb-6">
      <h2 className="text-sm font-semibold text-ink mb-0.5">Terminer votre configuration d&apos;agence</h2>
      <p className="text-xs text-ink/55 mb-4">{remaining} étape(s) restante(s) avant d&apos;utiliser Myria pleinement.</p>

      {status.plan === "gratuit" && (
        <CallRequestModal
          defaultName={fullName}
          defaultEmail={email}
          trigger={
            <div className="glass-emerald rounded-xl p-4 mb-4 cursor-pointer hover:brightness-110 transition">
              <p className="text-sm text-white/90 font-medium">Finalisez votre espace avec nous : appel de 30 minutes</p>
              <p className="text-xs text-white/65 mt-0.5 mb-3">
                On configure ensemble votre compte et on regarde ce qui vous conviendrait pour passer en version complète.
              </p>
              <span className="inline-block bg-black/85 text-white text-xs font-medium rounded-full px-4 py-2">
                Réserver mon rendez-vous
              </span>
            </div>
          }
        />
      )}

      <ul className="space-y-2">
        {steps.map((s) => (
          <li key={s.label}>
            {s.href && !s.done ? (
              <Link
                href={s.href}
                className="flex items-center gap-3 rounded-xl border border-ink/10 px-4 py-3 text-sm hover:border-forest-300 transition"
              >
                <span className="h-4 w-4 rounded-full border border-ink/25 shrink-0" />
                <span className="text-ink/80">{s.label}</span>
              </Link>
            ) : (
              <div
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm ${
                  s.done ? "border-ink/10" : "border-ink/10 opacity-60"
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full shrink-0 flex items-center justify-center text-[10px] ${
                    s.done ? "bg-forest-700 text-white" : "border border-ink/25"
                  }`}
                >
                  {s.done ? "✓" : ""}
                </span>
                <span className={s.done ? "text-ink/45 line-through" : "text-ink/70"}>{s.label}</span>
                {s.soon && (
                  <span className="ml-auto text-[10px] uppercase tracking-wide text-amber-600 bg-amber-100 rounded-full px-2 py-0.5 shrink-0">
                    Bientôt
                  </span>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
