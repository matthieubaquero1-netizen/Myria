import ComingSoon from "@/components/ComingSoon";

export default function IaPage() {
  return (
    <ComingSoon
      title="Votre IA"
      description="Assistant IA : rédaction de relances, résumé des échanges, aide à la décision."
      requirement="Nécessite une clé API (Claude ou OpenAI) et un budget mensuel à valider avant activation."
    />
  );
}
