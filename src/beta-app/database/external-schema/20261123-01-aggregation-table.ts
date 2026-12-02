import { Kysely, sql } from "kysely";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("external.products")
    .addColumn("aggregation_name", "varchar")
    .addColumn("aggregation_type", "varchar")
    .dropColumn("aggregation_id")
    .execute();
  await db.schema.dropTable("external.aggregation").execute();

  await db
    .withSchema("external")
    .schema.dropView("aggregation_search")
    .materialized()
    .ifExists()
    .execute();

  // One row per aggregation_name and manufacturer. Different suppliers can use
  // the same aggregation name for unrelated products, so they're kept apart.
  // Fields that can differ between the products in a row are collected into
  // arrays, and the search_doc is built from every product in the row so any
  // of their terms will match.
  //
  // Unlike createTable, createView doesn't work nicely if you give it a name with a schema in, so use withSchema
  await db
    .withSchema("external")
    .schema.createView("aggregation_search")
    .materialized()
    .as(
      db
        .selectFrom("external.products as p")
        .leftJoin("external.device_type as t", "p.device_id", "t.device_id")
        .leftJoin(
          "external.manufacturers as m",
          "p.manufacturer_id",
          "m.manufacturer_id",
        )
        // Left join (unlike external.search) so products without a GMDN code
        // don't drop out of their aggregation
        .leftJoin("external.gmdn as g", "t.gmdn_code", "g.gmdn_code")
        .where("p.aggregation_name", "is not", null)
        .groupBy([
          "p.aggregation_name",
          "p.manufacturer_id",
          "m.man_organisation_name",
          "m.man_country",
        ])
        .select([
          "p.aggregation_name as aggregation_name",
          "p.manufacturer_id as manufacturer_id",
          "m.man_organisation_name as manufacturer_name",
          "m.man_country as manufacturer_country",
        ])
        .select(sql<string>`min(p.aggregation_type)`.as("aggregation_type"))
        .select(sql<number>`count(*)::integer`.as("product_count"))
        .select(arrayAgg("p.brand_trade_name").as("product_names"))
        .select(arrayAgg("p.model").as("models"))
        .select(arrayAgg("p.product_code").as("product_codes"))
        .select(arrayAgg("t.gmdn_code").as("gmdn_codes"))
        .select(arrayAgg("g.gmdn_term_name").as("gmdn_names"))
        .select(arrayAgg("t.device_type_name").as("types"))
        // Join all the things we'd like free text searches to match on, across
        // every product in the row
        .select(
          sql<string>`
              to_tsvector(
                'english',
                concat_ws(
                  ' ',
                  p.aggregation_name,
                  m.man_organisation_name,
                  m.man_country,
                  string_agg(
                    DISTINCT concat_ws(
                      ' ',
                      p.product_id,
                      t.device_id,
                      p.brand_trade_name,
                      p.model,
                      p.product_code,
                      g.gmdn_term_name,
                      t.device_type_name,
                      p.udi_number,
                      t.gmdn_code
                    ),
                    ' '
                  )
                )
              )
            `.as("search_doc"),
        ),
    )
    .execute();

  // Unique index lets the view be refreshed with REFRESH MATERIALIZED VIEW CONCURRENTLY
  await db.schema
    .createIndex("aggregation_search_aggregation_name_manufacturer_id")
    .on("external.aggregation_search")
    .unique()
    .columns(["aggregation_name", "manufacturer_id"])
    .execute();

  await db.schema
    .createIndex("aggregation_search_fts")
    .on("external.aggregation_search")
    .using("GIN")
    .column("search_doc")
    .execute();

  // One row per GMDN term (device type) and supplier, which is what the
  // /device-type/:deviceTypeId/supplier/:supplierId pages are keyed on. Only
  // combinations with at least one named product aggregation are included, as
  // the supplier page lists those and has nothing to show without them.
  //
  // The search_doc is built from the GMDN term name alone, so searches match
  // on device type rather than on product or supplier details.
  //
  // Unlike createTable, createView doesn't work nicely if you give it a name with a schema in, so use withSchema
  await db
    .withSchema("external")
    .schema.createView("device_type_search")
    .materialized()
    .as(
      db
        .selectFrom("external.device_type as t")
        .innerJoin("external.gmdn as g", "g.gmdn_code", "t.gmdn_code")
        .innerJoin(
          "external.manufacturers as m",
          "m.manufacturer_id",
          "t.manufacturer_id",
        )
        .innerJoin("external.products as p", "p.device_id", "t.device_id")
        .where("p.aggregation_name", "is not", null)
        .groupBy([
          "g.gmdn_code",
          "g.gmdn_term_name",
          "m.manufacturer_id",
          "m.man_organisation_name",
        ])
        .select([
          "g.gmdn_code as gmdn_code",
          "g.gmdn_term_name as gmdn_term_name",
          "m.manufacturer_id as manufacturer_id",
          "m.man_organisation_name as manufacturer_name",
        ])
        .select(
          sql<number>`count(DISTINCT p.aggregation_name)::integer`.as(
            "device_count",
          ),
        )
        .select(
          sql<string>`to_tsvector('english', g.gmdn_term_name)`.as(
            "search_doc",
          ),
        ),
    )
    .execute();

  // Unique index lets the view be refreshed with REFRESH MATERIALIZED VIEW CONCURRENTLY
  await db.schema
    .createIndex("device_type_search_gmdn_code_manufacturer_id")
    .on("external.device_type_search")
    .unique()
    .columns(["gmdn_code", "manufacturer_id"])
    .execute();

  await db.schema
    .createIndex("device_type_search_fts")
    .on("external.device_type_search")
    .using("GIN")
    .column("search_doc")
    .execute();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function up(db: Kysely<any>): Promise<void> {
  await db
    .withSchema("external")
    .schema.dropView("aggregation_search")
    .materialized()
    .ifExists()
    .execute();
  await db
    .withSchema("external")
    .schema.dropView("device_type_search")
    .materialized()
    .ifExists()
    .execute();

  await db.schema
    .createTable("external.aggregation")
    .addColumn("aggregation_id", "integer", (col) => col.primaryKey())
    .addColumn("device_id", "integer", (col) =>
      col.references("external.device_type.device_id").notNull(),
    )
    .addColumn("manufacturer_id", "integer", (col) =>
      col.references("external.manufacturers.manufacturer_id").notNull(),
    )
    .addColumn("aggregation_name", "varchar", (col) => col.notNull())
    .addColumn("aggregation_type", "varchar", (col) => col.notNull())
    .execute();

  await db.schema
    .alterTable("external.products")
    .dropColumn("aggregation_name")
    .dropColumn("aggregation_type")
    .addColumn("aggregation_id", "integer", (col) =>
      col.references("external.aggregation.aggregation_id").notNull(),
    )
    .execute();
}

// Distinct, non-null values of a column across the row, as an empty array
// rather than null when there are none
const arrayAgg = (column: string) =>
  sql`coalesce(array_agg(DISTINCT ${sql.ref(column)}) FILTER (WHERE ${sql.ref(column)} IS NOT NULL), '{}')`;
