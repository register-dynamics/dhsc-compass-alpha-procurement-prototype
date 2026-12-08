import { NotNull } from "kysely";

import { db } from "../database/client.js";
import { Manufacturer } from "../database/types.js";

export const getSupplierWithId = async (
  supplierId: number,
): Promise<Manufacturer | null> => {
  const supplier = await db
    .withSchema("external")
    .selectFrom("manufacturers")
    .selectAll()
    .where("manufacturerId", "=", supplierId)
    .executeTakeFirst();
  return supplier ?? null;
};

export interface SupplierForDeviceType {
  deviceCount: number;
  manOrganisationName: string;
  manufacturerId: number;
  trustCount: number;
}

// deviceTypeId is a GMDN code
//
// Trusts with available data are found via
// device_type -> products -> aggregation_id -> app.aggregation_evidence
//   -> app.evidence,
// with the evidence added for each supplier's devices of the type as a
// whole (Supplier + Device Type). The tables live in different schemas, so
// these are separate queries merged here.
export const getSuppliersForDeviceType = async (
  deviceTypeId: number,
): Promise<SupplierForDeviceType[]> => {
  const deviceRows = await db
    .withSchema("external")
    .selectFrom("device_type as dt")
    .innerJoin("manufacturers as m", "m.manufacturerId", "dt.manufacturerId")
    .leftJoin("products as p", "p.deviceId", "dt.deviceId")
    .select([
      "m.manufacturerId",
      "m.manOrganisationName",
      "dt.deviceId",
      "p.aggregationId",
    ])
    .where("dt.gmdnCode", "=", deviceTypeId)
    .execute();

  const suppliers = new Map<
    number,
    {
      aggregationIds: Set<number>;
      deviceIds: Set<number>;
      manOrganisationName: string;
    }
  >();

  for (const row of deviceRows) {
    let supplier = suppliers.get(row.manufacturerId);
    if (!supplier) {
      supplier = {
        aggregationIds: new Set(),
        deviceIds: new Set(),
        manOrganisationName: row.manOrganisationName,
      };
      suppliers.set(row.manufacturerId, supplier);
    }
    supplier.deviceIds.add(row.deviceId);
    // Null where the device has no products, from the left join
    if (row.aggregationId !== null) {
      supplier.aggregationIds.add(row.aggregationId);
    }
  }

  const allAggregationIds = [
    ...new Set(deviceRows.flatMap((row) => row.aggregationId ?? [])),
  ];

  // By supplier, for the evidence added for its devices of the type as a whole
  const orgsBySupplier = new Map<number, Set<number>>();
  const supplierEvidenceRows = await db
    .withSchema("app")
    .selectFrom("aggregation_evidence as ae")
    .innerJoin("evidence as e", "e.evidenceId", "ae.evidenceId")
    .select(["ae.manufacturerId", "e.organisationId"])
    .where("ae.gmdnCode", "=", deviceTypeId)
    .where("ae.aggregationId", "is", null)
    .execute();

  for (const row of supplierEvidenceRows) {
    const orgs = orgsBySupplier.get(row.manufacturerId) ?? new Set();
    orgs.add(row.organisationId);
    orgsBySupplier.set(row.manufacturerId, orgs);
  }

  const orgsByAggregation = new Map<number, Set<number>>();
  if (allAggregationIds.length > 0) {
    const evidenceRows = await db
      .withSchema("app")
      .selectFrom("aggregation_evidence as ae")
      .innerJoin("evidence as e", "e.evidenceId", "ae.evidenceId")
      .select(["ae.aggregationId", "e.organisationId"])
      .where("ae.aggregationId", "in", allAggregationIds)
      .$narrowType<{ aggregationId: NotNull }>()
      .execute();

    for (const row of evidenceRows) {
      const orgs = orgsByAggregation.get(row.aggregationId) ?? new Set();
      orgs.add(row.organisationId);
      orgsByAggregation.set(row.aggregationId, orgs);
    }
  }

  return [...suppliers.entries()]
    .map(([manufacturerId, supplier]) => {
      // Union across aggregations so a trust with evidence on several of
      // this supplier's products is only counted once.
      const trusts = new Set(orgsBySupplier.get(manufacturerId));
      for (const aggregationId of supplier.aggregationIds) {
        orgsByAggregation
          .get(aggregationId)
          ?.forEach((orgId) => trusts.add(orgId));
      }
      return {
        deviceCount: supplier.deviceIds.size,
        manOrganisationName: supplier.manOrganisationName,
        manufacturerId,
        trustCount: trusts.size,
      };
    })
    .sort((a, b) => a.manOrganisationName.localeCompare(b.manOrganisationName));
};

export interface SupplierDeviceForDeviceType {
  aggregationId: number;
  aggregationName: string;
  trustCount: number;
}

// The devices (product aggregations) a supplier makes under one GMDN code,
// each with the number of trusts that have evidence for it. Unnamed ones are
// left out, as their product pages don't exist.
export const getDevicesForSupplierAndDeviceType = async (
  deviceTypeId: number,
  supplierId: number,
): Promise<SupplierDeviceForDeviceType[]> => {
  const aggregations = await db
    .withSchema("external")
    .selectFrom("device_type as dt")
    .innerJoin("products as p", "p.deviceId", "dt.deviceId")
    .innerJoin("aggregation as a", "a.aggregationId", "p.aggregationId")
    .select(["a.aggregationId", "a.aggregationName"])
    .distinct()
    .where("dt.gmdnCode", "=", deviceTypeId)
    .where("a.manufacturerId", "=", supplierId)
    .where("a.aggregationName", "is not", null)
    .$narrowType<{ aggregationName: NotNull }>()
    .execute();

  if (aggregations.length === 0) {
    return [];
  }

  const trustCountRows = await db
    .withSchema("app")
    .selectFrom("aggregation_evidence as ae")
    .innerJoin("evidence as e", "e.evidenceId", "ae.evidenceId")
    .select((eb) => [
      "ae.aggregationId",
      eb.fn.count<string>("e.organisationId").distinct().as("trustCount"),
    ])
    .where(
      "ae.aggregationId",
      "in",
      aggregations.map((a) => a.aggregationId),
    )
    .groupBy("ae.aggregationId")
    .execute();

  const trustCounts = new Map(
    trustCountRows.map((row) => [row.aggregationId, Number(row.trustCount)]),
  );

  return aggregations
    .map(({ aggregationId, aggregationName }) => ({
      aggregationId,
      aggregationName,
      trustCount: trustCounts.get(aggregationId) ?? 0,
    }))
    .sort(
      (a, b) =>
        a.aggregationName.localeCompare(b.aggregationName) ||
        a.aggregationId - b.aggregationId,
    );
};
