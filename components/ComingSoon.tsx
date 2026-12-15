export default function ComingSoon({
  title,
  description,
  requirement,
}: {
  title: string;
  description: string;
  requirement?: string;
}) {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-white mb-1">{title}</h1>
      <p className="text-white/75 mb-6">{description}</p>
      <div className="glass-card-light rounded-2xl p-8 text-center">
        <span className="inline-block bg-amber-100 text-amber-600 text-xs font-semibold px-3 py-1 rounded-full mb-4">
          BIENTÔT DISPONIBLE
        </span>
        <p className="text-ink/70 text-sm max-w-md mx-auto">
          Ce module n'est pas encore activé. {requirement ? requirement : "Il sera développé dans une prochaine phase du produit."}
        </p>
      </div>
    </div>
  );
}
