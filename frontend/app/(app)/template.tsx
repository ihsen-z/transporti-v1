/* -------------------------------------------------------------------------- */
/*  Fondu au changement de page                                               */
/*                                                                            */
/*  Contrairement à un `layout`, un `template` est recréé à chaque            */
/*  navigation : l'animation d'entrée rejoue donc sur chaque écran. L'en-tête */
/*  et la navigation, eux, vivent dans le layout et ne bougent pas.           */
/*                                                                            */
/*  Le fondu ne joue que sur l'opacité (classe `.page-enter` de globals.css) : */
/*  un `transform` ici décrocherait les barres fixes des écrans.              */
/* -------------------------------------------------------------------------- */
export default function AppTemplate({
  children,
}: {
  children: React.ReactNode;
}): JSX.Element {
  return <div className="page-enter">{children}</div>;
}
