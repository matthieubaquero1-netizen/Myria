import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getDemoStatus } from "@/lib/actions";
import DemoModeSection from "@/components/DemoModeSection";

const SECTIONS = [
  {
    title: "Paramètres de l'agence",
    desc: "Logo, SIRET, adresse, IBAN, carte professionnelle et caisse de garantie.",
    status: "disponible",
    href: "/dashboard/parametres/agence",
  },
  {
    title: "Équipe et accès",
    desc: "Inviter des commerciaux (Location, Transaction) et suivre leur CA individuel.",
    status: "disponible",
    href: "/dashboard/parametres/equipe",
  },
  { title: "Abonnement", desc: "Palier actuel, facturation, changement de plan.", status: "disponible" },
  { title: "Configuration IA", desc: "Clé API, niveau d'autonomie de l'assistant.", status: "bientot" },
  { title: "Connexion email", desc: "Relier votre boîte Gmail/Outlook pro pour la Communication.", status: "bientot" },
  { title: "Connexion Stripe", desc: "Encaissements par carte en complément du prélèvement SEPA.", status: "bientot" },
];

export default async function ParametresPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const demoStatus = session.role === "admin" ? await getDemoStatus() : null;

  return (
    <div>
      <h1 className="text-2xl font-semibold text-ink mb-1">Réglages</h1>
      <p className="text-ink/75 mb-6">Configuration de l'agence, de l'équipe et des intégrations.</p>

      <div className="grid md:grid-cols-2 gap-4">
        {SECTIONS.map((s) => {
          const inner = (
            <>
              <div>
                <h2 className="text-sm font-semibold text-ink mb-1">{s.title}</h2>
                <p className="text-xs text-ink/60">{s.desc}</p>
              </div>
              <span
                className={`shrink-0 text-xs font-medium px-2.5 py-1 rounded-full ${
                  s.status === "disponible" ? "bg-forest-50 text-forest-700" : "bg-amber-100 text-amber-600"
                }`}
              >
                {s.status === "disponible" ? "Disponible" : "Bientôt"}
              </span>
            </>
          );
          return s.href && session.role === "admin" ? (
            <Link
              key={s.title}
              href={s.href}
              className="glass-card-light rounded-2xl p-5 flex items-start justify-between gap-4 hover:ring-2 hover:ring-forest-300/60 transition"
            >
              {inner}
            </Link>
          ) : (
            <div key={s.title} className="glass-card-light rounded-2xl p-5 flex items-start justify-between gap-4">
              {inner}
            </div>
          );
        })}
      </div>

      <div className="glass-card-light rounded-2xl p-5 mt-6">
        <h2 className="text-sm font-semibold text-ink mb-2">Votre compte</h2>
        <p className="text-sm text-ink/70">{session.fullName}</p>
        <p className="text-xs text-ink/50 mt-1">Agence #{session.agencyId}</p>
      </div>

      {demoStatus && <DemoModeSection loadedAt={demoStatus.loadedAt} counts={demoStatus.counts} />}
    </div>
  );
}
