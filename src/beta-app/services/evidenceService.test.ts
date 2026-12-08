import { Transaction } from "kysely";
import { describe, expect, it } from "vitest";

import { db } from "../database/client.js";
import { Database } from "../database/types.js";
import {
  addUserAsContactInTransaction,
  ContactScope,
  getContactState,
  getOrganisationForUser,
  removeUserAsContactInTransaction,
  userHasContactForAggregation,
  userHasContactForDeviceTypeAndSupplier,
} from "./evidenceService.js";

// These run against the fake data, where the seed user (1) is at Barts (3)
// and a contact on Heart Pro and on Praxis & Co's total knees as a whole
const seedUserId = 1;
const barts = 3;

const aorta = 13455;
const heartRateMonitor = 35198;
const heartPro: ContactScope = {
  aggregationId: 7,
  gmdnCode: heartRateMonitor,
  manufacturerId: aorta,
};
const pacemaker: ContactScope = {
  aggregationId: 9,
  gmdnCode: heartRateMonitor,
  manufacturerId: aorta,
};
const aortaHeartRateMonitors: ContactScope = {
  aggregationId: null,
  gmdnCode: heartRateMonitor,
  manufacturerId: aorta,
};
// Barts' only evidence here, its business case, is on 6 other devices too
const insuFlowPro: ContactScope = {
  aggregationId: 10,
  gmdnCode: 35839,
  manufacturerId: 95632,
};
const praxisTotalKnees: ContactScope = {
  aggregationId: null,
  gmdnCode: 33665,
  manufacturerId: 91326,
};

const rollback = new Error("Roll back");

