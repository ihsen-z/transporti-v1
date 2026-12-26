import type { MetadataRoute } from "next";
import { config } from "@/lib/config";

/**
 * Espace connecté et écrans techniques : rien à montrer à un moteur de
 * recherche (ils affichent un écran d'attente tant qu'on n'est pas connecté).
 * Chaque entrée vaut pour tout ce qui commence par elle.
 */
const CHEMINS_PRIVES = [
  "/admin",
  "/dashboard",
  "/compte",
  "/demandes",
  "/documents",
  "/favoris",
  "/help",
  "/jobs",
  "/litiges",
  "/mes-avis",
  "/mes-offres",
  "/messages",
  "/notifications",
  "/performance",
  "/portefeuille",
  "/profile",
  "/recherche",
  "/reservation",
  "/retours",
  "/trajets",
  "/transporteur/",
  "/select-role",
  "/reset-password",
  "/access-denied",
];

/** Sert /robots.txt : pages publiques ouvertes, espace connecté fermé. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: CHEMINS_PRIVES,
    },
    sitemap: `${config.SITE_URL}/sitemap.xml`,
  };
}
