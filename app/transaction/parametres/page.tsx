import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";

const SECTIONS = [
  { title: "Profils commerciaux", desc: "Rattacher un mandat à un négociateur, suivre ses objectifs de vente.", status: "bientot" },
  { title: "Connexion email", desc: "Relier votre boîte Gmail/Outlook pro.", status: "bientot" },
  { title: "Connexion Stripe", desc: "Encaissement des honoraires de transaction par carte.", status: "bientot" },
  { title: "Configuration IA", desc: "Clé API pour l'assistant d'estimation et la rédaction d'annonces.", status: "bientot" },
];

export default async function TransactionParametresPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <div>
      <h1 className="text-2xl font-semibold text-white mb-1">Réglages — Transaction</h1>
      <p className="text-white/75 mb-6">Ces réglages sont communs avec le pôle Location (même agence, même équipe).</p>

      <div className="grid md:grid-cols-2 gap-4">
        {SECTIONS.map((s) => (
          <div key={s.title} className="glass-card-light rounded-2xl p-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-ink mb-1">{s.title}</h2>
              <p className="text-xs text-ink/60">{s.desc}</p>
            </div>
            <span className="shrink-0 text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100 text-amber-600">
              Bientôt
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
