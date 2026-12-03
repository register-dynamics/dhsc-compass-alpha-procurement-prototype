import { Kysely, sql } from "kysely";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function down(db: Kysely<any>): Promise<void> {
  // Useful marks go back to being keyed by aggregation and evidence. Marks on
  // evidence linked at Supplier + Device Type level have no aggregation, so
  // they're dropped.
  await db.schema
    .alterTable("app.aggregation_evidence_useful")
    .addColumn("aggregation_id", "integer")
    .addColumn("evidence_id", "integer")
    .execute();

  await sql`
    UPDATE app.aggregation_evidence_useful u
    SET aggregation_id = ae.aggregation_id, evidence_id = ae.evidence_id
    FROM app.aggregation_evidence ae
    WHERE ae.aggregation_evidence_id = u.aggregation_evidence_id
  `.execute(db);

  await db
    .deleteFrom("app.aggregation_evidence_useful")
    .where("aggregation_id", "is", null)
    .execute();

  // Dropping aggregation_evidence_id also drops its foreign key and the
  // primary key, which both include it
  await db.schema
    .alterTable("app.aggregation_evidence_useful")
    .dropColumn("aggregation_evidence_id")
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence_useful")
    .alterColumn("aggregation_id", (col) => col.setNotNull())
    .alterColumn("evidence_id", (col) => col.setNotNull())
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence_useful")
    .addForeignKeyConstraint(
      "product_evidence_useful_evidence_id_fkey",
      ["evidence_id"],
      "app.evidence",
      ["evidence_id"],
    )
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence_useful")
    .addPrimaryKeyConstraint("app_product_evidence_useful_pkey", [
      "aggregation_id",
      "evidence_id",
      "user_id",
    ])
    .execute();

  // Evidence linked at Supplier + Device Type level has no aggregation, so
  // those links are dropped
  await db
    .deleteFrom("app.aggregation_evidence")
    .where("aggregation_id", "is", null)
    .execute();

  // Dropping the columns also drops the primary key, the unique constraint
  // and the check, which include them
  await db.schema
    .alterTable("app.aggregation_evidence")
    .dropColumn("aggregation_evidence_id")
    .dropColumn("manufacturer_id")
    .dropColumn("gmdn_code")
    .execute();

  await db
    .withSchema("app")
    .schema.dropIndex("aggregation_evidence_aggregation_id_idx")
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence")
    .alterColumn("aggregation_id", (col) => col.setNotNull())
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence")
    .addPrimaryKeyConstraint("app_product_evidence_pkey", [
      "aggregation_id",
      "evidence_id",
    ])
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence_useful")
    .renameTo("product_evidence_useful")
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence")
    .renameTo("product_evidence")
    .execute();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function up(db: Kysely<any>): Promise<void> {
  // Evidence can now be added at Supplier + Device Type level as well as to a
  // branded device (an aggregation). Every link records the supplier and
  // device type, so evidence on a branded device can be found from its
  // Supplier + Device Type without going through the external schema, and
  // aggregation_id is only set for evidence added to a branded device.
  await db.schema
    .alterTable("app.product_evidence")
    .renameTo("aggregation_evidence")
    .execute();

  await db.schema
    .alterTable("app.product_evidence_useful")
    .renameTo("aggregation_evidence_useful")
    .execute();

  // aggregation_id can't be in the primary key once it's nullable
  await db.schema
    .alterTable("app.aggregation_evidence")
    .dropConstraint("app_product_evidence_pkey")
    .execute();

  // New primary key that can be used for foreign keys and unique constraints
  await db.schema
    .alterTable("app.aggregation_evidence")
    .addColumn("aggregation_evidence_id", "integer", (col) =>
      col.generatedByDefaultAsIdentity().notNull(),
    )
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence")
    .addPrimaryKeyConstraint("app_aggregation_evidence_pkey", [
      "aggregation_evidence_id",
    ])
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence")
    .addColumn("manufacturer_id", "integer")
    .addColumn("gmdn_code", "integer")
    .execute();

  await sql`
    UPDATE app.aggregation_evidence ae
    SET manufacturer_id = a.manufacturer_id, gmdn_code = dt.gmdn_code
    FROM external.aggregation a
    INNER JOIN external.device_type dt ON dt.device_id = a.device_id
    WHERE a.aggregation_id = ae.aggregation_id
  `.execute(db);

  // Links to an aggregation that no longer exists are dropped, along with any
  // useful marks on them
  await sql`
    DELETE FROM app.aggregation_evidence_useful u
    USING app.aggregation_evidence ae
    WHERE ae.aggregation_id = u.aggregation_id
      AND ae.evidence_id = u.evidence_id
      AND ae.manufacturer_id IS NULL
  `.execute(db);

  await db
    .deleteFrom("app.aggregation_evidence")
    .where("manufacturer_id", "is", null)
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence")
    .alterColumn("manufacturer_id", (col) => col.setNotNull())
    .alterColumn("aggregation_id", (col) => col.dropNotNull())
    .execute();

  // Some device types have no GMDN code. Evidence on their branded devices
  // can't be shown at Supplier + Device Type level, but is kept.
  await db.schema
    .alterTable("app.aggregation_evidence")
    .addCheckConstraint(
      "aggregation_evidence_scope_check",
      sql`aggregation_id IS NOT NULL OR gmdn_code IS NOT NULL`,
    )
    .execute();

  // Evidence is linked at most once to each branded device, and at most once
  // to each Supplier + Device Type without a branded device
  await db.schema
    .alterTable("app.aggregation_evidence")
    .addUniqueConstraint(
      "aggregation_evidence_scope_evidence_key",
      ["manufacturer_id", "gmdn_code", "aggregation_id", "evidence_id"],
      (constraint) => constraint.nullsNotDistinct(),
    )
    .execute();

  // The unique constraint's index covers lookups by supplier and device type
  await db.schema
    .createIndex("aggregation_evidence_aggregation_id_idx")
    .on("app.aggregation_evidence")
    .columns(["aggregation_id", "evidence_id"])
    .execute();

  // Useful marks are now on a link, rather than on an aggregation and
  // evidence, so they work for evidence at either level and a card has the
  // same count on every page it's shown on
  await db.schema
    .alterTable("app.aggregation_evidence_useful")
    .addColumn("aggregation_evidence_id", "integer")
    .execute();

  await sql`
    UPDATE app.aggregation_evidence_useful u
    SET aggregation_evidence_id = ae.aggregation_evidence_id
    FROM app.aggregation_evidence ae
    WHERE ae.aggregation_id = u.aggregation_id
      AND ae.evidence_id = u.evidence_id
  `.execute(db);

  // Marks on evidence that's no longer linked to the aggregation are dropped
  await db
    .deleteFrom("app.aggregation_evidence_useful")
    .where("aggregation_evidence_id", "is", null)
    .execute();

  // Dropping these also drops the evidence_id foreign key and the primary key,
  // which include them
  await db.schema
    .alterTable("app.aggregation_evidence_useful")
    .dropColumn("aggregation_id")
    .dropColumn("evidence_id")
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence_useful")
    .alterColumn("aggregation_evidence_id", (col) => col.setNotNull())
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence_useful")
    .addForeignKeyConstraint(
      "aggregation_evidence_useful_aggregation_evidence_id_fkey",
      ["aggregation_evidence_id"],
      "app.aggregation_evidence",
      ["aggregation_evidence_id"],
      (constraint) => constraint.onDelete("cascade"),
    )
    .execute();

  await db.schema
    .alterTable("app.aggregation_evidence_useful")
    .addPrimaryKeyConstraint("app_aggregation_evidence_useful_pkey", [
      "aggregation_evidence_id",
      "user_id",
    ])
    .execute();
}
