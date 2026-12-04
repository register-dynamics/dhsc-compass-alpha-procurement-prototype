import { Kysely } from "kysely";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("external.atamis_contracts")
    .alterColumn("description", (ac) => ac.setNotNull())   
    .execute();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("external.atamis_contracts")
    .alterColumn("description", (ac) => ac.dropNotNull())
    .execute();
}
