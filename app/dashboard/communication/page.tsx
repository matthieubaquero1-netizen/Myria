import ComingSoon from "@/components/ComingSoon";

export default function CommunicationPage() {
  return (
    <ComingSoon
      title="Communication"
      description="Messages internes, boîte email reliée à votre messagerie professionnelle."
      requirement="Nécessite une connexion email (OAuth Gmail/Outlook) à configurer dans Réglages → Connexion email."
    />
  );
}
