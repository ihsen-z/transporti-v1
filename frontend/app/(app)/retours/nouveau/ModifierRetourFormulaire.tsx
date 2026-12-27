"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { useVehiclePrefill } from "@/hooks/useVehiclePrefill";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import {
  formulaireDepuisTrajet,
  modificationsDuTrajet,
} from "@/lib/returnTrips/edition";
import {
  updateReturnTrip,
  type ReturnTripDetail,
} from "@/lib/services/returnTrips";
import ReturnTripFields from "./ReturnTripFields";
import ReturnTripSubmitBar from "./ReturnTripSubmitBar";
import {
  capaciteStructuree,
  dateMinimale,
  signalerRefus,
} from "./returnTripSubmitHelpers";

/** Formulaire prérempli, enregistré par PATCH sur le même trajet. */
export default function ModifierRetourFormulaire({
  trajet,
}: {
  trajet: ReturnTripDetail;
}) {
  const { t: allT } = useAppI18n();
  const textes = allT.ecrans.retours;
  const router = useRouter();
  const { showToast } = useToast();
  // Le profil sert aux raccourcis « tout le camion / la moitié », jamais à
  // remplacer ce que le trajet publié annonce déjà.
  const { vehicule } = useVehiclePrefill();

  const [initial] = useState(() => formulaireDepuisTrajet(trajet));
  const [form, setForm] = useState(initial);
  const [instantBooking, setInstantBooking] = useState(trajet.instant_booking);
  const [partCapacite, setPartCapacite] = useState<"tout" | "moitie" | null>(
    null,
  );
  const [enregistrement, setEnregistrement] = useState(false);

  const complet =
    form.pickup_governorate !== "" &&
    form.dropoff_governorate !== "" &&
    form.scheduled_time !== "" &&
    form.pickup_governorate !== form.dropoff_governorate;
  const champs = complet
    ? modificationsDuTrajet(
        initial,
        form,
        { part: partCapacite, ...capaciteStructuree(partCapacite, vehicule) },
        { avant: trajet.instant_booking, apres: instantBooking },
      )
    : {};
  const modifie = Object.keys(champs).length > 0;

  const enregistrer = async () => {
    if (!modifie || enregistrement) return;
    setEnregistrement(true);
    try {
      const resultat = await updateReturnTrip(trajet.id, champs);
      showToast(
        "success",
        resultat.closed_requests
          ? textes.modifieDemandesFermees
          : textes.modifie,
      );
      router.push("/retours");
    } catch (e) {
      signalerRefus(e, textes.modifierEchec, allT.common.kycLink, showToast);
      setEnregistrement(false);
    }
  };

  return (
    <>
      <div className="bg-surface rounded-card shadow-card overflow-hidden">
        <ReturnTripFields
          t={allT.returnTrip}
          form={form}
          update={(champ, valeur) =>
            setForm((prec) => ({ ...prec, [champ]: valeur }))
          }
          minDate={dateMinimale()}
          vehicule={vehicule}
          partCapacite={partCapacite}
          setPartCapacite={setPartCapacite}
          instantBooking={instantBooking}
          setInstantBooking={setInstantBooking}
        />
      </div>

      <ReturnTripSubmitBar
        t={allT.returnTrip}
        handleSubmit={enregistrer}
        canSubmit={modifie}
        submitting={enregistrement}
        libelle={textes.modifierEnregistrer}
        libelleEnCours={textes.modifierEnCours}
        retour="/retours"
      />
      {complet && !modifie && (
        <p className="mt-4 text-xs text-neutral-500 text-end">
          {textes.modifierRien}
        </p>
      )}
    </>
  );
}
