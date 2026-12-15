import Link from "next/link";

const FEATURES = [
  {
    title: "Gestion locative",
    desc: "Biens, propriétaires, locataires, baux, quittances automatiques et suivi des indices IRL.",
  },
  {
    title: "Rapprochement bancaire",
    desc: "Vos encaissements rapprochés automatiquement de vos quittances et appels de fonds.",
  },
  {
    title: "Estimation de biens",
    desc: "Une estimation locative ou de vente en quelques clics pour vos rendez-vous propriétaires.",
  },
  {
    title: "États des lieux",
    desc: "Entrée et sortie, pièce par pièce, directement depuis l'outil — plus de papier.",
  },
  {
    title: "Signature électronique",
    desc: "Baux et mandats signés en ligne, avec valeur légale, sans add-on séparé.",
  },
  {
    title: "Encaissement automatisé",
    desc: "Prélèvement SEPA récurrent et relance automatique des impayés.",
  },
  {
    title: "Prospection DPE & annonces",
    desc: "Détection de mandats potentiels et diffusion d'annonces, inclus dans l'abonnement.",
  },
  {
    title: "Assistant IA",
    desc: "Rédaction de relances, résumé des échanges et aide à la décision, intégrés au CRM.",
  },
  {
    title: "Espaces dédiés",
    desc: "Un lien privé pour chaque propriétaire et chaque locataire, sans compte à créer ni mot de passe à retenir.",
  },
];

