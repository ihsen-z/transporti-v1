import { Truck } from "lucide-react";

interface Props {
  /** Place du camion, de 0 (départ) à 1 (arrivée). */
  fraction: number;
  depart: string;
  arrivee: string;
  /** Phrase lue à la place du dessin. */
  libelle: string;
}

/**
 * Le trajet en une ligne : un rail, sa partie parcourue, un camion.
 *
 * Le camion ne bouge que lorsqu'une nouvelle position arrive, une fois,
 * jusqu'à sa nouvelle place (`--dur-trajet`). Aucune boucle. Seul `transform`
 * est animé ; `--sens` inverse le déplacement en arabe ; « moins
 * d'animations » le rend instantané (règle globale de globals.css).
 */
export function RouteProgress({ fraction, depart, arrivee, libelle }: Props) {
  const pourcent = Math.round(fraction * 100);
  return (
    <div
      role="progressbar"
      aria-label={libelle}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pourcent}
      data-testid="position-route"
    >
      {/* `overflow-hidden` : la piste translatée du camion dépasse du cadre ;
          sans ce masque, la page entière défilait à l'horizontale. */}
      <div className="relative h-9 overflow-hidden">
        {/* Rail : la partie parcourue est un rail plein qu'on fait glisser. */}
        <div className="absolute inset-x-[18px] top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-neutral-200">
          <div
            className="trajet-glisse h-full w-full rounded-full bg-brand-600"
            style={{
              transform: `translateX(calc(${pourcent - 100}% * var(--sens, 1)))`,
            }}
          />
        </div>
        <span className="absolute start-3 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-brand-600 bg-white" />
        <span className="absolute end-3 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-neutral-400 bg-white" />
        {/* Le camion parcourt une piste large de (100 % - sa propre taille). */}
        <div
          className="trajet-glisse absolute inset-y-0 start-0 w-[calc(100%-36px)]"
          style={{
            transform: `translateX(calc(${pourcent}% * var(--sens, 1)))`,
          }}
        >
          <span className="absolute start-0 top-0 grid h-9 w-9 place-items-center rounded-full border-2 border-white bg-brand-700 text-white">
            <Truck className="h-[18px] w-[18px] rtl:-scale-x-100" aria-hidden />
          </span>
        </div>
      </div>
      <div
        className="mt-1 flex justify-between gap-3 text-[13px] text-neutral-500"
        aria-hidden
      >
        <span className="truncate">{depart}</span>
        <span className="truncate text-end">{arrivee}</span>
      </div>
    </div>
  );
}