// Runs the test in a transaction that's always rolled back, so it changes
// nothing
const inRolledBackTransaction = async (
  test: (trx: Transaction<Database>) => Promise<void>,
) => {
  try {
    await db.transaction().execute(async (trx) => {
      await test(trx);
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) {
      throw error;
    }
  }
};

// A user at Barts with no contact
const createUser = async (trx: Transaction<Database>) => {
  const user = await trx
    .withSchema("app")
    .insertInto("users")
    .values({
      givenName: "Ada",
      lastName: "Example",
      modifiedAt: new Date(),
      oidcSubject: "ada-example",
      passwordHash: "",
      username: "ada.example@nhs.net",
    })
    .returning("id")
    .executeTakeFirstOrThrow();

  await trx
    .withSchema("app")
    .insertInto("organisation_user")
    .values({ organisationId: barts, userId: user.id })
    .execute();

  return user.id;
};

// The evidence the user is a contact on, with where it's linked
const getUsersEvidence = async (trx: Transaction<Database>, userId: number) =>
  await trx
    .withSchema("app")
    .selectFrom("contacts as c")
    .innerJoin("evidence_contacts as ec", "ec.contactId", "c.contactId")
    .innerJoin("evidence as e", "e.evidenceId", "ec.evidenceId")
    .innerJoin("aggregation_evidence as ae", "ae.evidenceId", "e.evidenceId")
    .select([
      "e.evidenceId",
      "e.organisationId",
      "e.typeOfEvidenceId",
      "ae.aggregationId",
      "ae.gmdnCode",
      "ae.manufacturerId",
    ])
    .where("c.userId", "=", userId)
    .orderBy("e.evidenceId")
    .execute();

const evidenceExists = async (trx: Transaction<Database>, evidenceId: number) =>
  (await trx
    .withSchema("app")
    .selectFrom("evidence")
    .select("evidenceId")
    .where("evidenceId", "=", evidenceId)
    .executeTakeFirst()) !== undefined;

const countEvidence = async (trx: Transaction<Database>) =>
  Number(
    (
      await trx
        .withSchema("app")
        .selectFrom("evidence")
        .select((eb) => eb.fn.countAll<string>().as("count"))
        .executeTakeFirstOrThrow()
    ).count,
  );

describe("Evidence service", () => {
  describe("userHasContactForAggregation", () => {
    it("finds the user on a branded device's evidence", async () => {
      expect(await userHasContactForAggregation(seedUserId, 7)).toBe(true);
      expect(await userHasContactForAggregation(seedUserId, 9)).toBe(false);
    });
  });

  describe("userHasContactForDeviceTypeAndSupplier", () => {
    it("only counts evidence added at Supplier + Device Type level", async () => {
      expect(
        await userHasContactForDeviceTypeAndSupplier(seedUserId, 33665, 91326),
      ).toBe(true);
      // They're a contact on Heart Pro, which is 1 of these devices
      expect(
        await userHasContactForDeviceTypeAndSupplier(
          seedUserId,
          heartRateMonitor,
          aorta,
        ),
      ).toBe(false);
    });
  });

  describe("getOrganisationForUser", () => {
    it("finds the user's trust", async () => {
      expect(await getOrganisationForUser(seedUserId)).toEqual({
        organisationId: barts,
        organisationName: "Barts Health NHS Trust",
      });
    });

    it("errors for a user with no organisation", async () => {
      await expect(getOrganisationForUser(0)).rejects.toThrow(
        "User 0 has no organisation",
      );
    });
  });

  describe("getContactState", () => {
    it("uses the user's contact and trust", async () => {
      expect(await getContactState(seedUserId, heartPro)).toEqual({
        contact: {
          email: "test@example.com",
          givenName: "Johnny",
          surname: "Test",
        },
        isContact: true,
        organisation: {
          organisationId: barts,
          organisationName: "Barts Health NHS Trust",
        },
      });
    });

    it("says whether the user is a contact in the scope", async () => {
      expect((await getContactState(seedUserId, pacemaker)).isContact).toBe(
        false,
      );
      expect(
        (await getContactState(seedUserId, praxisTotalKnees)).isContact,
      ).toBe(true);
    });
  });

  describe("addUserAsContactInTransaction", () => {
    it("makes a contact from the user's account and a card for their trust", async () => {
      await inRolledBackTransaction(async (trx) => {
        const userId = await createUser(trx);

        expect(
          await addUserAsContactInTransaction(trx, userId, barts, pacemaker),
        ).toBe(true);

        const contact = await trx
          .withSchema("app")
          .selectFrom("contacts")
          .select(["givenName", "surname", "email", "role", "phoneNo"])
          .where("userId", "=", userId)
          .execute();
        expect(contact).toEqual([
          {
            email: "ada.example@nhs.net",
            givenName: "Ada",
            phoneNo: null,
            role: "TODO",
            surname: "Example",
          },
        ]);
        expect(await getUsersEvidence(trx, userId)).toEqual([
          {
            ...pacemaker,
            evidenceId: expect.any(Number) as number,
            organisationId: barts,
            typeOfEvidenceId: 8,
          },
        ]);
      });
    });

    it("adds the user to their trust's card for the device", async () => {
      await inRolledBackTransaction(async (trx) => {
        const userId = await createUser(trx);
        const evidenceBefore = await countEvidence(trx);

        await addUserAsContactInTransaction(trx, userId, barts, heartPro);

        // Barts' card for Heart Pro alone, rather than its business case
        expect(await getUsersEvidence(trx, userId)).toEqual([
          expect.objectContaining({ aggregationId: 7, evidenceId: 20001 }),
        ]);
        expect(await countEvidence(trx)).toBe(evidenceBefore);
      });
    });

    it("makes a new card rather than use one linked to other devices", async () => {
      await inRolledBackTransaction(async (trx) => {
        const userId = await createUser(trx);

        await addUserAsContactInTransaction(trx, userId, barts, insuFlowPro);

        const evidence = await getUsersEvidence(trx, userId);
        expect(evidence).toEqual([expect.objectContaining(insuFlowPro)]);
        expect(evidence[0].evidenceId).not.toBe(9123);
      });
    });

    it("adds the user to their trust's card for the Supplier + Device Type", async () => {
      await inRolledBackTransaction(async (trx) => {
        const userId = await createUser(trx);

        await addUserAsContactInTransaction(
          trx,
          userId,
          barts,
          praxisTotalKnees,
        );

        expect(await getUsersEvidence(trx, userId)).toEqual([
          expect.objectContaining({ ...praxisTotalKnees, evidenceId: 20002 }),
        ]);
      });
    });

    it("makes a card at Supplier + Device Type level with no aggregation", async () => {
      await inRolledBackTransaction(async (trx) => {
        const userId = await createUser(trx);

        await addUserAsContactInTransaction(
          trx,
          userId,
          barts,
          aortaHeartRateMonitors,
        );

        expect(await getUsersEvidence(trx, userId)).toEqual([
          expect.objectContaining(aortaHeartRateMonitors),
        ]);
      });
    });

    it("uses the user's contact if they have one", async () => {
      await inRolledBackTransaction(async (trx) => {
        await addUserAsContactInTransaction(trx, seedUserId, barts, pacemaker);

        const contacts = await trx
          .withSchema("app")
          .selectFrom("contacts")
          .select("contactId")
          .where("userId", "=", seedUserId)
          .execute();
        expect(contacts).toEqual([{ contactId: 11 }]);
        expect(await getUsersEvidence(trx, seedUserId)).toContainEqual(
          expect.objectContaining({ aggregationId: 9 }),
        );
      });
    });

    it("changes nothing if the user is already a contact there", async () => {
      await inRolledBackTransaction(async (trx) => {
        const evidenceBefore = await getUsersEvidence(trx, seedUserId);

        expect(
          await addUserAsContactInTransaction(trx, seedUserId, barts, heartPro),
        ).toBe(false);
        expect(
          await addUserAsContactInTransaction(
            trx,
            seedUserId,
            barts,
            praxisTotalKnees,
          ),
        ).toBe(false);
        expect(await getUsersEvidence(trx, seedUserId)).toEqual(evidenceBefore);
      });
    });
  });

  describe("removeUserAsContactInTransaction", () => {
    it("takes the user off their card, deleting it once there's nothing on it", async () => {
      await inRolledBackTransaction(async (trx) => {
        expect(
          await removeUserAsContactInTransaction(trx, seedUserId, heartPro),
        ).toBe(true);

        expect(await getUsersEvidence(trx, seedUserId)).not.toContainEqual(
          expect.objectContaining({ aggregationId: 7 }),
        );
        // Barts' card for Heart Pro alone. Its business case stays.
        expect(await evidenceExists(trx, 20001)).toBe(false);
        expect(await evidenceExists(trx, 9123)).toBe(true);
        // Their contact is kept for next time
        const contact = await trx
          .withSchema("app")
          .selectFrom("contacts")
          .select("contactId")
          .where("userId", "=", seedUserId)
          .executeTakeFirst();
        expect(contact).toEqual({ contactId: 11 });
      });
    });

    it("keeps a card with someone else still on it", async () => {
      await inRolledBackTransaction(async (trx) => {
        const userId = await createUser(trx);
        await addUserAsContactInTransaction(trx, userId, barts, heartPro);

        await removeUserAsContactInTransaction(trx, userId, heartPro);

        expect(await getUsersEvidence(trx, userId)).toEqual([]);
        expect(await getUsersEvidence(trx, seedUserId)).toContainEqual(
          expect.objectContaining({ aggregationId: 7, evidenceId: 20001 }),
        );
      });
    });

    it("takes the user off their card for the Supplier + Device Type", async () => {
      await inRolledBackTransaction(async (trx) => {
        await removeUserAsContactInTransaction(
          trx,
          seedUserId,
          praxisTotalKnees,
        );

        expect(await getUsersEvidence(trx, seedUserId)).not.toContainEqual(
          expect.objectContaining({ evidenceId: 20002 }),
        );
        expect(await evidenceExists(trx, 20002)).toBe(false);
      });
    });

    it("lets the user add themselves again", async () => {
      await inRolledBackTransaction(async (trx) => {
        const userId = await createUser(trx);
        await addUserAsContactInTransaction(trx, userId, barts, pacemaker);
        await removeUserAsContactInTransaction(trx, userId, pacemaker);

        expect(
          await addUserAsContactInTransaction(trx, userId, barts, pacemaker),
        ).toBe(true);
      });
    });

    it("changes nothing if the user isn't a contact there", async () => {
      await inRolledBackTransaction(async (trx) => {
        const evidenceBefore = await countEvidence(trx);
        const usersEvidenceBefore = await getUsersEvidence(trx, seedUserId);

        expect(
          await removeUserAsContactInTransaction(trx, seedUserId, pacemaker),
        ).toBe(false);
        expect(
          await removeUserAsContactInTransaction(
            trx,
            seedUserId,
            aortaHeartRateMonitors,
          ),
        ).toBe(false);
        expect(await countEvidence(trx)).toBe(evidenceBefore);
        expect(await getUsersEvidence(trx, seedUserId)).toEqual(
          usersEvidenceBefore,
        );
      });
    });
  });
});
