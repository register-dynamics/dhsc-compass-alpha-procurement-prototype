TRUNCATE TABLE "app"."evidence_type" CASCADE;
-- NOTICE:  truncate cascades to table "evidence"
-- NOTICE:  truncate cascades to table "documents"
-- NOTICE:  truncate cascades to table "evidence_contacts"
-- NOTICE:  truncate cascades to table "aggregation_evidence"
-- NOTICE:  truncate cascades to table "aggregation_evidence_useful"

TRUNCATE TABLE "app"."document_type" CASCADE;
-- NOTICE:  truncate cascades to table "documents"
-- NOTICE:  truncate cascades to table "evidence_contacts"
-- NOTICE:  truncate cascades to table "product_documents_useful"

TRUNCATE TABLE "app"."org_type" CASCADE;
-- NOTICE:  truncate cascades to table "organisations"
-- NOTICE:  truncate cascades to table "documents"
-- NOTICE:  truncate cascades to table "evidence"
-- NOTICE:  truncate cascades to table "evidence_contacts"
-- NOTICE:  truncate cascades to table "aggregation_evidence"
-- NOTICE:  truncate cascades to table "product_documents_useful"

TRUNCATE TABLE "app"."org_category" CASCADE;
-- NOTICE:  truncate cascades to table "organisations"
-- NOTICE:  truncate cascades to table "documents"
-- NOTICE:  truncate cascades to table "evidence_contacts"
-- NOTICE:  truncate cascades to table "aggregation_evidence"
-- NOTICE:  truncate cascades to table "product_documents_useful"

TRUNCATE TABLE "app"."contacts" CASCADE;
-- NOTICE:  truncate cascades to table "evidence_contacts"

TRUNCATE TABLE "app"."users" CASCADE;
-- NOTICE:  truncate cascades to table "product_documents_useful"

INSERT INTO "app"."evidence_type" ("type_of_evidence_id","type_of_evidence_desc") VALUES
 (1,'ODEP assessment'),
 (2,'NJR report'),
 (3,'Business case'),
 (4,'Clinical trial funded by supplier'),
 (5,'Clinical trial uploaded by supplier'),
 (6,'Clinical trial with supplier response'),
 (7,'Evaluation'),
 (8,'Generic');

INSERT INTO "app"."document_type" ("type_of_doc_id","type_of_doc_desc") VALUES
 (1,'ODEP assessment'),
 (2,'NJR report'),
 (3,'Business case'),
 (4,'Clinical trial funded by supplier'),
 (5,'Clinical trial uploaded by supplier'),
 (6,'Clinical trial with supplier response'),
 (7,'Evaluation');

INSERT INTO "app"."org_type" ("org_type_id","org_type_desc") VALUES
 (1,'Independent Assessment Body'),
 (2,'NHS Trust');

INSERT INTO "app"."org_category" ("org_category_id","org_category_desc") VALUES
 (1,'Trusted');

INSERT INTO "app"."organisations" ("organisation_id","organisation_name","org_type_id","org_category_id") VALUES
 (1,'ODEP',1,1),
 (2,'NJR',1,1),
 (3,'Barts Health NHS Trust',2,1),
 (4,'Portsmouth Hospitals University NHS Trust',2,1),
 (5,'Guys & St Thomas'' NHS Foundation Trust',2,1),
 (6,'University Hospitals Birmingham NHS Foundation Trust',2,1),
 (7,'Northumbria Healthcare NHS Foundation Trust',2,1),
 -- Contracting authorities on the fake Atamis contracts, so their trust pages can be reached
 (8,'Baranduin Teaching Hospitals NHS Foundation Trust',2,1),
 (9,'Frogmorton Health NHS Foundation Trust',2,1),
 (10,'Great Farthing Hospitals NHS Foundation Trust',2,1),
 (11,'United Lamplighter Teaching Hospitals NHS Trust',2,1),
 (12,'University Hospitals of Longcleeve NHS Trust',2,1),
 (13,'Waymeet Hospitals University National Health Service Trust',2,1),
 (14,'Whitwell Acute Hospitals NHS Trust',2,1);

