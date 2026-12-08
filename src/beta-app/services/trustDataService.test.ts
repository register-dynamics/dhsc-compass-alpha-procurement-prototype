import { describe, expect, it } from "vitest";

import {
  getDeviceTypeRelatedContracts,
  getDeviceTypeTrustCards,
  getDeviceTypeTrustData,
  getProductRelatedContracts,
  getProductTrustData,
  getRelatedGmdnCodes,
} from "./trustDataService.js";

// These run against the fake data
describe("Trust data service", () => {
  describe("getRelatedGmdnCodes", () => {
    it("finds terms sharing the most specific Device Function category", async () => {
      // Heart rate monitor and blood glucose/blood pressure monitoring system
      expect(await getRelatedGmdnCodes([35198])).toEqual([63088]);
      expect(await getRelatedGmdnCodes([63088])).toEqual([35198]);
    });

    it("relates terms both ways when only one's category holds the other", async () => {
      // The insulin pump tank's most specific category holds insulin
      // syringes, but not the other way round
      expect(await getRelatedGmdnCodes([35839])).toEqual([38502]);
      expect(await getRelatedGmdnCodes([38502])).toEqual([35839]);
    });

    it("returns nothing for a term with no related terms", async () => {
      expect(await getRelatedGmdnCodes([14035])).toEqual([]);
    });

    it("returns nothing for no terms", async () => {
      expect(await getRelatedGmdnCodes([])).toEqual([]);
    });
  });

  // Contracts in the fake data, by GMDN term and supplier:
  //
  // | Contract | Terms        | Supplier |
  // | -------- | ------------ | -------- |
  // | FAKE0006 | 35198        | 13455    |
  // | FAKE0007 | 35839        | 95632    |
  // | FAKE0008 | 35198, 63088 | 45123    |
  // | FAKE0009 | 63088        | 45123    |
  // | FAKE0010 | 63088        |          |
  // | FAKE0011 | 63088        |          |
  // | FAKE0019 | 63088        | 13455    |
  // | FAKE0020 | 35198        | 45123    |
  // | FAKE0021 | 38502        | 95632    |
  // | FAKE0022 | 63088        | 13455    |
  // | FAKE0023 | 63088        | 13455    |
  // | FAKE0024 | 13680        | 30512    |
  // | FAKE0025 | 35242        | 30512    |
  //
  // 13455 has 3 aggregations for 35198 and 1 (Aorta BP Monitor) for 63088.
  // 45123 has 1 for 63088 and none for 35198. 95632 has 1 for 35839. 30512 has
  // 1, Lepton Series, for each of 13680, 35242 and 35282.
  describe("getProductTrustData", () => {
    it("counts the supplier's contracts for related terms only on the related card", async () => {
      const { exact, related } = await getProductTrustData({
        aggregationId: 10, // InsuFlow Pro
        gmdnCode: 35839,
        manufacturerId: 95632,
      });

      // FAKE0007 is for the pump tank, FAKE0021 for insulin syringes
      expect(exact.contractCount).toBe(1);
      expect(related.contractCount).toBe(1);
      expect(related.trustCount).toBe(1);
    });

    it("counts a single-term contract as exact when it's the supplier's only aggregation for the term", async () => {
      const { exact, related } = await getProductTrustData({
        aggregationId: 15, // Aorta BP Monitor
        gmdnCode: 63088,
        manufacturerId: 13455,
      });

      // FAKE0019, FAKE0022 and FAKE0023, with FAKE0006 for a related term
      expect(exact.contractCount).toBe(3);
      expect(related.contractCount).toBe(1);
    });

    it("counts a single-term contract as exact when the supplier has other aggregations for the term", async () => {
      const { exact, related } = await getProductTrustData({
        aggregationId: 13, // Heart Rate Monitor
        gmdnCode: 35198,
        manufacturerId: 13455,
      });

      // FAKE0006, though it could be for Heart Pro or Pacemaker instead
      expect(exact).toMatchObject({
        contractCount: 1,
        peopleCount: 4,
        trustCount: 3,
      });
      // Heart Pro and Pacemaker have the same term, Aorta BP Monitor a related
      // one. Guy's evidence for Aorta Solutions' BP monitoring systems as a
      // whole adds a person but not a trust, as Guy's is on Heart Pro too.
      expect(related).toMatchObject({
        contractCount: 3,
        peopleCount: 12,
        trustCount: 9,
      });
    });

    it("only counts contracts for the product's own device type when its aggregation spans several", async () => {
      const lepton = {
        aggregationId: 16, // Lepton Series
        manufacturerId: 30512,
      };

      // FAKE0024 is for the spirometer and FAKE0025 for the plethysmograph,
      // which isn't a related term
      const spirometer = await getProductTrustData({
        ...lepton,
        gmdnCode: 13680,
      });
      expect(spirometer.exact.contractCount).toBe(1);
      expect(spirometer.exact.trustCount).toBe(1);
      expect(spirometer.related.contractCount).toBe(0);

      const plethysmograph = await getProductTrustData({
        ...lepton,
        gmdnCode: 35242,
      });
      expect(plethysmograph.exact.contractCount).toBe(1);
      expect(plethysmograph.related.contractCount).toBe(0);
    });
  });

  describe("getProductRelatedContracts", () => {
    it("lists the contracts counted on the related card", async () => {
      const aggregation = {
        aggregationId: 13, // Heart Rate Monitor
        gmdnCode: 35198,
        manufacturerId: 13455,
      };
      const contracts = await getProductRelatedContracts(aggregation);
      const { related } = await getProductTrustData(aggregation);

      expect(contracts.map((c) => c.contractRef).sort()).toEqual([
        "FAKE0019",
        "FAKE0022",
        "FAKE0023",
      ]);
      expect(contracts).toHaveLength(related.contractCount);
      expect(contracts).toContainEqual({
        contractName: "Blood Pressure Monitoring Equipment",
        contractRef: "FAKE0019",
        primaryCategory: "Patient Monitoring Equipment",
        startDate: expect.any(Date) as Date,
        trust: "Baranduin Teaching Hospitals NHS Foundation Trust",
      });
    });
  });

  describe("getDeviceTypeTrustData", () => {
    it("only counts single-term contracts with a supplier of the term as exact", async () => {
      const { exact, related } = await getDeviceTypeTrustData(63088);

      // FAKE0009, FAKE0019, FAKE0022 and FAKE0023. FAKE0008 is for 2 terms
      // and FAKE0010 and FAKE0011 have no supplier, so they're related, as
      // are FAKE0006 and FAKE0020 for the related term.
      expect(exact.contractCount).toBe(4);
      expect(related.contractCount).toBe(5);
    });

    it("counts a contract as related when its supplier has no aggregation for the term", async () => {
      const { exact, related } = await getDeviceTypeTrustData(35198);

      // Only FAKE0006. 45123 has nothing for 35198, so FAKE0020 is related.
      expect(exact.contractCount).toBe(1);
      expect(related.contractCount).toBe(8);
    });

    it("only counts the supplier's evidence and contracts when given one", async () => {
      const { exact, related } = await getDeviceTypeTrustData(35198, 13455);

      expect(exact).toMatchObject({ contractCount: 1, trustCount: 7 });
      // Barts on Aorta BP Monitor, and Guy's for Aorta Solutions' BP
      // monitoring systems as a whole, a related term
      expect(related).toMatchObject({
        contractCount: 3,
        peopleCount: 2,
        trustCount: 5,
      });
    });

    it("counts the supplier's multi-term contracts as related", async () => {
      const { exact, related } = await getDeviceTypeTrustData(63088, 45123);

      // FAKE0009, with FAKE0008 for 2 terms and FAKE0020 for a related term
      expect(exact.contractCount).toBe(1);
      expect(related.contractCount).toBe(2);
    });
  });

  describe("getDeviceTypeTrustCards", () => {
    it.each([
      ["every supplier", undefined],
      ["a supplier", 13455],
    ])(
      "has a card for each trust counted on the exact card, for %s",
      async (_, manufacturerId) => {
        const cards = await getDeviceTypeTrustCards(35198, manufacturerId);
        const { exact } = await getDeviceTypeTrustData(35198, manufacturerId);
        const names = cards.map((card) => card.organisationName);

        expect(cards).toHaveLength(exact.trustCount);
        expect(names).toEqual(
          [...names].sort((a, b) => a.localeCompare(b, "en-GB")),
        );
        expect(
          cards.reduce((sum, card) => sum + card.procurementContractCount, 0),
        ).toBe(exact.contractCount);
      },
    );

    it("sums up the trust's evidence for every device of the type", async () => {
      const cards = await getDeviceTypeTrustCards(35198);

      expect(
        cards.find(
          (card) => card.organisationName === "Barts Health NHS Trust",
        ),
      ).toEqual({
        contactCount: 2,
        organisationId: expect.any(Number) as number,
        organisationName: "Barts Health NHS Trust",
        procured: true,
        procurementContractCount: 0,
        sharedDocuments: [{ count: 1, documentType: "Business case" }],
      });
    });

    it("returns nothing for a term with no devices or contracts", async () => {
      expect(await getDeviceTypeTrustCards(999999)).toEqual([]);
    });
  });

  describe("getDeviceTypeRelatedContracts", () => {
    it.each([
      ["every supplier", undefined],
      ["a supplier", 13455],
    ])(
      "lists the contracts counted on the related card, for %s",
      async (_, manufacturerId) => {
        const contracts = await getDeviceTypeRelatedContracts(
          35198,
          manufacturerId,
        );
        const { related } = await getDeviceTypeTrustData(35198, manufacturerId);

        expect(contracts).toHaveLength(related.contractCount);
      },
    );

    it("includes contracts for the term itself that aren't direct matches", async () => {
      const contracts = await getDeviceTypeRelatedContracts(35198);

      // 45123 has nothing for 35198, so FAKE0020 is related
      expect(contracts.map((c) => c.contractRef)).toContain("FAKE0020");
      expect(contracts.map((c) => c.contractRef)).not.toContain("FAKE0006");
    });
  });

  // Barts has evidence for Praxis & Co's cruciate-retaining total knees as a
  // whole. Praxis Total Knee is its only one, with evidence from NJR,
  // Northumbria and UHB, and the term has no related terms.
  describe("evidence added at Supplier + Device Type level", () => {
    it("is counted on the supplier's exact card", async () => {
      const { exact } = await getDeviceTypeTrustData(33665, 91326);

      expect(exact).toMatchObject({ peopleCount: 6, trustCount: 4 });
    });

    it("is counted on the device type's exact card", async () => {
      const { exact } = await getDeviceTypeTrustData(33665);

      expect(exact).toMatchObject({ peopleCount: 6, trustCount: 4 });
    });

    it("is counted on the related card of the supplier's branded devices, not their exact card", async () => {
      const { exact, related } = await getProductTrustData({
        aggregationId: 3, // Praxis Total Knee
        gmdnCode: 33665,
        manufacturerId: 91326,
      });

      expect(exact).toMatchObject({ peopleCount: 5, trustCount: 3 });
      expect(related).toMatchObject({ peopleCount: 1, trustCount: 1 });
    });

    it("gives the trust a card on the supplier's trusts page", async () => {
      const cards = await getDeviceTypeTrustCards(33665, 91326);

      expect(cards).toContainEqual(
        expect.objectContaining({
          contactCount: 1,
          organisationName: "Barts Health NHS Trust",
          sharedDocuments: [],
        }),
      );
    });
  });
});
