import {
  test,
  expect,
  seConnecter,
  CORRIDOR,
  garantirTrajetsRetourPublies,
  libererDemandesDuClient,
  libererMissionsApparieesDuTransporteur,
  lireReglages,
  preparerContrePropositionEnAttente,
  preparerDemandesEnAttente,
} from "./fixtures/backend";

/**
 * PARCOURS TÉLÉPHONE — les mêmes gestes, à la taille d'un téléphone.
 *
 * Le menu du bas n'existe que sous 1024 px. Il recouvrait les boutons des
 * fenêtres : « Envoyer la demande » ne répondait pas, et aucun test ne le
 * voyait, tous tournant à la taille d'un ordinateur. `click()` échoue si un
 * autre élément reçoit l'appui : c'est exactement ce qu'on veut vérifier.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.describe("Parcours au téléphone", () => {
  test("le client envoie sa demande", async ({ page, request }) => {
    await libererDemandesDuClient(request);
    await garantirTrajetsRetourPublies(
      request,
      CORRIDOR.depart,
      CORRIDOR.arrivee,
      2,
    );
    await seConnecter(page, "client");
    await page.goto("/recherche");
    await page.getByTestId("recherche-depart").selectOption(CORRIDOR.depart);
    await page.getByTestId("recherche-arrivee").selectOption(CORRIDOR.arrivee);
    await page
      .getByTestId("recherche-trajet")
      .first()
      .getByTestId("job-card-ouvrir")
      .click();
    await page.getByTestId("trajet-envoyer-demande").click();
    await page.getByTestId("demande-marchandise").fill("Frigo");
    await page.getByTestId("demande-prix").fill("85");
    await page.getByTestId("demande-submit").click({ timeout: 5_000 });

    await expect(page.getByTestId("demande-confirmation")).toBeVisible({
      timeout: 15_000,
    });
  });

  test("le transporteur envoie une contre-proposition", async ({
    page,
    request,
  }) => {
    await preparerDemandesEnAttente(request, 1);
    await seConnecter(page, "transporteur");
    await page.goto("/demandes-recues");
    await page.getByTestId("demande-recue-contre-proposer").first().click();
    await page.getByTestId("contre-proposition-prix").fill("95");
    await page
      .getByTestId("contre-proposition-submit")
      .click({ timeout: 5_000 });
    await expect(page.getByTestId("toast-success")).toBeVisible({
      timeout: 15_000,
    });
  });

  test("après l'accord, chacun sait quoi faire et qui appeler", async ({
    page,
    request,
  }) => {
    test.skip(
      (await lireReglages(request)).paiementEnLigne,
      "parcours en espèces : à jouer avec PAYMENT_GATEWAY=DISABLED",
    );
    await libererMissionsApparieesDuTransporteur(
      request,
      CORRIDOR.depart,
      CORRIDOR.arrivee,
    );
    const trajet = await preparerContrePropositionEnAttente(request);
    expect(
      trajet,
      "un trajet doit porter la contre-proposition",
    ).not.toBeNull();

    await seConnecter(page, "client");
    await page.goto(`/trajets/${trajet}`);
    await page.getByTestId("contre-offre-accepter").click({ timeout: 15_000 });

    // Le prix, le téléphone, le code et la suite : rien de cela n'apparaissait
    // entre l'accord et le départ du camion.
    const transporteur = page.getByTestId("mission-transporter");
    await expect(transporteur).toContainText("95", { timeout: 15_000 });
    await expect(page.getByTestId("mission-call-transporter")).toHaveAttribute(
      "href",
      /^tel:\+?\d{8,}$/,
    );
    await expect(page.getByTestId("mission-delivery-pin")).toContainText(
      /\d{4}/,
    );
    await expect(page.getByTestId("mission-matched")).toContainText(/espèces/i);

    await seConnecter(page, "transporteur");
    await page.goto(`/trajets/${trajet}`);
    await expect(page.getByTestId("mission-call-client")).toHaveAttribute(
      "href",
      /^tel:\+?\d{8,}$/,
    );
    await expect(page.getByTestId("mission-delivery-pin")).toHaveCount(0);
  });
});
