-- A test data set to meet the requirements set out in
-- https://github.com/register-dynamics/dhsc-compass-alpha-procurement-prototype/issues/231

-- The ACs numbered in comments below map to the ACs in that issue.

-- AC0: In the fake test data, there is a manufacturer_id + gmdn term combination with the following properties:

-- Manufacturer ID 44622 (Beta Healthchare Solutions)
-- GMDN term 13680 (Diagnostic spirometer, professional) (Anatomical Speciality -> Pulmonary devices -> Pulmonary function test instruments) - category 7241

INSERT INTO "external"."device_type" ("device_id","gmdn_code","device_risk_sub_type","device_type_code","device_type_name","manufacturer_id")
VALUES (8802,13680,'NULL','AID','General Medical Device',44622);

INSERT INTO "external"."aggregation" ("aggregation_id","device_id","manufacturer_id","aggregation_name","aggregation_type")
VALUES
-- AC1: It has two products ("aggregations" in the DB/code) that have exactly that manfucturer / gmdn term combination
 (17,8802,44622,'LungMaster 1000','model'),
 (18,8802,44622,'LungMaster 2000','model'),
-- FIXME: AC2: It has two products ("aggregations") that have that manufacturer, and each has that GMDN term and one other (which is different for the two products)
 (19,8802,44622,'LungMaster 3000','model'),
 (20,8802,44622,'LungMaster 4000','model');

INSERT INTO "external"."products" ("product_id","udi_number","device_id","is_model","brand_trade_name","model","product_code","manufacturer_id","aggregation_id")
VALUES (97123459,1324657985,8802,0,'LungMaster 1000','LungMaster 1000','1000',44622,17),
       (97123460,1324657986,8802,0,'LungMaster 2000','LungMaster 2000','2000',44622,18),
       (97123461,1324657987,8802,0,'LungMaster 3000','LungMaster 4000','3000',44622,19),
       (97123462,1324657988,8802,0,'LungMaster 3000','LungMaster 4000','4000',44622,20);


-- AC3: It has two trusts with "contact only" evidence for that manufacturer/term combination

-- evidence_type 7 (evaluation)
-- evidence 20004: organisation 3 (Barts) / contact 9
-- evidence 20005: organisation 4 (Portsmoth) / contact 3

INSERT INTO "app"."evidence" (evidence_id, created_at, modified_at, assessment_date, assessment_date_desc, rating, rating_type, organisation_id, procured, scale, ward_department, summary, type_of_evidence_id) VALUES
       (20004, '2026-09-23 08:28:02.86937', NULL, '21/11/2025', NULL, NULL, NULL, 3, NULL, NULL, NULL, 'Evaluation', 7),
       (20005, '2026-09-23 08:28:02.86937', NULL, '21/11/2025', NULL, NULL, NULL, 4, NULL, NULL, NULL, 'Evaluation', 7);

INSERT INTO "app"."evidence_contacts" ("evidence_id","contact_id","discuss_implementation","discuss_training","discuss_outcomes","discuss_pharmacy_integration","discuss_business_case","discuss_real_world_use","discuss_ehr_integration") VALUES
 (20004,9,TRUE,FALSE,FALSE,FALSE,FALSE,FALSE,FALSE),
 (20005,3,TRUE,FALSE,FALSE,FALSE,FALSE,FALSE,FALSE);

INSERT INTO "app"."aggregation_evidence" ("aggregation_id","evidence_id","manufacturer_id","gmdn_code")
VALUES (NULL, 20004, 44622, 13680),
       (NULL, 20005, 44622, 13680);

-- AC4: It has two (different to the above two) trusts with ATAMIS contracts for that manufacturer/term combination; one with a contact email address and one without

-- Trusts 8 (baranduin) and 9 (frogmorton)

