import { NotNull } from "kysely";

import { db } from "../database/client.js";
import { Aggregation, Product } from "../database/types.js";
import { EvidenceCard } from "../models/evidenceCard.js";
import {
  TrustExperience,
  TrustExperiencePerson,
} from "../models/trustExperience.js";
import { combineOutcomes } from "../utils/trustEvidence.js";
import { getContractCountsByContractingAuthorityForProduct } from "./atamisService.js";
import { ProductScope } from "./trustDataService.js";

export const getProductsByDeviceId = async (deviceId: number) => {
  return await db
    .withSchema("external")
    .selectFrom("products")
    .selectAll()
    .where("deviceId", "=", deviceId)
    .execute();
};

// Returns null unless the aggregation is the supplier's and has a name, as
// product pages are titled by it. Its products can be under several GMDN
// terms, so only those under the given one are returned.
export const getAggregationWithId = async (
  aggregationId: number,
  manufacturerId: number,
  gmdnCode: number,
): Promise<null | {
  aggregation: Aggregation & { aggregationName: string };
  products: Product[];
}> => {
  const aggregation = await db
    .withSchema("external")
    .selectFrom("aggregation")
    .selectAll()
    .where("aggregationId", "=", aggregationId)
    .where("manufacturerId", "=", manufacturerId)
    .where("aggregationName", "is not", null)
    .$narrowType<{ aggregationName: NotNull }>()
    .executeTakeFirst();

  if (!aggregation) {
    return null;
  }

  const products = await db
    .withSchema("external")
    .selectFrom("products as p")
    .innerJoin("device_type as dt", "dt.deviceId", "p.deviceId")
    .selectAll("p")
    .where("p.aggregationId", "=", aggregationId)
    .where("dt.gmdnCode", "=", gmdnCode)
    .execute();

  return { aggregation, products };
};

// Evidence is linked to the whole aggregation, but contracts only count if
// they're for the product's GMDN term
export const getEvidenceCardsForProduct = async (
  product: ProductScope,
  userId?: number,
): Promise<EvidenceCard[]> => {
  const { aggregationId } = product;

  // Contacts and documents are counted in separate queries so the joins
  // don't fan out against each other.
  const evidenceRows = await db
    .withSchema("app")
    .selectFrom("aggregation_evidence as ae")
    .innerJoin("evidence as e", "e.evidenceId", "ae.evidenceId")
    .innerJoin("organisations as o", "o.organisationId", "e.organisationId")
    .leftJoin("evidence_contacts as ec", "ec.evidenceId", "e.evidenceId")
    .select((eb) => [
      "e.evidenceId",
      "e.organisationId",
      "o.organisationName",
      "e.procured",
      eb.fn.count<string>("ec.contactId").distinct().as("contactCount"),
    ])
    .where("ae.aggregationId", "=", aggregationId)
    .groupBy(["e.evidenceId", "o.organisationName"])
    .execute();

  // Atamis contracts are related to trusts by name, as contracting authority
  const contractCounts =
    await getContractCountsByContractingAuthorityForProduct(product);

  const evidenceCards =
    evidenceRows.length > 0
      ? await getCardsForEvidence(
          evidenceRows,
          contractCounts,
          aggregationId,
          userId,
        )
      : [];

  // Trusts with a contract for the device but no evidence also get a card, so
  // the list has every trust the product page counts
  const evidenceTrusts = new Set(
    evidenceRows.map((row) => row.organisationName),
  );
  const contractOnlyTrusts = [...contractCounts.keys()].filter(
    (name) => !evidenceTrusts.has(name),
  );
  const contractCards = await getCardsForContractOnlyTrusts(
    contractOnlyTrusts,
    contractCounts,
  );

  return [...evidenceCards, ...contractCards].sort((a, b) =>
    a.organisationName.localeCompare(b.organisationName, "en-GB"),
  );
};

