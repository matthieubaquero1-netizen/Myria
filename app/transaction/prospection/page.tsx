import ComingSoon from "@/components/ComingSoon";

export default function ProspectionPage() {
  return (
    <ComingSoon
      title="Prospection"
      description="Détection de biens à vendre potentiels (DPE expirés, successions, mutations récentes) et diffusion d'annonces."
      requirement="Nécessite une source de données DPE/mutations (API payante) à chiffrer avant activation."
    />
  );
}
