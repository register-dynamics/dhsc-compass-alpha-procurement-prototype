import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import app from "../app.js";
import { loginAndGetCookie } from "../tests/helpers.js";

// Heart rate monitor, which is in several categories
const deviceTypeId = "35198";
const deviceTypePath = `/category/9990/device-type/${deviceTypeId}`;

describe("Device type controller", () => {
  let cookies: string;

  const get = (path: string) => request(app).get(path).set("Cookie", cookies);
  const post = (path: string) => request(app).post(path).set("Cookie", cookies);

  const supplierPath = async () => {
    const response = await get(deviceTypePath);
    const match = new RegExp(`href="(${deviceTypePath}/supplier/\\d+)"`).exec(
      response.text,
    );
    if (!match) {
      throw new Error("No supplier link found");
    }
    return match[1];
  };

  beforeEach(async () => {
    cookies = await loginAndGetCookie();
  });

  it("GET a device type shows the path through the category in the URL", async () => {
    const response = await get(deviceTypePath);

    expect(response.status).toBe(200);
    expect(response.text).toContain('href="/search"');
    expect(response.text).toContain('href="/category/9986"');
    expect(response.text).toContain('href="/category/9990"');
  });

  it("GET a device type follows a different category when given one", async () => {
    const response = await get(`/category/2016/device-type/${deviceTypeId}`);

    expect(response.status).toBe(200);
    expect(response.text).toContain('href="/category/2143"');
    expect(response.text).not.toContain('href="/category/9986"');
  });

  it("GET a device type from an ancestor of its category works", async () => {
    const response = await get(`/category/9986/device-type/${deviceTypeId}`);

    expect(response.status).toBe(200);
  });

  it.each([
    ["an unknown category", `/category/999999/device-type/${deviceTypeId}`],
    ["a non-numeric category", `/category/abc/device-type/${deviceTypeId}`],
    ["a category it isn't in", `/category/10027/device-type/${deviceTypeId}`],
    ["an unknown device type", "/category/9990/device-type/999999"],
  ])("GET a device type with %s returns 404", async (_, path) => {
    const response = await get(path);

    expect(response.status).toBe(404);
  });

  it("GET a device type's supplier adds the device type to the path", async () => {
    const response = await get(await supplierPath());

    expect(response.status).toBe(200);
    expect(response.text).toContain('href="/category/9990"');
    expect(response.text).toContain(`href="${deviceTypePath}"`);
  });

  it("GET a device type's supplier returns 404 for a category it isn't in", async () => {
    const path = await supplierPath();
    const response = await get(
      path.replace("/category/9990", "/category/10027"),
    );

    expect(response.status).toBe(404);
  });

  it("no longer serves the old device type URL", async () => {
    const response = await get(`/device-type/${deviceTypeId}`);

    expect(response.status).toBe(404);
  });

  describe("a device type's supplier reached from search", () => {
    const searchSupplierPath = `/device-type/${deviceTypeId}/supplier/13455`;

    it("GET leads back to the search in the breadcrumbs, not the categories", async () => {
      const response = await get(`${searchSupplierPath}?q=heart&page=2`);

      expect(response.status).toBe(200);
      expect(response.text).toContain(
        'href="/search-results?q=heart&amp;page=2"',
      );

      expect(response.text).toContain("Aorta Solutions");
      expect(response.text).toContain("Heart rate monitor");
    });

    it("GET without a search leads back to the search page", async () => {
      const response = await get(searchSupplierPath);

      expect(response.status).toBe(200);
      expect(response.text).toContain('href="/search"');
    });

    it("GET links its products by their search path, keeping the search", async () => {
      const response = await get(`${searchSupplierPath}?q=heart`);

      expect(response.text).toContain(
        'href="/device-type/35198/supplier/13455/product/13?q=heart"',
      );
    });

    it("GET shows the same trust data as when browsing", async () => {
      const [fromSearch, fromBrowse] = await Promise.all([
        get(searchSupplierPath),
        get(`${deviceTypePath}/supplier/13455`),
      ]);

      expect(fromSearch.text).toContain(
        "7 trusts have Aorta Solutions Heart rate monitor experience",
      );
      expect(fromBrowse.text).toContain(
        "7 trusts have Aorta Solutions Heart rate monitor experience",
      );
    });

    it.each([
      ["an unknown device type", "/device-type/999999/supplier/13455"],
      ["a non-numeric device type", "/device-type/abc/supplier/13455"],
      ["an unknown supplier", `/device-type/${deviceTypeId}/supplier/999999`],
      ["a non-numeric supplier", `/device-type/${deviceTypeId}/supplier/abc`],
    ])("GET with %s returns 404", async (_, path) => {
      const response = await get(path);

      expect(response.status).toBe(404);
    });
  });

  describe("available trust data", () => {
    const cardHeadings = (html: string) =>
      [...html.matchAll(/nhsuk-card__heading[^>]*>\s*([^<]+?)\s*</g)].map(
        ([, heading]) => heading,
      );

    it("GET a device type shows trust data for it and related types", async () => {
      const response = await get(deviceTypePath);

      expect(cardHeadings(response.text)).toEqual([
        "7 trusts have experience with this type of device",
        "9 trusts have experience with devices in the same or related categories",
      ]);
    });

    it("GET a device type's supplier shows trust data for that supplier", async () => {
      const response = await get(`${deviceTypePath}/supplier/13455`);

      expect(cardHeadings(response.text)).toEqual([
        "7 trusts have Aorta Solutions Heart rate monitor experience",
        // Guy's has evidence for Aorta Solutions' BP monitoring systems as a
        // whole, a related term
        "5 trusts have experience with Aorta Solutions devices in the same or related categories",
      ]);
    });

    it("GET a product shows trust data for it and the supplier's related devices", async () => {
      const response = await get(`${deviceTypePath}/supplier/13455/product/13`);

      expect(cardHeadings(response.text)).toEqual([
        "3 trusts have experience with Heart Rate Monitor",
        "9 trusts have experience with Aorta Solutions devices in the same or related categories",
      ]);
    });

    it("GET a product links to its related trusts within the same path", async () => {
      const productPath = `${deviceTypePath}/supplier/13455/product/13`;
      const response = await get(productPath);

      expect(response.text).toContain(`href="${productPath}/related-trusts"`);
    });
  });

  describe("related trusts pages", () => {
    const productPath = `${deviceTypePath}/supplier/13455/product/13`;
    const searchProductPath = `/device-type/${deviceTypeId}/supplier/13455/product/13`;

    const contractNames = (html: string) =>
      [
        ...html.matchAll(
          /role="rowheader"[\s\S]*?<a [^>]*>\s*([^<]+?)\s*<\/a>/g,
        ),
      ].map(([, name]) => name);

    it("GET related trusts lists the related contracts, most recent first", async () => {
      const response = await get(`${productPath}/related-trusts`);

      expect(response.status).toBe(200);
      expect(response.text).toContain("Showing 3 contracts.");
      expect(response.text).toContain(
        "Most recent contracts are listed first.",
      );
      expect(contractNames(response.text)).toEqual([
        "WAH - Cardiology - Ambulatory Blood Pressure Monitors",
        "Blood Pressure Monitoring Equipment",
        "Vital Signs Monitoring - Aorta",
      ]);
      expect(response.text).toContain("February 2026");
      expect(response.text).toContain(`href="${productPath}"`);
    });

    it("GET related trusts filters by category and keeps the filter when sorting", async () => {
      const response = await get(
        `${productPath}/related-trusts?category=Patient%20Monitoring%20Equipment&category=Unknown`,
      );

      expect(response.text).toContain("Filter by category (1 applied)");
      expect(response.text).toContain("Showing 2 of 3 contracts.");
      expect(contractNames(response.text)).toEqual([
        "Blood Pressure Monitoring Equipment",
        "Vital Signs Monitoring - Aorta",
      ]);
      expect(response.text).toContain(
        'href="?category=Patient+Monitoring+Equipment&amp;sort=trust&amp;order=ascending"',
      );
    });

    it("GET related trusts sorts by the column in the URL", async () => {
      const response = await get(
        `${productPath}/related-trusts?sort=trust&order=descending`,
      );

      expect(response.text).toContain("Contracts are listed Z to A by trust.");
      // Whitwell, Waymeet, then Baranduin
      expect(contractNames(response.text)).toEqual([
        "WAH - Cardiology - Ambulatory Blood Pressure Monitors",
        "Vital Signs Monitoring - Aorta",
        "Blood Pressure Monitoring Equipment",
      ]);
    });

    it("GET related trusts from search keeps the search on every link", async () => {
      const response = await get(
        `${searchProductPath}/related-trusts?q=heart&page=2`,
      );

      expect(response.status).toBe(200);
      expect(response.text).toContain("/search-results?q=heart&amp;page=2");
      expect(response.text).toContain(
        `href="${searchProductPath}?q=heart&amp;page=2"`,
      );
      expect(response.text).toContain(
        'href="?q=heart&amp;page=2&amp;sort=trust&amp;order=ascending"',
      );
      expect(response.text).toContain(
        '<input type="hidden" name="q" value="heart">',
      );
      expect(response.text).toContain(
        `href="${searchProductPath}/related-trusts/contract/FAKE0022?q=heart&amp;page=2"`,
      );
    });

    it("GET related trusts links each contract to its page", async () => {
      const response = await get(`${productPath}/related-trusts`);

      for (const contractRef of ["FAKE0019", "FAKE0022", "FAKE0023"]) {
        expect(response.text).toContain(
          `href="${productPath}/related-trusts/contract/${contractRef}"`,
        );
      }
    });

    it("GET a related contract shows what Atamis holds for it", async () => {
      const response = await get(
        `${productPath}/related-trusts/contract/FAKE0019`,
      );

      expect(response.status).toBe(200);
      for (const text of [
        "Blood Pressure Monitoring Equipment",
        "Baranduin Teaching Hospitals NHS Foundation Trust",
        "Patient Monitoring Equipment",
        "BTH Cardiology",
        "Aorta Solutions Ltd",
        "1 April 2025",
        "31 March 2028",
        "Imogen Bracegirdle",
        "Fancy Belshaw",
      ]) {
        expect(response.text).toContain(text);
      }
      // It has no published notice
      expect(response.text).not.toContain(
        "Link to the published contract notice",
      );
      expect(response.text).toContain(`href="${productPath}"`);
      expect(response.text).toContain(`href="${productPath}/related-trusts"`);
    });

    it("GET a related contract from search leads back to the search", async () => {
      const response = await get(
        `${searchProductPath}/related-trusts/contract/FAKE0019?q=heart`,
      );

      expect(response.status).toBe(200);
      expect(response.text).toContain('href="/search-results?q=heart"');
      expect(response.text).toContain(
        `href="${searchProductPath}/related-trusts?q=heart"`,
      );
    });

    it.each([
      [
        "a contract it doesn't list",
        `${productPath}/related-trusts/contract/FAKE0001`,
      ],
      ["an unknown contract", `${productPath}/related-trusts/contract/NOTHING`],
      [
        "the wrong supplier",
        "/device-type/35198/supplier/45123/product/Heart%20Rate%20Monitor/related-trusts/contract/FAKE0019",
      ],
    ])("GET a related contract with %s returns 404", async (_, path) => {
      expect((await get(path)).status).toBe(404);
    });

    it("GET related trusts for a product with none says so", async () => {
      const response = await get(
        "/device-type/63492/supplier/45273/product/5/related-trusts",
      );

      expect(response.status).toBe(200);
      expect(response.text).toContain(
        "There are no contracts with Epsilon tech Ltd in the same or related categories.",
      );
    });

    it.each([
      [
        "the wrong supplier",
        "/device-type/35198/supplier/45123/product/13/related-trusts",
      ],
      [
        "an unknown product",
        "/device-type/35198/supplier/13455/product/999999/related-trusts",
      ],
      [
        "a category it isn't in",
        "/category/10027/device-type/35198/supplier/13455/product/13/related-trusts",
      ],
    ])("GET related trusts with %s returns 404", async (_, path) => {
      expect((await get(path)).status).toBe(404);
    });
  });

  describe("device type trusts pages", () => {
    const cardHeadings = (html: string) =>
      [...html.matchAll(/nhsuk-card__heading[^>]*>\s*([^<]+?)\s*</g)].map(
        ([, heading]) => heading,
      );

    it("GET a device type links to its trusts and related trusts", async () => {
      const response = await get(deviceTypePath);

      expect(response.text).toContain(`href="${deviceTypePath}/trusts"`);
      expect(response.text).toContain(
        `href="${deviceTypePath}/related-trusts"`,
      );
    });

    it("GET trusts has a card for each trust on the device type page's card", async () => {
      const response = await get(`${deviceTypePath}/trusts`);
      const headings = cardHeadings(response.text);

      expect(response.status).toBe(200);
      expect(headings).toHaveLength(7);
      expect(headings).toContain("Barts Health NHS Trust");
      expect(response.text).toContain("A to Z by trust");
      // Marking as useful is for 1 device
      expect(response.text).not.toContain("mark-useful-button");
      expect(response.text).toContain(`href="${deviceTypePath}"`);
    });

    it("GET related trusts lists the device type page's related contracts", async () => {
      const response = await get(`${deviceTypePath}/related-trusts`);

      expect(response.status).toBe(200);
      expect(response.text).toContain("Showing 8 contracts.");
      expect(response.text).toContain(
        "Most recent contracts are listed first.",
      );
      expect(response.text).toContain(`href="${deviceTypePath}"`);
    });

    it("GET related trusts keeps the filter when sorting", async () => {
      const response = await get(
        `${deviceTypePath}/related-trusts?category=Patient%20Monitoring%20Equipment`,
      );

      expect(response.text).toContain("Filter by category (1 applied)");
      expect(response.text).toContain(
        'href="?category=Patient+Monitoring+Equipment&amp;sort=trust&amp;order=ascending"',
      );
    });

    it("GET a related contract shows it beneath the device type's related trusts", async () => {
      const relatedTrusts = await get(`${deviceTypePath}/related-trusts`);
      const contractPath = `${deviceTypePath}/related-trusts/contract/FAKE0019`;

      expect(relatedTrusts.text).toContain(`href="${contractPath}"`);

      const response = await get(contractPath);

      expect(response.status).toBe(200);
      expect(response.text).toContain("Blood Pressure Monitoring Equipment");
      expect(response.text).toContain(`href="${deviceTypePath}"`);
      expect(response.text).toContain(
        `href="${deviceTypePath}/related-trusts"`,
      );
    });

    it.each([
      [
        "a contract it doesn't list",
        `${deviceTypePath}/related-trusts/contract/FAKE0001`,
      ],
      [
        "a category it isn't in",
        `/category/10027/device-type/${deviceTypeId}/related-trusts/contract/FAKE0019`,
      ],
    ])("GET a related contract with %s returns 404", async (_, path) => {
      expect((await get(path)).status).toBe(404);
    });

    it.each([
      ["trusts", "an unknown category", "/category/999999"],
      ["trusts", "a category it isn't in", "/category/10027"],
      ["related-trusts", "an unknown category", "/category/999999"],
      ["related-trusts", "a category it isn't in", "/category/10027"],
    ])("GET %s with %s returns 404", async (page, _, categoryPath) => {
      const response = await get(
        `${categoryPath}/device-type/${deviceTypeId}/${page}`,
      );

      expect(response.status).toBe(404);
    });
  });

  describe("supplier trusts pages", () => {
    const supplierPath = `${deviceTypePath}/supplier/13455`;
    const searchSupplierPath = `/device-type/${deviceTypeId}/supplier/13455`;

    const cardHeadings = (html: string) =>
      [...html.matchAll(/nhsuk-card__heading[^>]*>\s*([^<]+?)\s*</g)].map(
        ([, heading]) => heading,
      );

    it("GET a supplier links to its trusts and related trusts", async () => {
      const response = await get(supplierPath);

      expect(response.text).toContain(`href="${supplierPath}/trusts"`);
      expect(response.text).toContain(`href="${supplierPath}/related-trusts"`);
    });

    it("GET a supplier from search links to its trusts, keeping the search", async () => {
      const response = await get(`${searchSupplierPath}?q=heart`);

      expect(response.text).toContain(
        `href="${searchSupplierPath}/trusts?q=heart"`,
      );
      expect(response.text).toContain(
        `href="${searchSupplierPath}/related-trusts?q=heart"`,
      );
    });

    it("GET trusts has a card for each trust on the supplier page's card", async () => {
      const response = await get(`${supplierPath}/trusts`);

      expect(response.status).toBe(200);
      expect(cardHeadings(response.text)).toHaveLength(7);
      expect(response.text).toContain("Heart rate monitor by Aorta Solutions");
      expect(response.text).not.toContain("mark-useful-button");
      expect(response.text).toContain(`href="${deviceTypePath}"`);
      expect(response.text).toContain(`href="${supplierPath}"`);
    });

    it("GET related trusts lists the supplier page's related contracts", async () => {
      const response = await get(`${supplierPath}/related-trusts`);

      expect(response.status).toBe(200);
      expect(response.text).toContain("Showing 3 contracts.");
      expect(response.text).toContain(`href="${supplierPath}"`);
    });

    it("GET trusts from search leads back to the search and the supplier", async () => {
      const response = await get(`${searchSupplierPath}/trusts?q=heart`);

      expect(response.status).toBe(200);
      expect(cardHeadings(response.text)).toHaveLength(7);
      expect(response.text).toContain('href="/search-results?q=heart"');
      expect(response.text).toContain(`href="${searchSupplierPath}?q=heart"`);
    });

    it("GET related trusts from search keeps the search on every link", async () => {
      const response = await get(
        `${searchSupplierPath}/related-trusts?q=heart`,
      );

      expect(response.status).toBe(200);
      expect(response.text).toContain("Showing 3 contracts.");
      expect(response.text).toContain(
        'href="?q=heart&amp;sort=trust&amp;order=ascending"',
      );
      expect(response.text).toContain(
        '<input type="hidden" name="q" value="heart">',
      );
    });

    it("GET a related contract shows it beneath the supplier's related trusts", async () => {
      const response = await get(
        `${supplierPath}/related-trusts/contract/FAKE0019`,
      );

      expect(response.status).toBe(200);
      expect(response.text).toContain("Blood Pressure Monitoring Equipment");
      expect(response.text).toContain(`href="${supplierPath}"`);
      expect(response.text).toContain(`href="${supplierPath}/related-trusts"`);
    });

    it("GET a related contract from search leads back to the search", async () => {
      const response = await get(
        `${searchSupplierPath}/related-trusts/contract/FAKE0019?q=heart`,
      );

      expect(response.status).toBe(200);
      expect(response.text).toContain('href="/search-results?q=heart"');
      expect(response.text).toContain(
        `href="${searchSupplierPath}/related-trusts?q=heart"`,
      );
    });

    it("GET a related contract the supplier's page doesn't list returns 404", async () => {
      const response = await get(
        `${supplierPath}/related-trusts/contract/FAKE0001`,
      );

      expect(response.status).toBe(404);
    });

    it.each([
      [
        "trusts",
        "a category it isn't in",
        "/category/10027/device-type/35198/supplier/13455",
      ],
      ["trusts", "an unknown supplier", `${deviceTypePath}/supplier/999999`],
      [
        "trusts",
        "an unknown supplier from search",
        "/device-type/35198/supplier/999999",
      ],
      [
        "related-trusts",
        "a category it isn't in",
        "/category/10027/device-type/35198/supplier/13455",
      ],
      [
        "related-trusts",
        "an unknown supplier",
        `${deviceTypePath}/supplier/999999`,
      ],
      [
        "related-trusts",
        "an unknown device type from search",
        "/device-type/999999/supplier/13455",
      ],
    ])("GET %s with %s returns 404", async (page, _, path) => {
      const response = await get(`${path}/${page}`);

      expect(response.status).toBe(404);
    });
  });

  describe("product pages", () => {
    const supplierPathFor = `${deviceTypePath}/supplier/13455`;
    const productPath = `${supplierPathFor}/product/13`;

    it("GET a product through a category shows the full path", async () => {
      const response = await get(productPath);

      expect(response.status).toBe(200);
      expect(response.text).toContain('href="/category/9990"');
      expect(response.text).toContain(`href="${deviceTypePath}"`);
      expect(response.text).toContain(`href="${supplierPathFor}"`);
      expect(response.text).toContain(`href="${productPath}/trusts"`);
      expect(response.text).not.toContain(`href="${productPath}"`);
    });

    it("GET a supplier page links to products within its own path", async () => {
      const response = await get(supplierPathFor);

      expect(response.text).toContain(`href="${supplierPathFor}/product/13"`);
    });

    it("GET a product's trusts through a category keeps the path", async () => {
      const response = await get(`${productPath}/trusts`);

      expect(response.status).toBe(200);
      expect(response.text).toContain(`href="${supplierPathFor}"`);
      expect(response.text).toContain(`href="${productPath}"`);
      expect(response.text).toContain('data-aggregation-id="13"');
    });

    it.each([
      ["a product the supplier doesn't make", `${supplierPathFor}/product/2`],
      ["an unknown product", `${supplierPathFor}/product/999999`],
      ["the wrong supplier", `${deviceTypePath}/supplier/65283/product/13`],
      [
        "the wrong device type",
        "/category/9990/device-type/63088/supplier/13455/product/13",
      ],
      [
        "a category it isn't in",
        "/category/10027/device-type/35198/supplier/13455/product/13",
      ],
    ])("GET a product with %s returns 404", async (_, path) => {
      expect((await get(path)).status).toBe(404);
      expect((await get(`${path}/trusts`)).status).toBe(404);
    });

    it("GET /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId from search links back to those results", async () => {
      const response = await get(
        "/device-type/63088/supplier/45123/product/8?q=blood%20kit&page=2&evil=1",
      );

      expect(response.status).toBe(200);
      expect(response.text).toContain("Search results");
      expect(response.text).toContain(
        "/search-results?q=blood%20kit&amp;page=2",
      );
      expect(response.text).toContain(
        "/device-type/63088/supplier/45123/product/8/trusts?q=blood%20kit&amp;page=2",
      );
      expect(response.text).not.toContain("evil");
    });

    it("GET /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId without a search falls back to search", async () => {
      const response = await get("/device-type/63088/supplier/45123/product/8");

      expect(response.status).toBe(200);
      expect(response.text).toContain('href="/search"');
      expect(response.text).not.toContain("/search-results");
    });

    it("GET a product through a category links to its device type and supplier", async () => {
      const response = await get(productPath);
      const summary = /nhsuk-summary-list[\s\S]*?<\/dl>/.exec(
        response.text,
      )?.[0];

      expect(summary).toContain(`<a href="${deviceTypePath}">`);
      expect(summary).toContain(`<a href="${supplierPathFor}">`);
    });

    it("GET a product from search links to its device type and supplier", async () => {
      const response = await get(
        "/device-type/63088/supplier/45123/product/8?q=kit",
      );
      const hrefs = /nhsuk-summary-list[\s\S]*?<\/dl>/
        .exec(response.text)?.[0]
        .match(/href="[^"]+"/g);

      expect(hrefs).toHaveLength(2);
      expect(hrefs?.[0]).toMatch(
        /^href="\/category\/\d+\/device-type\/63088"$/,
      );
      expect(hrefs?.[1]).toMatch(
        /^href="\/category\/\d+\/device-type\/63088\/supplier\/45123"$/,
      );

      const [, supplierHref] = /"(.+)"/.exec(hrefs?.[1] ?? "") ?? [];
      expect((await get(supplierHref)).status).toBe(200);
    });

    it("GET a product only in the Anatomical Specialty tree still links to its device type", async () => {
      const response = await get("/device-type/33665/supplier/91326/product/3");

      expect(response.text).toMatch(
        /href="\/category\/\d+\/device-type\/33665"/,
      );
    });

    it("GET /search-results passes the search on to supplier links", async () => {
      const response = await get("/search-results?q=blood");

      expect(response.text).toMatch(
        /href="\/device-type\/\d+\/supplier\/\d+\?q=blood"/,
      );
    });

    it.each([
      ["the wrong supplier", "/device-type/63088/supplier/13455/product/8"],
      ["the wrong device type", "/device-type/35198/supplier/45123/product/8"],
      [
        "a device type the aggregation isn't under",
        "/device-type/63088/supplier/30512/product/16",
      ],
    ])("GET a product from search with %s returns 404", async (_, path) => {
      expect((await get(path)).status).toBe(404);
      expect((await get(`${path}/trusts`)).status).toBe(404);
      expect((await get(`${path}/related-trusts`)).status).toBe(404);
    });

    it("no longer serves the old search product URL", async () => {
      const response = await get("/supplier/45123/product/8");

      expect(response.status).toBe(404);
    });

    it("GET a product from search leads back through its supplier page", async () => {
      const supplierPath = "/device-type/63088/supplier/45123";
      const response = await get(`${supplierPath}/product/8?q=kit`);

      expect(response.text).toContain(`href="${supplierPath}?q=kit"`);
    });

    // Lepton Series spans 3 device types, so its page is for the one in the URL
    it.each([
      ["13680", "Diagnostic spirometer, professional"],
      ["35242", "Whole-body plethysmograph"],
    ])(
      "GET a product spanning several device types from search shows device type %s",
      async (gmdnCode, gmdnTerm) => {
        const response = await get(
          `/device-type/${gmdnCode}/supplier/30512/product/16?q=lepton`,
        );
        const summary = /nhsuk-summary-list[\s\S]*?<\/dl>/.exec(
          response.text,
        )?.[0];

        expect(response.status).toBe(200);
        expect(summary).toContain(gmdnTerm);
        expect(summary).toMatch(
          new RegExp(`href="/category/\\d+/device-type/${gmdnCode}"`),
        );
        // FAKE0024 or FAKE0025, but not both
        expect(response.text).toContain(
          "1 trust has experience with Lepton Series",
        );
      },
    );
  });

  // The seed user is at Barts, and a contact on Heart Pro and on Praxis &
  // Co's total knees as a whole
  describe("add contact pages", () => {
    const aortaPath = `${deviceTypePath}/supplier/13455`;
    const pacemakerPath = `${aortaPath}/product/9`;
    const heartProPath = `${aortaPath}/product/7`;
    const praxisSearchPath = "/device-type/33665/supplier/91326";

    it("GET a product's add contact page shows the user's details", async () => {
      const response = await get(`${pacemakerPath}/add-contact`);

      expect(response.status).toBe(200);
      expect(response.text).toContain(
        "Add yourself as a contact for Pacemaker",
      );
      expect(response.text).toContain("Johnny Test");
      expect(response.text).toContain("test@example.com");
      expect(response.text).toContain("Barts Health NHS Trust");
      expect(response.text).toContain(`action="${pacemakerPath}/add-contact"`);
      expect(response.text).toContain(`href="${pacemakerPath}"`);
    });

    it("GET a product's add contact page from search keeps the search", async () => {
      const searchPath = "/device-type/35198/supplier/13455/product/9";
      const response = await get(`${searchPath}/add-contact?q=heart`);

      expect(response.status).toBe(200);
      expect(response.text).toContain(
        `action="${searchPath}/add-contact?q=heart"`,
      );
      expect(response.text).toContain(`href="${searchPath}?q=heart"`);
    });

    it("GET a supplier's add contact page names its devices of the type", async () => {
      const response = await get(`${aortaPath}/add-contact`);

      expect(response.status).toBe(200);
      expect(response.text).toContain(
        "Add yourself as a contact for Heart rate monitor by Aorta Solutions",
      );
      expect(response.text).toContain(`action="${aortaPath}/add-contact"`);
    });

    // From search, so the search is kept
    it.each([
      ["a product", "/device-type/35198/supplier/13455/product/7"],
      ["a supplier", praxisSearchPath],
    ])(
      "GET %s's add contact page sends a user who's already a contact back",
      async (_, path) => {
        const response = await get(`${path}/add-contact?q=x`);

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe(`${path}?q=x`);
      },
    );

    it("POST a product's add contact page changes nothing for a user who's already a contact", async () => {
      const response = await post(`${heartProPath}/add-contact`);

      expect(response.status).toBe(302);
      expect(response.headers.location).toBe(heartProPath);
    });

    it.each([
      ["a product", pacemakerPath],
      ["a supplier", aortaPath],
    ])(
      "GET %s's done page sends a user who isn't a contact back",
      async (_, path) => {
        const response = await get(`${path}/add-contact/done`);

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe(path);
      },
    );

    it("GET a product's done page links to the user's contact details", async () => {
      const response = await get(`${heartProPath}/add-contact/done`);

      expect(response.status).toBe(200);
      expect(response.text).toContain("Your details now appear on Heart Pro");
      expect(response.text).toContain(`href="${heartProPath}/trust/3"`);
    });

    it("GET a supplier's done page links back to it", async () => {
      const response = await get(`${praxisSearchPath}/add-contact/done`);

      expect(response.status).toBe(200);
      expect(response.text).toContain(
        "Your details now appear on Cruciate-retaining total knee prosthesis by Praxis &amp; Co",
      );
      expect(response.text).toContain(`href="${praxisSearchPath}"`);
    });

    it.each([
      ["a product the supplier doesn't make", `${aortaPath}/product/2`],
      ["an unknown supplier", `${deviceTypePath}/supplier/999999`],
      [
        "a category it isn't in",
        "/category/10027/device-type/35198/supplier/13455",
      ],
    ])("returns 404 for %s", async (_, path) => {
      expect((await get(`${path}/add-contact`)).status).toBe(404);
      expect((await post(`${path}/add-contact`)).status).toBe(404);
      expect((await get(`${path}/add-contact/done`)).status).toBe(404);
      expect((await get(`${path}/remove-contact`)).status).toBe(404);
      expect((await post(`${path}/remove-contact`)).status).toBe(404);
    });

    it("GET a trust's page for a product lets the user remove themselves from their card", async () => {
      const response = await get(`${heartProPath}/trust/3`);

      expect(response.status).toBe(200);
      expect(response.text).toContain(`href="${heartProPath}/remove-contact"`);
      expect(response.text).toContain(
        'Remove<span class="nhsuk-u-visually-hidden"> yourself as a contact (Johnny Test)</span>',
      );
    });

    it("GET another trust's page for a product has nothing to remove", async () => {
      // Northumbria
      const response = await get(`${heartProPath}/trust/7`);

      expect(response.status).toBe(200);
      expect(response.text).not.toContain("/remove-contact");
    });

    it("GET a product's remove contact page goes back to the user's card", async () => {
      const response = await get(`${heartProPath}/remove-contact`);

      expect(response.status).toBe(200);
      expect(response.text).toContain(
        "Remove yourself as a contact for Heart Pro",
      );
      expect(response.text).toContain(`href="${heartProPath}/trust/3"`);
      expect(response.text).toContain(
        `action="${heartProPath}/remove-contact"`,
      );
    });

    it("GET a product's remove contact page sends a user who isn't a contact back", async () => {
      const response = await get(`${pacemakerPath}/remove-contact`);

      expect(response.status).toBe(302);
      expect(response.headers.location).toBe(pacemakerPath);
    });

    // Removing a contact is tested in the evidence service, in transactions
    // that are rolled back, for the same reason as adding one
    it("POST a product's remove contact page changes nothing for a user who isn't a contact", async () => {
      const response = await post(`${pacemakerPath}/remove-contact`);

      expect(response.status).toBe(302);
      expect(response.headers.location).toBe(pacemakerPath);
    });

    // Adding a contact is tested in the evidence service, in transactions
    // that are rolled back. Doing it here would commit it to the database
    // other test files are reading at the same time.
    it("POST a supplier's add contact page changes nothing for a user who's already a contact", async () => {
      const response = await post(`${praxisSearchPath}/add-contact`);

      expect(response.status).toBe(302);
      expect(response.headers.location).toBe(praxisSearchPath);
    });

    it.each([
      ["isn't", aortaPath, true],
      ["is already", praxisSearchPath, false],
    ])(
      "GET a supplier's page for a user who %s a contact",
      async (_, path, showsButton) => {
        const response = await get(path);

        expect(response.status).toBe(200);
        expect(
          response.text.includes("Add me as a contact for this device"),
        ).toBe(showsButton);
      },
    );
  });
});