INSERT INTO "external"."atamis_contracts" ("contract_ref","contract_name","description","owner","status","supplier","company_regestration_number","duns","contracting_authority","business_unit","primary_category","secondary_category","start_date","end_date","contract_finder_url","procurement_delivery_lead")
VALUES ('FAKE0026','Buy some lung masters','We need to buy some lung masters','William Hill','Active - Renewal in Progress','NHS SUPPLY CHAIN COORDINATION LIMITED (NHSSC - SCCL)','10881732','22334455','Baranduin Teaching Hospitals NHS Foundation Trust','FHFT - Procurement','Clinical and Medical Support Services',NULL,'2024-01-16','2025-01-15','www.fake_cf_url.gov.uk','Gallagher Fazzioli'),
       ('FAKE0027','Buy some lung masters','We need to buy some lung masters','William Hill','Active - Renewal in Progress','NHS SUPPLY CHAIN COORDINATION LIMITED (NHSSC - SCCL)','10881732','22334455','Frogmorton Health NHS Foundation Trust','FHFT - Procurement','Clinical and Medical Support Services',NULL,'2024-01-16','2025-01-15','www.fake_cf_url.gov.uk','Gallagher Fazzioli <gallagher@fake-email.nhs.uk>');

INSERT INTO "external"."atamis_to_gmdn" ("atamis_ref","gmdn_code")
VALUES ('FAKE0026',13680),
       ('FAKE0027',13680);

INSERT INTO "external"."contracts_to_mhra_manufacturers" ("contract_ref","manufacturer_id")
VALUES ('FAKE0026',44622),
       ('FAKE0027',44622);

-- AC5: It has two (different to all of the above four) trusts with both "contact only" evidence cards and ATAMIS contracts; one with a contact email address and one without

-- 10 (Great Farthing) and 11 (United Lamplighter)

INSERT INTO "external"."atamis_contracts" ("contract_ref","contract_name","description","owner","status","supplier","company_regestration_number","duns","contracting_authority","business_unit","primary_category","secondary_category","start_date","end_date","contract_finder_url","procurement_delivery_lead")
VALUES ('FAKE0028','Buy some lung masters','We need to buy some lung masters','William Hill','Active - Renewal in Progress','NHS SUPPLY CHAIN COORDINATION LIMITED (NHSSC - SCCL)','10881732','22334455','Great Farthing Hospitals NHS Foundation Trust','FHFT - Procurement','Clinical and Medical Support Services',NULL,'2024-01-16','2025-01-15','www.fake_cf_url.gov.uk','Gallagher Fazzioli'),
       ('FAKE0029','Buy some lung masters','We need to buy some lung masters','William Hill','Active - Renewal in Progress','NHS SUPPLY CHAIN COORDINATION LIMITED (NHSSC - SCCL)','10881732','22334455','United Lamplighter Teaching Hospitals NHS Trust','FHFT - Procurement','Clinical and Medical Support Services',NULL,'2024-01-16','2025-01-15','www.fake_cf_url.gov.uk','Gallagher Fazzioli <gallagher@fake-email.nhs.uk>');

INSERT INTO "external"."atamis_to_gmdn" ("atamis_ref","gmdn_code")
VALUES ('FAKE0028',13680),
       ('FAKE0029',13680);

INSERT INTO "external"."contracts_to_mhra_manufacturers" ("contract_ref","manufacturer_id")
VALUES ('FAKE0028',44622),
       ('FAKE0029',44622);


INSERT INTO "app"."evidence" (evidence_id, created_at, modified_at, assessment_date, assessment_date_desc, rating, rating_type, organisation_id, procured, scale, ward_department, summary, type_of_evidence_id) VALUES
       (20006, '2026-09-23 08:28:02.86937', NULL, '21/11/2025', NULL, NULL, NULL, 10, NULL, NULL, NULL, 'Evaluation', 7),
       (20007, '2026-09-23 08:28:02.86937', NULL, '21/11/2025', NULL, NULL, NULL, 11, NULL, NULL, NULL, 'Evaluation', 7);

INSERT INTO "app"."evidence_contacts" ("evidence_id","contact_id","discuss_implementation","discuss_training","discuss_outcomes","discuss_pharmacy_integration","discuss_business_case","discuss_real_world_use","discuss_ehr_integration") VALUES
 (20006,10,TRUE,FALSE,FALSE,FALSE,FALSE,FALSE,FALSE),
 (20007,8,TRUE,FALSE,FALSE,FALSE,FALSE,FALSE,FALSE);

INSERT INTO "app"."aggregation_evidence" ("aggregation_id","evidence_id","manufacturer_id","gmdn_code")
VALUES (NULL, 20006, 44622, 13680),
       (NULL, 20007, 44622, 13680);
