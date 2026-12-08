import { Kysely, sql, Transaction } from "kysely";

import { db } from "../database/client.js";
import { Database } from "../database/types.js";

// Where a user can add themselves as a contact: a branded device (an
// aggregation), or a supplier's devices of a type as a whole, which has no
// aggregation
export interface ContactScope {
  aggregationId: null | number;
  gmdnCode: number;
  manufacturerId: number;
}

type Executor = Kysely<Database> | Transaction<Database>;

// What's needed to find evidence in a scope. A branded device is found by its
// aggregation alone.
type ScopeFilter =
  | { aggregationId: null; gmdnCode: number; manufacturerId: number }
  | { aggregationId: number };

const toScopeFilter = ({
  aggregationId,
  gmdnCode,
  manufacturerId,
}: ContactScope): ScopeFilter =>
  aggregationId === null
    ? { aggregationId, gmdnCode, manufacturerId }
    : { aggregationId };

const GENERIC_EVIDENCE_TYPE_ID = 8;

// The evidence in the scope the user is a contact on, as each of their
// contacts. Evidence added at Supplier + Device Type level is only found from
// that scope, not from one of the supplier's branded devices of the type.
const getUsersEvidenceInScope = async (
  executor: Executor,
  userId: number,
  filter: ScopeFilter,
) =>
  await executor
    .withSchema("app")
    .selectFrom("aggregation_evidence as ae")
    .innerJoin("evidence_contacts as ec", "ec.evidenceId", "ae.evidenceId")
    .innerJoin("contacts as c", "c.contactId", "ec.contactId")
    .select(["ec.evidenceId", "ec.contactId"])
    .distinct()
    .$call((qb) =>
      filter.aggregationId === null
        ? qb
            .where("ae.manufacturerId", "=", filter.manufacturerId)
            .where("ae.gmdnCode", "=", filter.gmdnCode)
            .where("ae.aggregationId", "is", null)
        : qb.where("ae.aggregationId", "=", filter.aggregationId),
    )
    .where("c.userId", "=", userId)
    .execute();

const userHasContactInScope = async (
  executor: Executor,
  userId: number,
  filter: ScopeFilter,
): Promise<boolean> =>
  (await getUsersEvidenceInScope(executor, userId, filter)).length > 0;

// Holds until the transaction ends, so a double submit can't add or remove
// the user twice
const lockUsersContacts = async (
  trx: Transaction<Database>,
  userId: number,
) => {
  await sql`SELECT pg_advisory_xact_lock(hashtext('user-contacts'), ${userId})`.execute(
    trx,
  );
};

export const userHasContactForAggregation = (
  userId: number,
  aggregationId: number,
): Promise<boolean> => userHasContactInScope(db, userId, { aggregationId });

export const userHasContactForDeviceTypeAndSupplier = (
  userId: number,
  deviceTypeId: number,
  supplierId: number,
): Promise<boolean> =>
  userHasContactInScope(db, userId, {
    aggregationId: null,
    gmdnCode: deviceTypeId,
    manufacturerId: supplierId,
  });

export const getOrganisationForUser = async (userId: number) => {
  const organisation = await db
    .withSchema("app")
    .selectFrom("organisation_user as ou")
    .innerJoin("organisations as o", "o.organisationId", "ou.organisationId")
    .select(["o.organisationId", "o.organisationName"])
    .where("ou.userId", "=", userId)
    .orderBy("ou.createdAt", "asc")
    .orderBy("o.organisationId", "asc")
    .limit(1)
    .executeTakeFirst();

  if (!organisation) {
    throw new Error(`User ${String(userId)} has no organisation`);
  }

  return organisation;
};

const getContactForUser = async (executor: Executor, userId: number) =>
  await executor
    .withSchema("app")
    .selectFrom("contacts")
    .select(["contactId", "givenName", "surname", "email"])
    .where("userId", "=", userId)
    .orderBy("contactId", "asc")
    .limit(1)
    .executeTakeFirst();

// The details the user would be added with: their contact if they have one,
// otherwise their account's, which a contact will be made from
const getContactDetailsForUser = async (userId: number) => {
  const contact = await getContactForUser(db, userId);

  if (contact) {
    const { email, givenName, surname } = contact;
    return { email, givenName, surname };
  }

  const user = await db
    .withSchema("app")
    .selectFrom("users")
    .select(["username", "givenName", "lastName"])
    .where("id", "=", userId)
    .executeTakeFirstOrThrow();

  return {
    email: user.username,
    givenName: user.givenName,
    surname: user.lastName,
  };
};

// For the add and remove contact pages: whether the user is a contact in the
// scope, the details they'd be added with, and the organisation they act for
export const getContactState = async (userId: number, scope: ContactScope) => {
  const [contact, isContact, organisation] = await Promise.all([
    getContactDetailsForUser(userId),
    userHasContactInScope(db, userId, toScopeFilter(scope)),
    getOrganisationForUser(userId),
  ]);

  return { contact, isContact, organisation };
};

const getOrCreateContactId = async (
  trx: Transaction<Database>,
  userId: number,
): Promise<number> => {
  const contact = await getContactForUser(trx, userId);

  if (contact) {
    return contact.contactId;
  }

  const user = await trx
    .withSchema("app")
    .selectFrom("users")
    .select(["username", "givenName", "lastName"])
    .where("id", "=", userId)
    .executeTakeFirstOrThrow();

  const created = await trx
    .withSchema("app")
    .insertInto("contacts")
    .values({
      email: user.username,
      givenName: user.givenName,
      phoneNo: null,
      // TODO: We don't have users' job titles yet
      role: "TODO",
      surname: user.lastName,
      title: null,
      userId,
    })
    .returning("contactId")
    .executeTakeFirstOrThrow();

  return created.contactId;
};

