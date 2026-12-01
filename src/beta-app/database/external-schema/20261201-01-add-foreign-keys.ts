import { Kysely } from "kysely";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("external.gmdn_category")
    .dropConstraint("gmdn_category_top_id_fkey")
    .execute();

  await db.schema
    .alterTable("external.gmdn_category")
    .dropConstraint("gmdn_category_parent_id_fkey")
    .execute();

  await db.schema
    .alterTable("external.gmdn_category_term")
    .dropConstraint("gmdn_category_term_term_code_fkey")
    .execute();

  await db.schema
    .alterTable("external.contracts_to_mhra_manufacturers")
    .dropConstraint("contracts_to_mhra_manufacturers_manufacturer_id_fkey")
    .execute();

  await db.schema
    .alterTable("external.contracts_to_mhra_manufacturers")
    .dropConstraint("contracts_to_mhra_manufacturers_contract_ref_fkey")
    .execute();

  await db.schema
    .alterTable("external.atamis_to_gmdn")
    .dropConstraint("atamis_to_gmdn_gmdn_code_fkey")
    .execute();

  await db.schema
    .alterTable("external.atamis_to_gmdn")
    .dropConstraint("atamis_to_gmdn_atamis_ref_fkey")
    .execute();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("external.atamis_to_gmdn")
    .addForeignKeyConstraint(
      "atamis_to_gmdn_atamis_ref_fkey",
      ["atamis_ref"],
      "external.atamis_contracts",
      ["contract_ref"],
    )
    .execute();

  await db.schema
    .alterTable("external.atamis_to_gmdn")
    .addForeignKeyConstraint(
      "atamis_to_gmdn_gmdn_code_fkey",
      ["gmdn_code"],
      "external.gmdn_term",
      ["gmdn_code"],
    )
    .execute();

  await db.schema
    .alterTable("external.contracts_to_mhra_manufacturers")
    .addForeignKeyConstraint(
      "contracts_to_mhra_manufacturers_contract_ref_fkey",
      ["contract_ref"],
      "external.atamis_contracts",
      ["contract_ref"],
    )
    .execute();

  await db.schema
    .alterTable("external.contracts_to_mhra_manufacturers")
    .addForeignKeyConstraint(
      "contracts_to_mhra_manufacturers_manufacturer_id_fkey",
      ["manufacturer_id"],
      "external.manufacturers",
      ["manufacturer_id"],
    )
    .execute();

  await db.schema
    .alterTable("external.gmdn_category_term")
    .addForeignKeyConstraint(
      "gmdn_category_term_term_code_fkey",
      ["term_code"],
      "external.gmdn_term",
      ["gmdn_code"],
    )
    .execute();

  await db.schema
    .alterTable("external.gmdn_category")
    .addForeignKeyConstraint(
      "gmdn_category_parent_id_fkey",
      ["parent_id"],
      "external.gmdn_category",
      ["node_id"],
    )
    .execute();

  await db.schema
    .alterTable("external.gmdn_category")
    .addForeignKeyConstraint(
      "gmdn_category_top_id_fkey",
      ["top_id"],
      "external.gmdn_category",
      ["node_id"],
    )
    .execute();
}
