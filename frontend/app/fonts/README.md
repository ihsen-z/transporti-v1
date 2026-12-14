# Polices embarquées

Les polices sont servies depuis le dépôt, pas depuis Google Fonts : le build
ne dépend ainsi d'aucun service extérieur.

| Fichier                          | Police           | Jeu de caractères | Graisses   | Source                             |
| -------------------------------- | ---------------- | ----------------- | ---------- | ---------------------------------- |
| `inter-latin-wght-normal.woff2`  | Inter (variable) | latin             | 100 à 900  | `@fontsource-variable/inter` 5.3.2 |
| `cairo-arabic-wght-normal.woff2` | Cairo (variable) | arabe             | 200 à 1000 | `@fontsource-variable/cairo` 5.3.1 |

Les deux sont sous licence SIL Open Font License 1.1 (fichiers `LICENSE-*.txt`).
Elles sont déclarées dans `app/layout.tsx` avec `next/font/local`.