// The organisation's evidence in the scope, if it has any that isn't linked
// anywhere else. Evidence linked to several devices isn't reused, as the
// contact would then be added to all of them.
const findReusableEvidenceId = async (
  trx: Transaction<Database>,
  organisationId: number,
  scope: ContactScope,
): Promise<number | undefined> => {
  const filter = toScopeFilter(scope);

  const evidence = await trx
    .withSchema("app")
    .selectFrom("aggregation_evidence as ae")
    .innerJoin("evidence as e", "e.evidenceId", "ae.evidenceId")
    .select("e.evidenceId")
    .where("e.organisationId", "=", organisationId)
    .$call((qb) =>
      filter.aggregationId === null
        ? qb
            .where("ae.manufacturerId", "=", filter.manufacturerId)
            .where("ae.gmdnCode", "=", filter.gmdnCode)
            .where("ae.aggregationId", "is", null)
        : qb.where("ae.aggregationId", "=", filter.aggregationId),
    )
    .where((eb) =>
      eb.not(
        eb.exists(
          eb
            .selectFrom("aggregation_evidence as other")
            .select(sql<number>`1`.as("exists"))
            .whereRef("other.evidenceId", "=", "ae.evidenceId")
            .whereRef(
              "other.aggregationEvidenceId",
              "!=",
              "ae.aggregationEvidenceId",
            ),
        ),
      ),
    )
    .orderBy("e.evidenceId", "asc")
    .limit(1)
    .executeTakeFirst();

  return evidence?.evidenceId;
};

const createEvidence = async (
  trx: Transaction<Database>,
  organisationId: number,
  scope: ContactScope,
): Promise<number> => {
  const evidence = await trx
    .withSchema("app")
    .insertInto("evidence")
    .values({ organisationId, typeOfEvidenceId: GENERIC_EVIDENCE_TYPE_ID })
    .returning("evidenceId")
    .executeTakeFirstOrThrow();

  await trx
    .withSchema("app")
    .insertInto("aggregation_evidence")
    .values({ ...scope, evidenceId: evidence.evidenceId })
    .execute();

  return evidence.evidenceId;
};

// Adds the user as a contact on their organisation's evidence in the scope,
// making their contact and the evidence if they don't exist yet. Returns
// false, changing nothing, if they're already a contact there.
//
// Takes a transaction so tests can roll it back. Use addUserAsContact.
export const addUserAsContactInTransaction = async (
  trx: Transaction<Database>,
  userId: number,
  organisationId: number,
  scope: ContactScope,
): Promise<boolean> => {
  await lockUsersContacts(trx, userId);

  if (await userHasContactInScope(trx, userId, toScopeFilter(scope))) {
    return false;
  }

  const contactId = await getOrCreateContactId(trx, userId);
  const evidenceId =
    (await findReusableEvidenceId(trx, organisationId, scope)) ??
    (await createEvidence(trx, organisationId, scope));

  await trx
    .withSchema("app")
    .insertInto("evidence_contacts")
    .values({
      contactId,
      discussBusinessCase: false,
      discussEhrIntegration: false,
      discussImplementation: false,
      discussOutcomes: false,
      discussPharmacyIntegration: false,
      discussRealWorldUse: false,
      discussTraining: false,
      evidenceId,
    })
    .execute();

  return true;
};

// Adds the user as a contact for their organisation. See
// addUserAsContactInTransaction.
export const addUserAsContact = async (
  userId: number,
  scope: ContactScope,
): Promise<boolean> => {
  const { organisationId } = await getOrganisationForUser(userId);

  return await db
    .transaction()
    .execute((trx) =>
      addUserAsContactInTransaction(trx, userId, organisationId, scope),
    );
};

// Takes the user off the evidence they're a contact on in the scope, keeping
// their contact for next time. Evidence that leaves with nothing on it, as
// addUserAsContact makes, is deleted, so their trust is no longer counted for
// it. Returns false, changing nothing, if they're not a contact there.
//
// Evidence can be linked to more than 1 device, and the user comes off it
// for all of them.
//
// Takes a transaction so tests can roll it back. Use removeUserAsContact.
export const removeUserAsContactInTransaction = async (
  trx: Transaction<Database>,
  userId: number,
  scope: ContactScope,
): Promise<boolean> => {
  await lockUsersContacts(trx, userId);

  const links = await getUsersEvidenceInScope(
    trx,
    userId,
    toScopeFilter(scope),
  );

  if (links.length === 0) {
    return false;
  }

  const evidenceIds = [...new Set(links.map(({ evidenceId }) => evidenceId))];

  await trx
    .withSchema("app")
    .deleteFrom("evidence_contacts")
    .where("evidenceId", "in", evidenceIds)
    .where("contactId", "in", [
      ...new Set(links.map(({ contactId }) => contactId)),
    ])
    .execute();

  const emptyEvidenceIds = (
    await trx
      .withSchema("app")
      .selectFrom("evidence as e")
      .select("e.evidenceId")
      .where("e.evidenceId", "in", evidenceIds)
      .where("e.typeOfEvidenceId", "=", GENERIC_EVIDENCE_TYPE_ID)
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

  if (emptyEvidenceIds.length > 0) {
    // Its useful marks go with its links
    await trx
      .withSchema("app")
      .deleteFrom("aggregation_evidence")
      .where("evidenceId", "in", emptyEvidenceIds)
      .execute();
    await trx
      .withSchema("app")
      .deleteFrom("evidence")
      .where("evidenceId", "in", emptyEvidenceIds)
      .execute();
  }

  return true;
};

export const removeUserAsContact = (
  userId: number,
  scope: ContactScope,
): Promise<boolean> =>
  db
    .transaction()
    .execute((trx) => removeUserAsContactInTransaction(trx, userId, scope));
