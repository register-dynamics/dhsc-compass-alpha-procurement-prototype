import { Kysely, sql } from "kysely";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .withSchema("external")
    .dropIndex("aggregation_search_aggregation_id")
    .execute();
 await db.schema
    .createIndex("aggregation_search_aggregation_name_manufacturer_id")
    .on("external.aggregation_search")
    .unique()
    .columns(["aggregation_name", "manufacturer_id"])
    .execute();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .withSchema("external")
    .dropIndex("aggregation_search_aggregation_name_manufacturer_id")
    .execute();
  await db.schema
    .createIndex("aggregation_search_aggregation_id")
    .on("external.aggregation_search")
    .unique()
    .column("aggregation_id")
    .execute();
}
