import type { Metadata } from "next";
import { fr } from "@/lib/i18n/locales/fr";

/**
 * Titre et description de la page « Mot de passe oublié » pour les moteurs de recherche.
 *
 * La page est `"use client"` et ne peut pas exporter `metadata` : ce layout
 * serveur le fait pour elle (même montage que `app/confiance/layout.tsx`).
 * Les textes viennent du dictionnaire français, langue du HTML servi.
 */
export const metadata: Metadata = {
  title: fr.seo.forgotPassword.title,
  description: fr.seo.forgotPassword.description,
};

export default function ForgotPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
