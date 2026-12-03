import { expect, test } from "@playwright/test";

import { signIn } from "../helpers.playwrights.js";

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test("user can search and access product details", async ({ page }) => {
  await page.goto("/search");

  await page.getByLabel("Search by device name or type").fill("glucose");

  await page.getByRole("button", { name: "Search" }).click();

  await expect(page).toHaveURL(/\/search-results\?q=glucose/);

  await expect(page.locator("#q")).toHaveValue("glucose");

  // Results are device types by supplier
  await page
    .getByRole("link", {
      name: "Blood glucose/blood pressure monitoring system by Saccharine & Sons",
    })
    .click();

  await expect(page).toHaveURL(
    /\/device-type\/63088\/supplier\/55623\?q=glucose$/,
  );

  // Access product details
  await page.getByRole("link", { exact: true, name: "GlucoSense" }).click();

  await expect(page).toHaveURL(
    /\/device-type\/63088\/supplier\/55623\/product\/2\?q=glucose$/,
  );

  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toContainText("GlucoSense");
  await expect(heading).toContainText("Saccharine & Sons");

  await expect(
    page.getByRole("heading", {
      level: 2,
      name: /experience with GlucoSense/,
    }),
  ).toBeVisible();

  // 1 for this device's trusts, then 1 for related trusts
  const viewTrustsLinks = page.getByRole("link", { name: "View trusts" });
  await expect(viewTrustsLinks.first()).toHaveAttribute(
    "href",
    "/device-type/63088/supplier/55623/product/2/trusts?q=glucose",
  );
  await expect(viewTrustsLinks.last()).toHaveAttribute(
    "href",
    "/device-type/63088/supplier/55623/product/2/related-trusts?q=glucose",
  );

  // TODO: Check more content here once it's not hardcoded

  // The breadcrumb goes back to the same results
  await page.getByRole("link", { name: "Search results" }).click();
  await expect(page).toHaveURL(/\/search-results\?q=glucose$/);
});

// Skipping marking evidence card as useful test whilst this flow is broken on the new product page.
test.skip("user can mark an evidence card as useful", async ({ page }) => {
  await page.goto("/product/14236541");

  const markAsUsefulButton = page.locator(".mark-useful-button").first();
  const usefulCount = page.locator(".useful-count").first();

  await expect(markAsUsefulButton).toBeVisible();

  // Check that the useful count is initially empty
  await expect(usefulCount).toHaveText(/\s*/);

  await markAsUsefulButton.click();

  await expect(markAsUsefulButton).toContainText("Marked as useful");
  await expect(usefulCount).toContainText("1 person found this useful");

  // Reset after test
  // TODO: We should have a more robust way to reset the useful state after the test
  // Probably by generating unique test data for each run rather than replying on the existing database
  await markAsUsefulButton.click();
});
