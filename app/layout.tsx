import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Myria — CRM immobilier gestion, location & transaction",
  description:
    "Myria centralise la gestion locative, la location et la transaction immobilière dans un seul outil clair.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
