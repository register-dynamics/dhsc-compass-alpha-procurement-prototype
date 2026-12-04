import { expect, Locator, Page, test } from "@playwright/test";

import {
  addTestUserAsContact,
  removeTestUserAsContact,
  signIn,
} from "../helpers.playwrights.js";

// The test user is at Barts. Each test that adds them as a contact uses a
// supplier no other test does, as tests run in parallel and the counts
// include the supplier's other devices.

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

const addContactButton = (page: Page) =>
  page.getByRole("button", { name: "Add me as a contact for this device" });

// An "Available trust data" card. Its heading starts with how many trusts it
// counts, so it's found by the rest.
const trustDataCard = (page: Page, experience: string) =>
  page.locator(".nhsuk-card").filter({
    has: page.locator(".nhsuk-card__heading", { hasText: experience }),
  });

const peopleToContact = (card: Locator) =>
  card
    .locator(".nhsuk-summary-list__row", { hasText: "People to contact" })
    .locator(".nhsuk-summary-list__value");

interface Counts {
  people: number;
  trusts: number;
}

const getCounts = async (card: Locator): Promise<Counts> => ({
  people: Number(await peopleToContact(card).innerText()),
  trusts: Number.parseInt(
    await card.locator(".nhsuk-card__heading").innerText(),
    10,
  ),
});

const expectCounts = async (card: Locator, { people, trusts }: Counts) => {
  await expect(card.locator(".nhsuk-card__heading")).toHaveText(
    new RegExp(`^\\s*${String(trusts)} trusts? ha(s|ve) `),
  );
  await expect(peopleToContact(card)).toHaveText(String(people));
};

const plusOne = ({ people, trusts }: Counts): Counts => ({
  people: people + 1,
  trusts: trusts + 1,
});

const confirmDetails = async (page: Page) => {
  const details = page.locator(".nhsuk-summary-list");
  await expect(details).toContainText("Johnny Test");
  await expect(details).toContainText("test@example.com");
  await expect(details).toContainText("Barts Health NHS Trust");

  await page
    .getByRole("button", { name: "Confirm and add me as a contact" })
    .click();
};

test.describe("adding yourself as a contact for a branded device", () => {
  // Barts has no evidence for any of OmegaAM Solutions' devices
  const supplierPath = "/device-type/14035/supplier/65283";
  const productPath = `${supplierPath}/product/6`;
  const scope = { aggregationId: 6, gmdnCode: 14035, manufacturerId: 65283 };

  test.beforeEach(async () => {
    await removeTestUserAsContact(scope);
  });

  test.afterEach(async () => {
    await removeTestUserAsContact(scope);
  });

  test("counts the user on the device and the supplier's devices of its type", async ({
    page,
  }) => {
    await page.goto(supplierPath);
    const supplierCard = trustDataCard(
      page,
      "OmegaAM Solutions Continuous electronic patient thermometer experience",
    );
    const supplierBefore = await getCounts(supplierCard);

    await page.goto(productPath);
    const productCard = trustDataCard(
      page,
      "experience with Thermometer tympanic device",
    );
    const relatedCard = trustDataCard(
      page,
      "experience with OmegaAM Solutions devices in the same or related categories",
    );
    const productBefore = await getCounts(productCard);
    const relatedBefore = await getCounts(relatedCard);

    await addContactButton(page).click();

    await expect(page).toHaveURL(`${productPath}/add-contact`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Add yourself as a contact for Thermometer tympanic device",
    );

    await confirmDetails(page);

    await expect(page).toHaveURL(`${productPath}/add-contact/done`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Thank you",
    );
    await expect(
      page.getByText("Your details now appear on Thermometer tympanic device"),
    ).toBeVisible();

    await page
      .getByRole("link", { name: "Go to your contact details" })
      .click();

    await expect(page).toHaveURL(`${productPath}/trust/3`);
    await expect(
      page.getByRole("heading", { name: "Johnny Test" }),
    ).toBeVisible();

    // Counted on the device's own card, not the related one
    await page.goto(productPath);
    await expect(addContactButton(page)).toHaveCount(0);
    await expectCounts(productCard, plusOne(productBefore));
    await expectCounts(relatedCard, relatedBefore);

    // And on the supplier's card, where they can still add themselves for
    // its devices of the type as a whole
    await page.goto(supplierPath);
    await expectCounts(supplierCard, plusOne(supplierBefore));
    await expect(addContactButton(page)).toBeVisible();

    // The page can't be used again
    await page.goto(`${productPath}/add-contact`);
    await expect(page).toHaveURL(productPath);
  });
});