INSERT INTO "app"."contacts" ("contact_id","title","given_name","surname","email","phone_no","role") VALUES
 (1,NULL,'Jeana','Somerfield','jsomerfield0@nhs.net','1373644493','Staff Scientist, Clinical Research'),
 (2,NULL,'Jessika','Boulton','jboulton1@nhs.net','7341050616','Doctor, Emergency Medicine'),
 (3,NULL,'Andris','Naldrett',NULL,'0123456789','Statistician, Clinical Trials'),
 (4,NULL,'Alena','Colomb','acolomb3@nhs.net',NULL,'Nurse, Ward 3'),
 (5,NULL,'Emogene','Roblett','eroblett4@nhs.net',NULL,'Design manager, Clinical Trials'),
 (6,NULL,'Sara','Sparling','ssparling5@nhs.net',NULL,'Speech Pathologist, Therapy Services'),
 (7,NULL,'Hortensia','Sinnott',NULL,'9133181656','Senior Clinician, Clinical Trials'),
 (8,NULL,'Louisette','Vanns',NULL,'5606190909','Medical Informatics Specialist, Statistics'),
 (9,NULL,'Mahalia','Immings',NULL,'6431047410','Software Engineer I, Software Development'),
 (10,NULL,'Jackelyn','Gricewood','jgricewood9@nhs.net',NULL,'Implant Specialist, Orthopaedic Surgery');

INSERT INTO "app"."evidence" (evidence_id, created_at, modified_at, assessment_date, assessment_date_desc, rating, rating_type, organisation_id, procured, scale, ward_department, summary, type_of_evidence_id) VALUES
       (1234, '2026-09-23 08:28:02.86937', NULL, '21/11/2025', NULL, NULL, NULL, 2, NULL, NULL, NULL, 'NJR report', 2),
       (4567, '2026-09-23 08:28:02.86937', NULL, '2019-2021', NULL, NULL, NULL, 4, true, 484, 'Gastroenterology Unit, Queen Alexandra Hospital', 'Trust clinical trial', 4),
       (7891, '2026-09-23 08:28:02.86937', NULL, 'Jan24-Jun24', NULL, NULL, NULL, 7, false, NULL, 'Ward 3, Northumbria Specialist Emergency Care', 'Trust clinical trial', 6),
       (8912, '2026-09-23 08:28:02.86937', NULL, 'Feb23-May24', NULL, NULL, NULL, 5, true, 50, 'Urology department, Guy''s Hospital', 'Trust clinical trial', 5),
       (9123, '2026-09-23 08:28:02.86937', NULL, 'Jan-23', NULL, NULL, NULL, 3, true, NULL, 'Dialysis Unit, St Bartholomew''s Hospital', 'Trust business case', 3),
       (13456, '2026-09-23 08:28:02.86937', NULL, 'Mar23-Aug23', NULL, NULL, NULL, 6, true, NULL, 'Oncology Day Unit, Queen Elizabeth Hospital', 'Trust evaluation', 7),
       (4321, '2026-09-23 08:28:02.86937', NULL, 'Mar23-Aug23', NULL, NULL, NULL, 6, true, NULL, NULL, 'Pre-Evaluation Research', 8);

INSERT INTO "app"."documents" ("document_id","upload_date","expiry_date","revision_date","type_of_doc_id","organisation_id","summary","is_update","parent_id","url_directory","evidence_id") VALUES
       (1234, '2026-05-01 00:00:00', '2026-11-21 00:00:00', NULL, 2, 2, 'NJR report', NULL, NULL, 'NJR_report_1_FAKE.pdf', 1234),
       (4567, '2026-07-01 00:00:00', NULL, NULL, 4, 4, 'Trust clinical trial', NULL, NULL, 'Portsmouth Hospitals University NHS Trust clinical trial FAKE.pdf', 4567),
       (7891, '2026-07-01 00:00:00', NULL, NULL, 6, 7, 'Trust clinical trial', NULL, NULL, 'Northumbria Healthcare NHS Foundation Trust clinical trial FAKE.pdf', 7891),
       (8912, '2026-07-01 00:00:00', NULL, NULL, 5, 5, 'Trust clinical trial', NULL, NULL, 'Guys St Thomas NHS trist clinical trial FAKE.pdf', 8912),
       (9123, '2026-07-01 00:00:00', NULL, NULL, 3, 3, 'Trust business case', NULL, NULL, 'Barts Health NHS Trust business case FAKE.pdf', 9123),
       (13456, '2026-07-01 00:00:00', NULL, NULL, 7, 6, 'Trust evaluation', NULL, NULL, 'University Hospitals Birmingham NHS Foundation Trust evaluation FAKE.pdf', 13456);

