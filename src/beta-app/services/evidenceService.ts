import { sql } from "kysely";

import { db } from "../database/client.js";

export const userHasContactForAggregation = async (
  userId: number,
  aggregationId: number,
): Promise<boolean> => {
  const result = await db
    .withSchema("app")
    .selectFrom("aggregation_evidence as ae")
    .innerJoin("evidence_contacts as ec", "ec.evidenceId", "ae.evidenceId")
    .innerJoin("contacts as c", "c.contactId", "ec.contactId")
    .select(sql<number>`1`.as("exists"))
    .where("ae.aggregationId", "=", aggregationId)
    .where("c.userId", "=", userId)
    .limit(1)
    .executeTakeFirst();

  return result !== undefined;
};

// Only evidence added at Supplier + Device Type level counts, not evidence
// added to one of the supplier's branded devices of that type
export const userHasContactForDeviceTypeAndSupplier = async (
  userId: number,
  deviceTypeId: number,
  supplierId: number,
): Promise<boolean> => {
  const result = await db
    .withSchema("app")
    .selectFrom("aggregation_evidence as ae")
    .innerJoin("evidence_contacts as ec", "ec.evidenceId", "ae.evidenceId")
    .innerJoin("contacts as c", "c.contactId", "ec.contactId")
    .select(sql<number>`1`.as("exists"))
    .where("ae.manufacturerId", "=", supplierId)
    .where("ae.gmdnCode", "=", deviceTypeId)
    .where("ae.aggregationId", "is", null)
    .where("c.userId", "=", userId)
    .limit(1)
    .executeTakeFirst();

  return result !== undefined;
};
