// Runtime configuration for Transporti V1
// Production — real API data only

/**
 * Première adresse valide parmi les candidates, sans barre finale. Une valeur
 * mal saisie est ignorée : elle ferait échouer la construction du site.
 */
function premiereAdresseValide(candidates: (string | undefined)[]): string {
  for (const candidate of candidates) {
    if (candidate && /^https?:\/\/[^\s/]+/.test(candidate)) {
      return candidate.replace(/\/+$/, "");
    }
  }
  return "http://localhost:3000";
}

export const config = {
  API_BASE_URL:
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === "production"
      ? "https://transporti-v1.onrender.com"
      : "http://localhost:8000"),

  /**
   * Adresse publique du site, sans barre finale : sert au plan du site, au
   * robots.txt et aux aperçus de partage. À poser avec NEXT_PUBLIC_SITE_URL.
   * À défaut, on prend l'adresse que l'hébergeur fournit à la construction
   * (URL chez Netlify, RENDER_EXTERNAL_URL chez Render) ; ces deux-là ne sont
   * lues que côté serveur, ce qui suffit : le navigateur ne s'en sert pas.
   */
  SITE_URL: premiereAdresseValide([
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.URL,
    process.env.RENDER_EXTERNAL_URL,
  ]),

  /**
   * API request timeout in milliseconds.
   * 60 s : l'instance Render gratuite met 30 à 60 s à se réveiller, et la
   * première requête échouait par abandon avec l'ancien délai de 10 s.
   */
  API_TIMEOUT: Number(process.env.NEXT_PUBLIC_API_TIMEOUT) || 60000,
};
