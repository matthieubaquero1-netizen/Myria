import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Myria — CRM immobilier gestion, location & transaction",
  description:
    "Myria centralise la gestion locative, la location et la transaction immobilière dans un seul outil clair.",
};

// Sans ce réglage explicite, certains navigateurs mobiles (Safari iOS) rendent la page
// à une largeur virtuelle de bureau puis la réduisent — tout paraît minuscule et
// l'utilisateur doit zoomer manuellement, ce qui casse toute la mise en page responsive.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
