import { expect, Page } from "@playwright/test";

import { db } from "../database/client.js";
import { addUserAsContact, ContactScope } from "../services/evidenceService.js";
import { testUser } from "./helpers.js";

// As if the test user had added themselves as a contact in the scope
export async function addTestUserAsContact(scope: ContactScope) {
  const user = await db
    .withSchema("app")
    .selectFrom("users")
    .select("id")
    .where("username", "=", testUser.username)
    .executeTakeFirstOrThrow();

  await addUserAsContact(user.id, scope);
}

// Undoes the test user adding themselves as a contact in the scope: takes
// them off its evidence, then deletes evidence left with no contacts or
// documents, which adding them made. Only use it for a scope where the fake
// data has neither, so it changes nothing else.
export async function removeTestUserAsContact(scope: ContactScope) {
  const evidenceIds = (
    await db
      .withSchema("app")
      .selectFrom("aggregation_evidence")
      .select("evidenceId")
      .$call((qb) =>
        scope.aggregationId === null
          ? qb
              .where("manufacturerId", "=", scope.manufacturerId)
              .where("gmdnCode", "=", scope.gmdnCode)
              .where("aggregationId", "is", null)
          : qb.where("aggregationId", "=", scope.aggregationId),
      )
      .execute()
  ).map(({ evidenceId }) => evidenceId);

  if (evidenceIds.length === 0) {
    return;
  }

  await db
    .withSchema("app")
    .deleteFrom("evidence_contacts")
    .where("evidenceId", "in", evidenceIds)
    .where("contactId", "in", (eb) =>
      eb
        .selectFrom("contacts as c")
        .innerJoin("users as u", "u.id", "c.userId")
        .select("c.contactId")
        .where("u.username", "=", testUser.username),
    )
    .execute();

  const emptyEvidenceIds = (
    await db
      .withSchema("app")
      .selectFrom("evidence as e")
      .select("e.evidenceId")
      .where("e.evidenceId", "in", evidenceIds)
      .where((eb) =>
        eb.and([
          eb.not(
            eb.exists(
              eb
                .selectFrom("evidence_contacts as ec")
                .select("ec.evidenceId")
                .whereRef("ec.evidenceId", "=", "e.evidenceId"),
            ),
          ),
          eb.not(
            eb.exists(
              eb
                .selectFrom("documents as d")
                .select("d.evidenceId")
                .whereRef("d.evidenceId", "=", "e.evidenceId"),
            ),
          ),
        ]),
      )
      .execute()
  ).map(({ evidenceId }) => evidenceId);

  if (emptyEvidenceIds.length === 0) {
    return;
  }

  await db
    .withSchema("app")
    .deleteFrom("aggregation_evidence")
    .where("evidenceId", "in", emptyEvidenceIds)
    .execute();
  await db
    .withSchema("app")
    .deleteFrom("evidence")
    .where("evidenceId", "in", emptyEvidenceIds)
    .execute();
}

export async function signIn(page: Page) {
  await page.goto("/sign-in");

  await page.getByLabel("Email address").fill(testUser.username);
  await page.getByLabel("Password").fill(testUser.password);

  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL("/dashboard");
}
