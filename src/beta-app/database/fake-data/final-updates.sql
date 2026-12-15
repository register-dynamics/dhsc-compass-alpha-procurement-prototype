-- Update sequences for tables that were missing identity columns
SELECT setval(pg_get_serial_sequence('"app"."contacts"', 'contact_id'), COALESCE((SELECT MAX("contact_id") FROM "app"."contacts"), 1));
SELECT setval(pg_get_serial_sequence('"app"."document_type"', 'type_of_doc_id'), COALESCE((SELECT MAX("type_of_doc_id") FROM "app"."document_type"), 1));
SELECT setval(pg_get_serial_sequence('"app"."org_category"', 'org_category_id'), COALESCE((SELECT MAX("org_category_id") FROM "app"."org_category"), 1));
SELECT setval(pg_get_serial_sequence('"app"."org_type"', 'org_type_id'), COALESCE((SELECT MAX("org_type_id") FROM "app"."org_type"), 1));
SELECT setval(pg_get_serial_sequence('"app"."organisations"', 'organisation_id'), COALESCE((SELECT MAX("organisation_id") FROM "app"."organisations"), 1));
SELECT setval(pg_get_serial_sequence('"app"."evidence"', 'evidence_id'), COALESCE((SELECT MAX("evidence_id") FROM "app"."evidence"), 1));
SELECT setval(pg_get_serial_sequence('"app"."users"', 'id'), COALESCE((SELECT MAX("id") FROM "app"."users"), 1));

-- Build materialized serach views

REFRESH MATERIALIZED VIEW "external"."search";
REFRESH MATERIALIZED VIEW "external"."aggregation_search";
REFRESH MATERIALIZED VIEW "external"."device_type_search";