INSERT INTO "app"."evidence_contacts" ("evidence_id","contact_id","discuss_implementation","discuss_training","discuss_outcomes","discuss_pharmacy_integration","discuss_business_case","discuss_real_world_use","discuss_ehr_integration") VALUES
 (1234,1,TRUE,FALSE,FALSE,FALSE,FALSE,FALSE,FALSE),
 (1234,2,TRUE,TRUE,FALSE,FALSE,FALSE,FALSE,FALSE),
 (4567,3,FALSE,TRUE,TRUE,FALSE,FALSE,FALSE,FALSE),
 (4567,4,FALSE,FALSE,TRUE,TRUE,FALSE,FALSE,FALSE),
 (7891,5,FALSE,FALSE,FALSE,TRUE,TRUE,FALSE,FALSE),
 (7891,6,FALSE,FALSE,FALSE,FALSE,TRUE,TRUE,FALSE),
 (8912,7,TRUE,TRUE,TRUE,TRUE,TRUE,TRUE,TRUE),
 (8912,8,TRUE,FALSE,FALSE,FALSE,FALSE,FALSE,FALSE),
 (9123,9,FALSE,TRUE,FALSE,TRUE,FALSE,TRUE,FALSE),
 (13456,10,TRUE,TRUE,TRUE,TRUE,TRUE,TRUE,TRUE),
 (4321,10,TRUE,TRUE,TRUE,TRUE,TRUE,TRUE,TRUE);


-- Evidence on branded devices. The supplier and device type come from the
-- aggregation, so external.sql has to be loaded first.
INSERT INTO "app"."aggregation_evidence" ("aggregation_id","evidence_id","manufacturer_id","gmdn_code")
SELECT l.aggregation_id, l.evidence_id, a.manufacturer_id, dt.gmdn_code
FROM "external"."aggregation" a
INNER JOIN "external"."device_type" dt ON dt.device_id = a.device_id
INNER JOIN (VALUES
 (7,4567), -- Heart Pro
 (9,4567), -- Pacemaker
 (13,4567), -- Heart Rate Monitor
 (7,8912), -- Heart Pro
 (9,8912), -- Pacemaker
 (13,8912), -- Heart Rate Monitor
 (11,13456), -- Opthalmic
 (11,7891), -- Opthalmic
 (14,9123), -- Insulin Kit
 (10,9123), -- InsuFlow Pro
 (12,4567), -- BetaPlex 4000
 (1,9123), -- HydroHeal Plus
 (2,9123), -- GlucoSense
 (1,8912), -- HydroHeal Plus
 (2,8912), -- GlucoSense
 (8,4567), -- Blood Pressure Kit
 (6,13456), -- Thermometer tympanic device
 (5,9123), -- Eye Shield
 (3,1234), -- Praxis Total Knee
 (3,7891), -- Praxis Total Knee
 (3,13456), -- Praxis Total Knee
 (4,1234), -- UNIT Artifical Hip
 (4,8912), -- UNIT Artifical Hip
 (7,1234), -- Heart Pro
 (7,7891), -- Heart Pro
 (7,9123), -- Heart Pro
 (7,13456), -- Heart Pro
 (7,4321), -- Heart Pro
 (15,9123) -- Aorta BP Monitor
) AS l (aggregation_id, evidence_id) ON l.aggregation_id = a.aggregation_id;

-- Evidence at Supplier + Device Type level, for Aorta Solutions' blood
-- glucose/blood pressure monitoring systems as a whole. Heart rate monitors
-- are a related device type, so it's also on the related cards for Aorta
-- Solutions' heart rate monitors.
INSERT INTO "app"."contacts" ("contact_id","title","given_name","surname","email","phone_no","role") VALUES
 (12,NULL,'Ottilie','Marchbank','omarchbank@nhs.net',NULL,'Cardiac Physiologist, Cardiology');

INSERT INTO "app"."evidence" (evidence_id, created_at, modified_at, assessment_date, assessment_date_desc, rating, rating_type, organisation_id, procured, scale, ward_department, summary, type_of_evidence_id) VALUES
       (20003, '2026-12-03 09:00:00', NULL, NULL, NULL, NULL, NULL, 5, NULL, NULL, NULL, NULL, 8);

