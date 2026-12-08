import { Kysely } from "kysely";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("external.aggreation")
    .alterColumn("aggregation_name", (ac) => ac.setNotNull())
    .alterColumn("aggregation_type", (ac) => ac.setNotNull())    
    .execute();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("external.aggregation")
    .alterColumn("aggregation_name", (ac) => ac.dropNotNull())
    .alterColumn("aggregation_type", (ac) => ac.dropNotNull())
    .execute();
}
