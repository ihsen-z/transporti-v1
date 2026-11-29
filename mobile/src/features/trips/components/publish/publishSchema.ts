import { z } from 'zod';

import { isAmount, parseAmount } from '@/shared/format/amount';

// Prix : un champ vide dit « requis » (le transporteur n'a rien saisi, ou
// l'estimation n'est pas encore revenue), une saisie illisible dit « invalide ».
// La virgule decimale du pave numerique est acceptee (voir amount.ts).
const prix = z
  .string()
  .refine((v) => v.trim() !== '', 'trips.errors.required')
  .refine((v) => v.trim() === '' || isAmount(v), 'trips.errors.price');

// Schéma de publication d'un retour à vide (TRANSPORTER). Les messages sont des
// CLÉS i18n (traduites au rendu) => schéma statique. Les coordonnées ne sont pas
// saisies : elles proviennent du gouvernorat choisi (findGovernorate).
export const publishSchema = z
  .object({
    jobType: z.enum(['TRANSPORT', 'MOVING']),
    pickupGov: z.string().min(1, 'trips.errors.required'),
    dropoffGov: z.string().min(1, 'trips.errors.required'),
    // Lot 7.3 — les adresses deviennent FACULTATIVES. Un retour a vide se
    // cherche par corridor et non par rue ; les exiger coutait deux entrees
    // clavier sur cinq, alors que l'objectif du pivot est « moins de quatre
    // saisies ». Le gouvernorat, lui, reste requis : c'est lui qui porte le
    // matching. Le serveur les accepte vides depuis la migration 0020.
    pickupAddress: z.string(),
    dropoffAddress: z.string(),
    day: z.string().min(1, 'trips.errors.required'),
    time: z.string().min(1, 'trips.errors.required'),
    priceMin: prix,
    priceMax: prix,
    capacity: z.string(),
    description: z.string(),
    instantBooking: z.boolean(),
  })
  .refine((d) => {
    const min = parseAmount(d.priceMin);
    const max = parseAmount(d.priceMax);
    // Fourchette jugee seulement quand les deux bornes sont lisibles : sinon
    // l'erreur du champ suffit, inutile d'en empiler une seconde.
    return min === null || max === null || max >= min;
  }, {
    message: 'trips.errors.price_range',
    path: ['priceMax'],
  });

export type PublishFormValues = z.infer<typeof publishSchema>;

// Option d'un Select (valeur + libellé localisé).
export interface FormOption {
  value: string;
  label: string;
}
