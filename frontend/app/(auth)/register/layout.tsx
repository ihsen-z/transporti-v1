import type { Metadata } from "next";
import { fr } from "@/lib/i18n/locales/fr";

/**
 * Titre et description de la page « Inscription » pour les moteurs de recherche.
 *
 * La page est `"use client"` et ne peut pas exporter `metadata` : ce layout
 * serveur le fait pour elle (même montage que `app/confiance/layout.tsx`).
 * Les textes viennent du dictionnaire français, langue du HTML servi.
 */
export const metadata: Metadata = {
  title: fr.seo.register.title,
  description: fr.seo.register.description,
};

export default function RegisterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