const PLANS = [
  {
    name: "Essentiel",
    price: "0 €",
    note: "jusqu'à 25 biens, 2 collaborateurs — sans carte bancaire",
    features: ["Gestion locative, location et transaction", "Rapprochement bancaire, estimation, états des lieux", "Espaces propriétaire & locataire"],
  },
  {
    name: "Croissance",
    price: "99,90 €",
    note: "HT/mois — jusqu'à 100 biens, 5 collaborateurs",
    features: ["Tout Essentiel", "Signature électronique incluse", "Encaissement automatisé (SEPA) inclus"],
    highlight: true,
  },
  {
    name: "Agence",
    price: "179,90 €",
    note: "HT/mois — biens illimités, 10 collaborateurs (+10 € HT/mois/collab. au-delà)",
    features: ["Tout Croissance", "Prospection DPE & annonces incluse", "Assistant IA inclus"],
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-cream text-ink">
      <header className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
        <img src="/logo.png" alt="Myria" className="h-7 w-auto" />
        <nav className="flex items-center gap-6 text-sm">
          <a href="#fonctionnalites" className="text-ink/70 hover:text-ink">Fonctionnalités</a>
          <a href="#tarifs" className="text-ink/70 hover:text-ink">Tarifs</a>
          <Link href="/login" className="text-ink/70 hover:text-ink">Connexion</Link>
          <Link href="/signup" className="bg-forest-700 text-white rounded-lg px-4 py-2 font-medium hover:bg-forest-900 transition">
            Essai gratuit
          </Link>
        </nav>
      </header>

      <section className="max-w-6xl mx-auto px-6 pt-16 pb-20 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <span className="inline-block bg-amber-100 text-amber-600 text-xs font-semibold px-3 py-1 rounded-full mb-5">
            CRM immobilier — gestion, location &amp; transaction
          </span>
          <h1 className="text-4xl md:text-5xl font-bold leading-tight text-ink mb-5">
            Le logiciel qui réunit gestion, location et transaction, sans vous noyer sous les options.
          </h1>
          <p className="text-lg text-ink/70 mb-8">
            Myria centralise vos biens, vos baux, vos quittances et vos mandats dans une
            seule interface claire. Essai gratuit sans carte bancaire, tarifs sans add-ons cachés.
          </p>
          <div className="flex gap-4">
            <Link href="/signup" className="bg-forest-700 text-white rounded-lg px-6 py-3 font-medium hover:bg-forest-900 transition">
              Créer mon agence
            </Link>
            <a href="#fonctionnalites" className="border border-forest-300 text-forest-700 rounded-lg px-6 py-3 font-medium hover:bg-forest-50 transition">
              Voir les fonctionnalités
            </a>
          </div>
        </div>
        <div className="bg-forest-700 rounded-3xl p-8 text-cream">
          <p className="text-sm text-cream/70 mb-4">Tableau de bord</p>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["Taux d'occupation", "94%"],
              ["Loyers / mois", "18 400 €"],
              ["Quittances en attente", "3"],
              ["Copropriétés", "5"],
            ].map(([label, value]) => (
              <div key={label} className="bg-white/10 rounded-xl p-4">
                <p className="text-xs text-cream/70">{label}</p>
                <p className="text-xl font-semibold mt-1">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="fonctionnalites" className="max-w-6xl mx-auto px-6 py-16">
        <h2 className="text-2xl font-semibold mb-2">Pensé pour une gestion sans friction</h2>
        <p className="text-ink/60 mb-10">Tout ce qu'une petite agence ou un administrateur de biens utilise au quotidien.</p>
        <div className="grid md:grid-cols-2 gap-6">
          {FEATURES.map((f) => (
            <div key={f.title} className="bg-white rounded-2xl border border-forest-100 p-6">
              <h3 className="font-semibold text-forest-700 mb-2">{f.title}</h3>
              <p className="text-sm text-ink/70">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-forest-50 py-16">
        <div className="max-w-6xl mx-auto px-6">
          <h2 className="text-2xl font-semibold mb-2">Ce qu'on a fait différemment</h2>
          <p className="text-ink/60 mb-10 max-w-2xl">
            En étudiant les outils du marché, trois frictions reviennent souvent. Voici comment Myria les traite.
          </p>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl p-6 border border-forest-100">
              <p className="text-xs font-semibold text-amber-600 mb-2">PROBLÈME COURANT</p>
              <p className="text-sm text-ink/80 mb-3">Un essai "gratuit" qui demande quand même une carte bancaire dès l'inscription.</p>
              <p className="text-xs font-semibold text-forest-700 mb-1">CHEZ MYRIA</p>
              <p className="text-sm text-ink/70">Aucune carte requise pour démarrer ni pendant l'essai.</p>
            </div>
            <div className="bg-white rounded-2xl p-6 border border-forest-100">
              <p className="text-xs font-semibold text-amber-600 mb-2">PROBLÈME COURANT</p>
              <p className="text-sm text-ink/80 mb-3">Des fonctions clés (signature, encaissement auto, IA) vendues en add-ons séparés qui gonflent la facture mois après mois.</p>
              <p className="text-xs font-semibold text-forest-700 mb-1">CHEZ MYRIA</p>
              <p className="text-sm text-ink/70">Ces fonctions sont incluses dans un palier fixe, pas empilées à la carte.</p>
            </div>
            <div className="bg-white rounded-2xl p-6 border border-forest-100">
              <p className="text-xs font-semibold text-amber-600 mb-2">PROBLÈME COURANT</p>
              <p className="text-sm text-ink/80 mb-3">Un plan gratuit limité à 25 biens, trop juste pour une petite structure en croissance.</p>
              <p className="text-xs font-semibold text-forest-700 mb-1">CHEZ MYRIA</p>
              <p className="text-sm text-ink/70">40 biens et 3 collaborateurs inclus dans le plan gratuit.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="tarifs" className="max-w-6xl mx-auto px-6 py-16">
        <h2 className="text-2xl font-semibold mb-2">Des tarifs simples</h2>
        <p className="text-ink/60 mb-10">Trois paliers. Rien de caché, rien à cocher en plus.</p>
        <div className="grid md:grid-cols-3 gap-6">
          {PLANS.map((p) => (
            <div
              key={p.name}
              className={`rounded-2xl p-6 border ${p.highlight ? "border-forest-700 bg-forest-700 text-cream" : "border-forest-100 bg-white"}`}
            >
              <h3 className={`font-semibold mb-1 ${p.highlight ? "text-cream" : "text-ink"}`}>{p.name}</h3>
              <p className={`text-3xl font-bold mb-1 ${p.highlight ? "text-cream" : "text-forest-700"}`}>{p.price}</p>
              <p className={`text-xs mb-5 ${p.highlight ? "text-cream/70" : "text-ink/50"}`}>{p.note}</p>
              <ul className="space-y-2 text-sm mb-6">
                {p.features.map((f) => (
                  <li key={f} className={p.highlight ? "text-cream/90" : "text-ink/70"}>✓ {f}</li>
                ))}
              </ul>
              <Link
                href="/signup"
                className={`block text-center rounded-lg py-2.5 text-sm font-medium transition ${
                  p.highlight ? "bg-cream text-forest-700 hover:bg-white" : "bg-forest-700 text-white hover:bg-forest-900"
                }`}
              >
                Commencer
              </Link>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-forest-100 py-8">
        <div className="max-w-6xl mx-auto px-6 text-sm text-ink/50">© {new Date().getFullYear()} Myria.</div>
      </footer>
    </div>
  );
}
