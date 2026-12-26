import type { MetadataRoute } from "next";
import { config } from "@/lib/config";

type Frequence = NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;

/**
 * Pages publiques uniquement : celles qu'on peut lire sans compte. Tout le
 * reste vit derrière la connexion et est fermé dans robots.ts.
 */
const PAGES_PUBLIQUES: {
  chemin: string;
  priorite: number;
  frequence: Frequence;
}[] = [
  { chemin: "/", priorite: 1, frequence: "weekly" },
  { chemin: "/devenir-transporteur", priorite: 0.9, frequence: "monthly" },
  { chemin: "/confiance", priorite: 0.8, frequence: "monthly" },
  { chemin: "/aide", priorite: 0.7, frequence: "monthly" },
  { chemin: "/register", priorite: 0.6, frequence: "yearly" },
  { chemin: "/login", priorite: 0.5, frequence: "yearly" },
  { chemin: "/conditions", priorite: 0.3, frequence: "yearly" },
  { chemin: "/confidentialite", priorite: 0.3, frequence: "yearly" },
];

/** Sert /sitemap.xml. */
export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES_PUBLIQUES.map(({ chemin, priorite, frequence }) => ({
    url: `${config.SITE_URL}${chemin === "/" ? "" : chemin}`,
    changeFrequency: frequence,
    priority: priorite,
  }));
}
