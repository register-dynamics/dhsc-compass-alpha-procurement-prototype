import { describe, expect, it } from "vitest";

import { getSuppliersForDeviceType } from "./supplierService.js";

// These run against the fake data
describe("Supplier service", () => {
  describe("getSuppliersForDeviceType", () => {
    it("counts trusts with evidence for the supplier's devices of the type as a whole", async () => {
      // NJR, Northumbria and UHB on Praxis Total Knee, and Barts for the
      // knees as a whole
      expect(await getSuppliersForDeviceType(33665)).toEqual([
        {
          deviceCount: 1,
          manOrganisationName: "Praxis & Co",
          manufacturerId: 91326,
          trustCount: 4,
        },
      ]);
    });

    it("only counts evidence for a supplier's devices as a whole for that supplier", async () => {
      expect(await getSuppliersForDeviceType(63088)).toEqual([
        // Barts on Aorta BP Monitor, and Guy's for Aorta Solutions' BP
        // monitoring systems as a whole
        expect.objectContaining({ manufacturerId: 13455, trustCount: 2 }),
        // Portsmouth on Blood Pressure Kit
        expect.objectContaining({ manufacturerId: 45123, trustCount: 1 }),
        // Barts and Guy's on GlucoSense
        expect.objectContaining({ manufacturerId: 55623, trustCount: 2 }),
      ]);
    });
  });
});
