import type { APIRequestContext } from "@playwright/test";
import { test, expect, seConnecter, BACKEND_URL } from "./fixtures/backend";
import { lireSession } from "./fixtures/sessions";

/**
 * PARCOURS — Modifier un trajet publié.
 *
 * « Éditer » ouvrait un formulaire vide dont la validation publiait un SECOND
 * trajet. Le test vérifie donc sur le serveur que le même trajet a changé et
 * qu'aucun autre n'est apparu.
 */

interface TrajetServeur {
  id: number;
  pickup_governorate: string;
  dropoff_governorate: string;
  scheduled_time: string;
  description: string;
}

const enTete = () => ({
  Authorization: `Bearer ${lireSession("transporteur").jetonAcces}`,
});

async function creerTrajet(
  request: APIRequestContext,
  description: string,
): Promise<TrajetServeur> {
  const reponse = await request.post(`${BACKEND_URL}/api/jobs/return-trip/`, {
    headers: enTete(),
    data: {
      job_type: "TRANSPORT",
      pickup_address: "Centre Gabès",
      pickup_governorate: "Gabès",
      dropoff_address: "Centre Sousse",
      dropoff_governorate: "Sousse",
      scheduled_time: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      available_capacity: "Camion — 3000 kg",
      available_capacity_kg: 3000,
      description,
    },
  });
  expect(reponse.status(), await reponse.text()).toBe(201);
  return (await reponse.json()).job;
}

/** Nombre de trajets du transporteur, toutes pages confondues. */
async function compterTrajets(request: APIRequestContext): Promise<number> {
  const reponse = await request.get(
    `${BACKEND_URL}/api/jobs/transporter/?type=owned`,
    { headers: enTete() },
  );
  expect(reponse.ok()).toBe(true);
  const { count } = await reponse.json();
  expect(typeof count).toBe("number");
  return count;
}

test.describe("Modifier un trajet retour publié", () => {
  test("le même trajet change, aucun second trajet n'est publié", async ({
    page,
    request,
  }) => {
    const marque = `edition-${Date.now()}`;
    const trajet = await creerTrajet(request, marque);
    const avant = await compterTrajets(request);

    const publications: string[] = [];
    page.on("request", (r) => {
      if (r.method() === "POST" && r.url().includes("/return-trip/")) {
        publications.push(r.url());
      }
    });

    await seConnecter(page, "transporteur");
    await page.goto("/retours");
    // Le trajet créé à l'instant est le premier de l'inventaire.
    await page.getByTestId("retours-ligne-editer").first().click();
    await expect(page).toHaveURL(new RegExp(`edit=${trajet.id}$`));

    const depart = page.getByTestId("retours-nouveau-depart");
    const note = page.getByTestId("retours-nouveau-note");
    const enregistrer = page.getByTestId("retours-nouveau-submit");
    await expect(depart).toHaveValue("Gabès");
    await expect(page.getByTestId("retours-nouveau-arrivee")).toHaveValue(
      "Sousse",
    );
    await expect(
      page.getByTestId("retours-nouveau-capacite-preciser"),
    ).toHaveValue("3000 kg");
    await expect(note).toHaveValue(marque);
    await expect(enregistrer).toBeDisabled();

    await depart.selectOption("Sfax");
    await note.fill(`${marque} corrigée`);
    await enregistrer.click();
    await expect(page).toHaveURL(/\/retours$/, { timeout: 15_000 });

    const relu: TrajetServeur = await (
      await request.get(`${BACKEND_URL}/api/jobs/${trajet.id}/`, {
        headers: enTete(),
      })
    ).json();
    expect(relu.pickup_governorate).toBe("Sfax");
    expect(relu.description).toBe(`${marque} corrigée`);
    // Ce qui n'a pas été touché reste identique, date comprise.
    expect(relu.dropoff_governorate).toBe("Sousse");
    expect(relu.scheduled_time).toBe(trajet.scheduled_time);

    expect(await compterTrajets(request)).toBe(avant);
    expect(publications).toEqual([]);
  });

  test("un trajet inconnu, retiré ou illisible n'ouvre aucun formulaire", async ({
    page,
    request,
  }) => {
    const retire = await creerTrajet(request, "edition-retiree");
    await request.delete(`${BACKEND_URL}/api/jobs/${retire.id}/return-trip/`, {
      headers: enTete(),
    });

    await seConnecter(page, "transporteur");
    for (const id of ["99999999", String(retire.id), "abc", ""]) {
      await page.goto(`/retours/nouveau?edit=${id}`);
      await expect(
        page.getByTestId("retours-modifier-introuvable"),
      ).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId("retours-nouveau-submit")).toHaveCount(0);
    }
  });

  test("le trajet d'un autre est traité comme introuvable", async ({
    page,
    request,
  }) => {
    const trajet = await creerTrajet(request, "edition-autrui");
    // Le serveur rend le trajet, mais au nom d'un autre propriétaire.
    await page.route(`**/api/jobs/${trajet.id}/`, async (route) => {
      const reponse = await route.fetch();
      const corps = await reponse.json();
      await route.fulfill({
        response: reponse,
        json: { ...corps, owner: { ...corps.owner, id: 99_999_999 } },
      });
    });
    await seConnecter(page, "transporteur");
    await page.goto(`/retours/nouveau?edit=${trajet.id}`);
    await expect(page.getByTestId("retours-modifier-introuvable")).toBeVisible({
      timeout: 15_000,
    });
  });

  test("un trajet déjà réservé n'est plus modifiable", async ({
    page,
    request,
  }) => {
    const trajet = await creerTrajet(request, "edition-reservee");
    await page.route(`**/api/jobs/${trajet.id}/`, async (route) => {
      const reponse = await route.fetch();
      await route.fulfill({
        response: reponse,
        json: { ...(await reponse.json()), status: "MATCHED" },
      });
    });
    await seConnecter(page, "transporteur");
    await page.goto(`/retours/nouveau?edit=${trajet.id}`);
    await expect(page.getByTestId("retours-modifier-verrouille")).toBeVisible({
      timeout: 15_000,
    });
  });
});