const getCardsForEvidence = async (
  evidenceRows: {
    contactCount: string;
    evidenceId: number;
    organisationId: number;
    organisationName: string;
    procured: boolean | null;
  }[],
  contractCounts: Map<string, number>,
  aggregationId: number,
  userId?: number,
): Promise<EvidenceCard[]> => {
  const documentRows = await db
    .withSchema("app")
    .selectFrom("documents as d")
    .innerJoin("document_type as dt", "dt.typeOfDocId", "d.typeOfDocId")
    .select((eb) => [
      "d.evidenceId",
      "dt.typeOfDocDesc as documentType",
      eb.fn.count<string>("d.documentId").distinct().as("count"),
    ])
    .where(
      "d.evidenceId",
      "in",
      evidenceRows.map((row) => row.evidenceId),
    )
    .groupBy(["d.evidenceId", "dt.typeOfDocId", "dt.typeOfDocDesc"])
    .orderBy("count", "desc")
    .orderBy("documentType", "asc")
    .execute();

  const usefulRows = await db
    .withSchema("app")
    .selectFrom("aggregation_evidence_useful as u")
    .innerJoin(
      "aggregation_evidence as ae",
      "ae.aggregationEvidenceId",
      "u.aggregationEvidenceId",
    )
    .select((eb) => [
      "ae.evidenceId",
      eb.fn.countAll<string>().as("count"),
      eb.fn
        .countAll<string>()
        .filterWhere("u.userId", "=", userId ?? null)
        .as("markedCount"),
    ])
    .where("ae.aggregationId", "=", aggregationId)
    .where(
      "ae.evidenceId",
      "in",
      evidenceRows.map((row) => row.evidenceId),
    )
    .groupBy("ae.evidenceId")
    .execute();

  return evidenceRows.map((row) => {
    const useful = usefulRows.find((u) => u.evidenceId === row.evidenceId);
    return {
      contactCount: Number(row.contactCount),
      evidenceId: row.evidenceId,
      markedUseful: Number(useful?.markedCount ?? 0) > 0,
      organisationId: row.organisationId,
      organisationName: row.organisationName,
      procured: row.procured,
      procurementContractCount: contractCounts.get(row.organisationName) ?? 0,
      sharedDocuments: documentRows
        .filter((doc) => doc.evidenceId === row.evidenceId)
        .map((doc) => ({
          count: Number(doc.count),
          documentType: doc.documentType,
        })),
      usefulCount: Number(useful?.count ?? 0),
    };
  });
};

// A contracting authority might not be an organisation in the app, in which
// case the card has no organisation ID and so no trust page to link to
const getCardsForContractOnlyTrusts = async (
  trustNames: string[],
  contractCounts: Map<string, number>,
): Promise<EvidenceCard[]> => {
  if (trustNames.length === 0) {
    return [];
  }

  const organisations = await db
    .withSchema("app")
    .selectFrom("organisations")
    .select(["organisationId", "organisationName"])
    .where("organisationName", "in", trustNames)
    .execute();

  return trustNames.map((organisationName) => ({
    contactCount: 0,
    evidenceId: null,
    markedUseful: false,
    organisationId:
      organisations.find((o) => o.organisationName === organisationName)
        ?.organisationId ?? null,
    organisationName,
    procured: null,
    procurementContractCount: contractCounts.get(organisationName) ?? 0,
    sharedDocuments: [],
    usefulCount: 0,
  }));
};

// What a person on the evidence is happy to discuss, in the order they're
// asked in the sharing flow
const discussTopics = [
  ["discussImplementation", "Implementation"],
  ["discussTraining", "Training"],
  ["discussOutcomes", "Outcomes"],
  ["discussPharmacyIntegration", "Pharmacy integration"],
  ["discussBusinessCase", "Business case"],
  ["discussRealWorldUse", "Real world use"],
  ["discussEhrIntegration", "EHR integration"],
] as const;

