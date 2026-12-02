import { Kysely } from "kysely";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .withSchema("external")
    .alterTable("gmdn_term")
    .renameTo("gmdn")
    .execute();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .withSchema("external")
    .alterTable("gmdn")
    .renameTo("gmdn_term")
    .execute();
}