test.describe("adding yourself as a contact for a supplier's devices of a type", () => {
  // Barts has no evidence for any of Seinar Systems' devices
  const supplierPath = "/device-type/36387/supplier/78546";
  const productPath = `${supplierPath}/product/11`;
  const scope = { aggregationId: null, gmdnCode: 36387, manufacturerId: 78546 };
  const name = "Ophthalmic refractometer by Seinar Systems Ltd";

  test.beforeEach(async () => {
    await removeTestUserAsContact(scope);
  });

  test.afterEach(async () => {
    await removeTestUserAsContact(scope);
  });

  test("counts the user on the supplier's card and its devices' related cards", async ({
    page,
  }) => {
    await page.goto(productPath);
    const productCard = trustDataCard(page, "experience with Opthalmic");
    const relatedCard = trustDataCard(
      page,
      "experience with Seinar Systems Ltd devices in the same or related categories",
    );
    const productBefore = await getCounts(productCard);
    const relatedBefore = await getCounts(relatedCard);

    await page.goto(supplierPath);
    const supplierCard = trustDataCard(
      page,
      "Seinar Systems Ltd Ophthalmic refractometer experience",
    );
    const supplierBefore = await getCounts(supplierCard);

    await addContactButton(page).click();

    await expect(page).toHaveURL(`${supplierPath}/add-contact`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      `Add yourself as a contact for ${name}`,
    );

    await confirmDetails(page);

    await expect(page).toHaveURL(`${supplierPath}/add-contact/done`);
    await expect(
      page.getByText(`Your details now appear on ${name}`),
    ).toBeVisible();

    await page.getByRole("link", { name: `Return to ${name}` }).click();

    // Counted on the supplier's card
    await expect(page).toHaveURL(supplierPath);
    await expect(addContactButton(page)).toHaveCount(0);
    await expectCounts(supplierCard, plusOne(supplierBefore));

    // And on its devices' related cards, not their own, where they can still
    // add themselves for the device
    await page.goto(productPath);
    await expectCounts(productCard, productBefore);
    await expectCounts(relatedCard, plusOne(relatedBefore));
    await expect(addContactButton(page)).toBeVisible();

    // The page can't be used again
    await page.goto(`${supplierPath}/add-contact`);
    await expect(page).toHaveURL(supplierPath);
  });
});

test.describe("removing yourself as a contact for a branded device", () => {
  // Barts has no evidence for any of Beta Healthcare Solutions' devices
  const productPath = "/device-type/14451/supplier/44622/product/12";
  const scope = { aggregationId: 12, gmdnCode: 14451, manufacturerId: 44622 };
  const removedBanner = (page: Page) =>
    page.getByText("You have been removed as a contact for BetaPlex 4000");

  test.beforeEach(async () => {
    await removeTestUserAsContact(scope);
  });

  test.afterEach(async () => {
    await removeTestUserAsContact(scope);
  });

  test("takes the user and their trust's empty card off the device", async ({
    page,
  }) => {
    await page.goto(productPath);
    const productCard = trustDataCard(page, "experience with BetaPlex 4000");
    const before = await getCounts(productCard);

    await addTestUserAsContact(scope);

    await page.goto(`${productPath}/trust/3`);
    await page
      .getByRole("link", { name: "Remove yourself as a contact (Johnny Test)" })
      .click();

    await expect(page).toHaveURL(`${productPath}/remove-contact`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Remove yourself as a contact for BetaPlex 4000",
    );

    await page
      .getByRole("button", { name: "Confirm and remove me as a contact" })
      .click();

    // Barts had nothing else on the device, so isn't counted any more
    await expect(page).toHaveURL(productPath);
    await expect(removedBanner(page)).toBeVisible();
    await expectCounts(productCard, before);
    await expect(addContactButton(page)).toBeVisible();

    // The banner is only shown once
    await page.reload();
    await expect(removedBanner(page)).toHaveCount(0);

    // The page can't be used again
    await page.goto(`${productPath}/remove-contact`);
    await expect(page).toHaveURL(productPath);
  });
});

// In the fake data, the test user is already a contact for these
for (const { level, path } of [
  {
    level: "a branded device",
    path: "/device-type/35198/supplier/13455/product/7", // Heart Pro
  },
  {
    level: "a supplier's devices of a type",
    path: "/device-type/33665/supplier/91326", // Praxis & Co's knees
  },
]) {
  test(`a user who's already a contact for ${level} can't add themselves again`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(addContactButton(page)).toHaveCount(0);

    await page.goto(`${path}/add-contact`);
    await expect(page).toHaveURL(path);
  });
}
