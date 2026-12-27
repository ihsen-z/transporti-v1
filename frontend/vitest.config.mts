import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Tests unitaires des modules purs de `lib/` (`npm run test:unit`).
 *
 * Vitest 4 et non 5 : la version 5 exige Node 22.12, et la CI tourne en
 * Node 20. À monter en même temps que la version de Node de la CI.
 */
export default defineConfig({
  resolve: {
    // Même alias que `paths` dans tsconfig.json : « @/ » = racine du site.
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    // Modules sans DOM : pas besoin de jsdom.
    environment: "node",
    // Seulement `*.test.ts` sous lib/. Les `*.spec.ts` de e2e/ sont à
    // Playwright : Vitest ne doit pas les ramasser.
    include: ["lib/**/*.test.ts"],
    exclude: ["**/node_modules/**", "e2e/**", ".next/**"],
  },
});