// Returns undefined if the organisation doesn't exist
export const getTrustExperienceForAggregation = async (
  aggregationId: number,
  organisationId: number,
  userId?: number,
): Promise<TrustExperience | undefined> => {
  const organisation = await db
    .withSchema("app")
    .selectFrom("organisations")
    .select(["organisationId", "organisationName"])
    .where("organisationId", "=", organisationId)
    .executeTakeFirst();

  if (!organisation) {
    return undefined;
  }

  const evidenceRows = await db
    .withSchema("app")
    .selectFrom("aggregation_evidence as ae")
    .innerJoin("evidence as e", "e.evidenceId", "ae.evidenceId")
    .select([
      "e.evidenceId",
      "e.procured",
      "e.assessmentDate",
      "e.wardDepartment",
    ])
    .where("ae.aggregationId", "=", aggregationId)
    .where("e.organisationId", "=", organisationId)
    .orderBy("e.evidenceId", "asc")
    .execute();

  const evidenceIds = evidenceRows.map((row) => row.evidenceId);

  if (evidenceIds.length === 0) {
    return { ...organisation, people: [], procured: null };
  }

  // Queried separately so the joins don't fan out against each other
  const [contactRows, documentRows, usefulRows] = await Promise.all([
    db
      .withSchema("app")
      .selectFrom("evidence_contacts as ec")
      .innerJoin("contacts as c", "c.contactId", "ec.contactId")
      .selectAll("ec")
      .select([
        "c.title",
        "c.givenName",
        "c.surname",
        "c.role",
        "c.email",
        "c.phoneNo",
        "c.userId",
      ])
      .where("ec.evidenceId", "in", evidenceIds)
      .orderBy("c.surname", "asc")
      .orderBy("c.givenName", "asc")
      .execute(),
    db
      .withSchema("app")
      .selectFrom("documents as d")
      .innerJoin("document_type as dt", "dt.typeOfDocId", "d.typeOfDocId")
      .select(["d.evidenceId", "dt.typeOfDocDesc as documentType"])
      .where("d.evidenceId", "in", evidenceIds)
      .orderBy("d.uploadDate", "desc")
      .execute(),
    db
      .withSchema("app")
      .selectFrom("aggregation_evidence_useful as u")
      .innerJoin(
        "aggregation_evidence as ae",
        "ae.aggregationEvidenceId",
        "u.aggregationEvidenceId",
      )
      .select((eb) => [
        "ae.evidenceId",
        eb.fn.countAll<string>().as("count"),
        eb.fn
          .countAll<string>()
          .filterWhere("u.userId", "=", userId ?? null)
          .as("markedCount"),
      ])
      .where("ae.aggregationId", "=", aggregationId)
      .where("ae.evidenceId", "in", evidenceIds)
      .groupBy("ae.evidenceId")
      .execute(),
  ]);

  // A person can be on more than 1 piece of the trust's evidence, but gets
  // 1 card, with the documents and topics from all of it
  const contactIds = [...new Set(contactRows.map((row) => row.contactId))];

  const people = contactIds.map((contactId): TrustExperiencePerson => {
    const rows = contactRows.filter((row) => row.contactId === contactId);
    const contact = rows[0];
    // Marking as useful needs a single piece of evidence, so it's the latest
    const evidenceId = Math.max(...rows.map((row) => row.evidenceId));
    const useful = usefulRows.find((row) => row.evidenceId === evidenceId);

    return {
      documents: rows.flatMap((row) => {
        const evidence = evidenceRows.find(
          (e) => e.evidenceId === row.evidenceId,
        );
        return documentRows
          .filter((doc) => doc.evidenceId === row.evidenceId)
          .map((doc) => ({
            assessmentDate: evidence?.assessmentDate ?? null,
            documentType: doc.documentType,
            wardDepartment: evidence?.wardDepartment ?? null,
          }));
      }),
      email: contact.email,
      evidenceId,
      happyToDiscuss: discussTopics
        .filter(([key]) => rows.some((row) => row[key]))
        .map(([, label]) => label),
      isCurrentUser: userId !== undefined && contact.userId === userId,
      markedUseful: Number(useful?.markedCount ?? 0) > 0,
      name: [contact.title, contact.givenName, contact.surname]
        .filter(Boolean)
        .join(" "),
      phoneNo: contact.phoneNo,
      role: contact.role,
      usefulCount: Number(useful?.count ?? 0),
    };
  });

  const procured = combineOutcomes(evidenceRows.map((row) => row.procured));

  return { ...organisation, people, procured };
};