INSERT INTO "app"."evidence_contacts" ("evidence_id","contact_id","discuss_implementation","discuss_training","discuss_outcomes","discuss_pharmacy_integration","discuss_business_case","discuss_real_world_use","discuss_ehr_integration") VALUES
 (20003,12,TRUE,FALSE,TRUE,FALSE,FALSE,FALSE,FALSE);

INSERT INTO "app"."aggregation_evidence" ("aggregation_id","evidence_id","manufacturer_id","gmdn_code") VALUES
 (NULL,20003,13455,63088); -- Aorta Solutions, Blood glucose/blood pressure monitoring system
 

-- Seed user for beta app login
INSERT INTO app.users (id, username, password_hash, given_name, last_name) VALUES
  (1, 'test@example.com', '$argon2id$v=19$m=65536,p=4,t=3$FOt9ovCYjfa8MBG+0xhOiA$ql+3cvHd48lV8auNcHSU/Wjw3Lfr1IFRRroA32XFhKM', 'Johnny', 'Test');

-- Seed user organisation association
INSERT INTO app.organisation_user (organisation_id, user_id) VALUES
  (3, 1);

-- The seed user as a contact, once on a branded device and once at Supplier +
-- Device Type level, so the "Add me as a contact" button is hidden on:
--   the Heart Pro product page (but not Aorta Solutions' heart rate monitors)
--   Praxis & Co's cruciate-retaining total knees (but not Praxis Total Knee)
INSERT INTO "app"."contacts" ("contact_id","title","given_name","surname","email","phone_no","role","user_id") VALUES
 (11,NULL,'Johnny','Test','test@example.com',NULL,'Procurement Lead, Barts Health',1);

INSERT INTO "app"."evidence" (evidence_id, created_at, modified_at, assessment_date, assessment_date_desc, rating, rating_type, organisation_id, procured, scale, ward_department, summary, type_of_evidence_id) VALUES
       (20001, '2026-12-03 09:00:00', NULL, NULL, NULL, NULL, NULL, 3, NULL, NULL, NULL, NULL, 8),
       (20002, '2026-12-03 09:00:00', NULL, NULL, NULL, NULL, NULL, 3, NULL, NULL, NULL, NULL, 8);

INSERT INTO "app"."evidence_contacts" ("evidence_id","contact_id","discuss_implementation","discuss_training","discuss_outcomes","discuss_pharmacy_integration","discuss_business_case","discuss_real_world_use","discuss_ehr_integration") VALUES
 (20001,11,TRUE,TRUE,FALSE,FALSE,FALSE,FALSE,FALSE),
 (20002,11,FALSE,FALSE,TRUE,FALSE,TRUE,FALSE,FALSE);

INSERT INTO "app"."aggregation_evidence" ("aggregation_id","evidence_id","manufacturer_id","gmdn_code") VALUES
 (7,20001,13455,35198), -- Heart Pro, Aorta Solutions, Heart rate monitor
 (NULL,20002,91326,33665); -- Praxis & Co, Cruciate-retaining total knee prosthesis

-- Update sequences for tables that were missing identity columns
SELECT setval(pg_get_serial_sequence('"app"."contacts"', 'contact_id'), COALESCE((SELECT MAX("contact_id") FROM "app"."contacts"), 1));
SELECT setval(pg_get_serial_sequence('"app"."document_type"', 'type_of_doc_id'), COALESCE((SELECT MAX("type_of_doc_id") FROM "app"."document_type"), 1));
SELECT setval(pg_get_serial_sequence('"app"."org_category"', 'org_category_id'), COALESCE((SELECT MAX("org_category_id") FROM "app"."org_category"), 1));
SELECT setval(pg_get_serial_sequence('"app"."org_type"', 'org_type_id'), COALESCE((SELECT MAX("org_type_id") FROM "app"."org_type"), 1));
SELECT setval(pg_get_serial_sequence('"app"."organisations"', 'organisation_id'), COALESCE((SELECT MAX("organisation_id") FROM "app"."organisations"), 1));
SELECT setval(pg_get_serial_sequence('"app"."evidence"', 'evidence_id'), COALESCE((SELECT MAX("evidence_id") FROM "app"."evidence"), 1));
SELECT setval(pg_get_serial_sequence('"app"."users"', 'id'), COALESCE((SELECT MAX("id") FROM "app"."users"), 1));
