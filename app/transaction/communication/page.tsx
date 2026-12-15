import ComingSoon from "@/components/ComingSoon";

export default function TransactionCommunicationPage() {
  return (
    <ComingSoon
      title="Communication"
      description="Messages internes et boîte email reliée à votre messagerie professionnelle, côté transaction."
      requirement="Nécessite une connexion email (OAuth Gmail/Outlook) à configurer dans Réglages."
    />
  );
}
