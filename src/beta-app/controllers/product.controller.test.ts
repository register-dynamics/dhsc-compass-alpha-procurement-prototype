import { Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  postMarkUseful,
  postProductAddContact,
  postProductRemoveContact,
  postUnmarkUseful,
  renderProduct,
  renderProductAddContact,
  renderProductAddContactDone,
  renderProductInCategory,
  renderProductTrustExperience,
} from "./product.controller.js";

const { countMock, deleteFromMock, insertIntoMock, maxMock, selectFromMock } =
  vi.hoisted(() => ({
    countMock: vi.fn(),
    deleteFromMock: vi.fn(),
    insertIntoMock: vi.fn(),
    maxMock: vi.fn(),
    selectFromMock: vi.fn(),
  }));

vi.mock("../database/client.js", () => ({
  db: {
    deleteFrom: deleteFromMock,
    fn: {
      count: countMock,
      max: maxMock,
    },
    insertInto: insertIntoMock,
    selectFrom: selectFromMock,
    withSchema: vi.fn().mockReturnThis(),
  },
}));

const {
  addUserAsContactMock,
  getAggregationWithIdMock,
  getContractsForTrustAndProductMock,
  getProductTrustDataMock,
  getSupplierInCategoryMock,
  getSupplierInSearchMock,
  getTrustExperienceForAggregationMock,
  removeUserAsContactMock,
  userHasContactForAggregationMock,
} = vi.hoisted(() => ({
  addUserAsContactMock: vi.fn(),
  getAggregationWithIdMock: vi.fn(),
  getContractsForTrustAndProductMock: vi.fn(),
  getProductTrustDataMock: vi.fn(),
  getSupplierInCategoryMock: vi.fn(),
  getSupplierInSearchMock: vi.fn(),
  getTrustExperienceForAggregationMock: vi.fn(),
  removeUserAsContactMock: vi.fn(),
  userHasContactForAggregationMock: vi.fn(),
}));

vi.mock("../services/productsService.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/productsService.js")>()),
  getAggregationWithId: getAggregationWithIdMock,
  getTrustExperienceForAggregation: getTrustExperienceForAggregationMock,
}));

vi.mock("../services/evidenceService.js", () => ({
  addUserAsContact: addUserAsContactMock,
  removeUserAsContact: removeUserAsContactMock,
  userHasContactForAggregation: userHasContactForAggregationMock,
}));

vi.mock("../services/atamisService.js", () => ({
  getContractsForTrustAndProduct: getContractsForTrustAndProductMock,
}));

vi.mock("../services/trustDataService.js", () => ({
  getProductTrustData: getProductTrustDataMock,
}));

vi.mock("./deviceType.controller.js", () => ({
  getSupplierInCategory: getSupplierInCategoryMock,
  getSupplierInSearch: getSupplierInSearchMock,
}));

// The supplier page for device type 40 from supplier 3, reached from search
const supplierPage = (overrides: Record<string, unknown> = {}) => ({
  breadcrumbs: [
    { href: "/", text: "Home" },
    { href: "/search", text: "Search" },
  ],
  devices: [
    { aggregationId: 21, aggregationName: "Pump", href: "", trustCount: 0 },
  ],
  deviceTypeId: 40,
  deviceTypePath: "/category/7/device-type/40",
  gmdnTerm: "Infusion pump",
  searchQueryString: "",
  supplier: { manOrganisationName: "Acme Medical", manufacturerId: 3 },
  supplierPath: "/device-type/40/supplier/3",
  ...overrides,
});

const productParams = {
  aggregationId: "21",
  deviceTypeId: "40",
  supplierId: "3",
};

// Aggregation 21, "Pump", from supplier 3, with its products of device type 40
const pumpAggregation = (
  products: unknown[] = [{ aggregationId: 21, deviceId: 5, manufacturerId: 3 }],
) => ({
  aggregation: {
    aggregationId: 21,
    aggregationName: "Pump",
    aggregationType: "model",
    deviceId: 5,
    manufacturerId: 3,
  },
  products,
});

const notFound = () => {
  const render = vi.fn();
  const status = vi.fn().mockReturnValue({ render });
  return { render, res: { status } as unknown as Response, status };
};

describe("Product controller", () => {
  beforeEach(() => {
    countMock.mockReset();
    deleteFromMock.mockReset();
    insertIntoMock.mockReset();
    maxMock.mockReset();
    selectFromMock.mockReset();
    getAggregationWithIdMock.mockReset();
    getProductTrustDataMock.mockReset();
    getSupplierInCategoryMock.mockReset();
    getSupplierInSearchMock.mockReset();
    getTrustExperienceForAggregationMock.mockReset();
    getContractsForTrustAndProductMock.mockReset();
    userHasContactForAggregationMock.mockReset();
    addUserAsContactMock.mockReset();
    removeUserAsContactMock.mockReset();

    countMock.mockReturnValue({
      as: vi.fn().mockReturnValue("totalUsefulCount"),
    });
    maxMock.mockReturnValue({
      as: vi.fn().mockReturnValue("hasUserMarkedUseful"),
    });
  });

  it.each([
    ["the aggregation ID is invalid", { aggregationId: "abc" }],
    ["the supplier ID is invalid", { supplierId: "abc" }],
    ["the device type ID is invalid", { deviceTypeId: "abc" }],
  ])(
    "GET /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId returns 404 when %s",
    async (_, params) => {
      const { render, res, status } = notFound();

      await renderProduct(
        {
          params: { ...productParams, ...params },
          query: {},
        } as unknown as Request,
        res,
      );

      expect(status).toHaveBeenCalledWith(404);
      expect(render).toHaveBeenCalledWith("not-found");
      expect(getSupplierInSearchMock).not.toHaveBeenCalled();
      expect(getAggregationWithIdMock).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["the supplier page doesn't exist", undefined],
    [
      "the aggregation isn't one of the supplier's devices of the type",
      supplierPage({
        devices: [
          {
            aggregationId: 22,
            aggregationName: "Other",
            href: "",
            trustCount: 0,
          },
        ],
      }),
    ],
  ])(
    "GET /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId returns 404 when %s",
    async (_, page) => {
      getSupplierInSearchMock.mockResolvedValue(page);
      const { render, res, status } = notFound();

      await renderProduct(
        { params: productParams, query: {} } as unknown as Request,
        res,
      );

      expect(status).toHaveBeenCalledWith(404);
      expect(render).toHaveBeenCalledWith("not-found");
      expect(getAggregationWithIdMock).not.toHaveBeenCalled();
    },
  );

  it("GET /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId returns 404 when the aggregation has no products of the type", async () => {
    getSupplierInSearchMock.mockResolvedValue(supplierPage());
    getAggregationWithIdMock.mockResolvedValue(pumpAggregation([]));
    const { render, res, status } = notFound();

    await renderProduct(
      { params: productParams, query: {} } as unknown as Request,
      res,
    );

    expect(getAggregationWithIdMock).toHaveBeenCalledWith(21, 3, 40);
    expect(status).toHaveBeenCalledWith(404);
    expect(render).toHaveBeenCalledWith("not-found");
    expect(getProductTrustDataMock).not.toHaveBeenCalled();
  });

  it("GET /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId renders the product for the device type in the URL", async () => {
    const trustData = {
      contractCount: 2,
      documentCounts: [{ count: 2, documentType: "Business case" }],
      peopleCount: 7,
      trustCount: 4,
    };
    const relatedTrustData = {
      contractCount: 5,
      documentCounts: [],
      peopleCount: 3,
      trustCount: 6,
    };
    getSupplierInSearchMock.mockResolvedValue(
      supplierPage({
        breadcrumbs: [
          { href: "/", text: "Home" },
          { href: "/search-results?q=pump", text: "Search results" },
        ],
        searchQueryString: "?q=pump",
      }),
    );
    getAggregationWithIdMock.mockResolvedValue(pumpAggregation());
    getProductTrustDataMock.mockResolvedValue({
      exact: trustData,
      related: relatedTrustData,
    });

    const render = vi.fn();
    await renderProduct(
      {
        params: productParams,
        query: { q: "pump" },
        session: {},
      } as unknown as Request,
      { render } as unknown as Response,
    );

    expect(getProductTrustDataMock).toHaveBeenCalledWith({
      aggregationId: 21,
      gmdnCode: 40,
      manufacturerId: 3,
    });
    expect(userHasContactForAggregationMock).not.toHaveBeenCalled();
    expect(render).toHaveBeenCalledWith("product", {
      addContactHref:
        "/device-type/40/supplier/3/product/21/add-contact?q=pump",
      breadcrumbs: [
        { href: "/", text: "Home" },
        { href: "/search-results?q=pump", text: "Search results" },
        { href: "/device-type/40/supplier/3?q=pump", text: "Acme Medical" },
      ],
      deviceTypeHref: "/category/7/device-type/40",
      productAggregation: {
        aggregationName: "Pump",
        deviceType: "Infusion pump",
        relatedTrustData,
        supplierName: "Acme Medical",
        trustData,
      },
      relatedTrustsHref:
        "/device-type/40/supplier/3/product/21/related-trusts?q=pump",
      supplierHref: "/category/7/device-type/40/supplier/3",
      trustsHref: "/device-type/40/supplier/3/product/21/trusts?q=pump",
      userDoesNotHaveContactAdded: true,
    });
  });

  it.each([
    ["is already a contact", true, false],
    ["isn't a contact yet", false, true],
  ])(
    "GET /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId checks whether the signed in user %s",
    async (_, userHasContact, userDoesNotHaveContactAdded) => {
      const emptyTrustData = {
        contractCount: 0,
        documentCounts: [],
        peopleCount: 0,
        trustCount: 0,
      };
      getSupplierInSearchMock.mockResolvedValue(supplierPage());
      getAggregationWithIdMock.mockResolvedValue(pumpAggregation());
      getProductTrustDataMock.mockResolvedValue({
        exact: emptyTrustData,
        related: emptyTrustData,
      });
      userHasContactForAggregationMock.mockResolvedValue(userHasContact);

      const render = vi.fn();
      await renderProduct(
        {
          params: productParams,
          query: {},
          session: {},
          user: { id: 12 },
        } as unknown as Request,
        { render } as unknown as Response,
      );

      expect(userHasContactForAggregationMock).toHaveBeenCalledWith(12, 21);
      expect(render).toHaveBeenCalledWith(
        "product",
        expect.objectContaining({ userDoesNotHaveContactAdded }),
      );
    },
  );

  it("GET /category/:categoryId/device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId links within its own path", async () => {
    const emptyTrustData = {
      contractCount: 0,
      documentCounts: [],
      peopleCount: 0,
      trustCount: 0,
    };
    getSupplierInCategoryMock.mockResolvedValue(
      supplierPage({ supplierPath: "/category/7/device-type/40/supplier/3" }),
    );
    getAggregationWithIdMock.mockResolvedValue(pumpAggregation());
    getProductTrustDataMock.mockResolvedValue({
      exact: emptyTrustData,
      related: emptyTrustData,
    });

    const render = vi.fn();
    await renderProductInCategory(
      {
        params: { ...productParams, categoryId: "7" },
        query: {},
        session: {},
      } as unknown as Request,
      { render } as unknown as Response,
    );

    expect(getSupplierInSearchMock).not.toHaveBeenCalled();
    expect(render).toHaveBeenCalledWith(
      "product",
      expect.objectContaining({
        deviceTypeHref: "/category/7/device-type/40",
        supplierHref: "/category/7/device-type/40/supplier/3",
        trustsHref: "/category/7/device-type/40/supplier/3/product/21/trusts",
      }),
    );
  });

  it("GET /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId/trust/:trustId returns 404 when the trust ID is invalid", async () => {
    getSupplierInSearchMock.mockResolvedValue(supplierPage());
    getAggregationWithIdMock.mockResolvedValue(pumpAggregation());
    const { render, res, status } = notFound();

    await renderProductTrustExperience(
      {
        params: { ...productParams, trustId: "abc" },
        query: {},
      } as unknown as Request,
      res,
    );

    expect(status).toHaveBeenCalledWith(404);
    expect(render).toHaveBeenCalledWith("not-found");
    expect(getTrustExperienceForAggregationMock).not.toHaveBeenCalled();
  });

  it("GET /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId/trust/:trustId returns 404 when the trust is not found", async () => {
    getSupplierInSearchMock.mockResolvedValue(supplierPage());
    getAggregationWithIdMock.mockResolvedValue(pumpAggregation());
    getTrustExperienceForAggregationMock.mockResolvedValue(undefined);
    const { render, res, status } = notFound();

    await renderProductTrustExperience(
      {
        params: { ...productParams, trustId: "99" },
        query: {},
      } as unknown as Request,
      res,
    );

    expect(getTrustExperienceForAggregationMock).toHaveBeenCalledWith(
      21,
      99,
      undefined,
    );
    expect(status).toHaveBeenCalledWith(404);
    expect(render).toHaveBeenCalledWith("not-found");
  });

  it("GET /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId/trust/:trustId renders the trust's experience with breadcrumbs", async () => {
    const trustExperience = {
      organisationId: 7,
      organisationName: "Barts Health NHS Trust",
      people: [],
      procured: true,
    };
    const contracts = [
      {
        businessUnit: "Diabetes",
        contractName: "Insulin pumps",
        contractRef: "C1",
        owner: "Daniel Okoro",
        procurementDeliveryLead: "Alice Smith",
      },
    ];
    getSupplierInSearchMock.mockResolvedValue(supplierPage());
    getAggregationWithIdMock.mockResolvedValue(pumpAggregation());
    getTrustExperienceForAggregationMock.mockResolvedValue(trustExperience);
    getContractsForTrustAndProductMock.mockResolvedValue(contracts);

    const render = vi.fn();
    await renderProductTrustExperience(
      {
        params: { ...productParams, trustId: "7" },
        query: {},
        user: { id: 12 },
      } as unknown as Request,
      { render } as unknown as Response,
    );

    expect(getContractsForTrustAndProductMock).toHaveBeenCalledWith(
      { aggregationId: 21, gmdnCode: 40, manufacturerId: 3 },
      "Barts Health NHS Trust",
    );
    expect(render).toHaveBeenCalledWith("product/trust", {
      aggregationId: 21,
      aggregationName: "Pump",
      breadcrumbs: [
        { href: "/", text: "Home" },
        { href: "/search", text: "Search" },
        { href: "/device-type/40/supplier/3", text: "Acme Medical" },
        { href: "/device-type/40/supplier/3/product/21", text: "Pump" },
        {
          href: "/device-type/40/supplier/3/product/21/trusts",
          text: "Trusts sharing experience with this device",
        },
      ],
      contracts,
      removeContactHref: "/device-type/40/supplier/3/product/21/remove-contact",
      supplierName: "Acme Medical",
      trustExperience,
    });
  });

  it("GET /product/mark-useful should mark evidence as useful", async () => {
    const insertQuery = {
      execute: vi.fn().mockResolvedValue(undefined),
      values: vi.fn().mockReturnThis(),
    };
    const linkQuery = {
      executeTakeFirst: vi
        .fn()
        .mockResolvedValue({ aggregationEvidenceId: 78 }),
      select: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    const countQuery = {
      execute: vi.fn().mockResolvedValue([{ count: 4 }]),
      select: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    insertIntoMock.mockReturnValue(insertQuery);
    selectFromMock
      .mockReturnValueOnce(linkQuery)
      .mockReturnValueOnce(countQuery);
    countMock.mockReturnValue({ as: vi.fn().mockReturnValue("count") });

    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    await postMarkUseful(
      {
        body: { aggregationId: "21", evidenceId: "12" },
        user: { id: 56 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(selectFromMock).toHaveBeenNthCalledWith(1, "aggregation_evidence");
    expect(linkQuery.where).toHaveBeenNthCalledWith(
      1,
      "aggregationId",
      "=",
      21,
    );
    expect(linkQuery.where).toHaveBeenNthCalledWith(2, "evidenceId", "=", 12);
    expect(insertIntoMock).toHaveBeenCalledWith("aggregation_evidence_useful");
    expect(insertQuery.values).toHaveBeenCalledWith({
      aggregationEvidenceId: 78,
      userId: 56,
    });
    expect(countQuery.where).toHaveBeenCalledWith(
      "aggregationEvidenceId",
      "=",
      78,
    );
    expect(status).toHaveBeenCalledWith(200);
    expect(send).toHaveBeenCalledWith({ count: 4 });
  });

  it("GET /product/unmark-useful should unmark evidence as useful", async () => {
    const deleteQuery = {
      execute: vi.fn().mockResolvedValue(undefined),
      where: vi.fn().mockReturnThis(),
    };
    const linkQuery = {
      executeTakeFirst: vi
        .fn()
        .mockResolvedValue({ aggregationEvidenceId: 78 }),
      select: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    const countQuery = {
      execute: vi.fn().mockResolvedValue([{ count: 2 }]),
      select: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    deleteFromMock.mockReturnValue(deleteQuery);
    selectFromMock
      .mockReturnValueOnce(linkQuery)
      .mockReturnValueOnce(countQuery);
    countMock.mockReturnValue({ as: vi.fn().mockReturnValue("count") });

    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    await postUnmarkUseful(
      {
        body: { aggregationId: 21, evidenceId: 12 },
        user: { id: 56 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(linkQuery.where).toHaveBeenNthCalledWith(
      1,
      "aggregationId",
      "=",
      21,
    );
    expect(linkQuery.where).toHaveBeenNthCalledWith(2, "evidenceId", "=", 12);
    expect(deleteFromMock).toHaveBeenCalledWith("aggregation_evidence_useful");
    expect(deleteQuery.where).toHaveBeenNthCalledWith(
      1,
      "aggregationEvidenceId",
      "=",
      78,
    );
    expect(deleteQuery.where).toHaveBeenNthCalledWith(2, "userId", "=", 56);
    expect(status).toHaveBeenCalledWith(200);
    expect(send).toHaveBeenCalledWith({ count: 2 });
  });

  it("GET /product/mark-useful should return 404 if the evidence isn't linked to the device", async () => {
    selectFromMock.mockReturnValueOnce({
      executeTakeFirst: vi.fn().mockResolvedValue(undefined),
      select: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    });

    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    await postMarkUseful(
      {
        body: { aggregationId: 21, evidenceId: 12 },
        user: { id: 56 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(404);
    expect(insertIntoMock).not.toHaveBeenCalled();
  });

  it("GET /product/mark-useful should return 400 if the aggregation ID is missing", async () => {
    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    await postMarkUseful(
      {
        body: { evidenceId: 1 },
        user: { id: 1 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(insertIntoMock).not.toHaveBeenCalled();
  });

  it("GET /product/mark-useful should return 400 if parameters are missing", async () => {
    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    await postMarkUseful(
      { body: {}, user: { id: 1 } } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(send).toHaveBeenCalledWith(
      "Aggregation ID and evidence ID are required",
    );
  });

  it("GET /product/mark-useful should return 500 if user cannot be retrieved", async () => {
    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    await postMarkUseful(
      {
        body: { aggregationId: 21, evidenceId: 1 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(send).toHaveBeenCalledWith("Unable to determine user ID");
  });

  it("GET /product/mark-useful should return 500 if the database operation fails", async () => {
    insertIntoMock.mockReturnValue({
      execute: vi.fn().mockRejectedValue(new Error("insert failed")),
      values: vi.fn().mockReturnThis(),
    });
    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await postMarkUseful(
      {
        body: { aggregationId: 21, evidenceId: 1 },
        user: { id: 3 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(send).toHaveBeenCalledWith("Failed to mark as useful");
    consoleError.mockRestore();
  });

  it("GET /product/unmark-useful should return 400 if parameters are missing", async () => {
    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    await postUnmarkUseful(
      { body: { aggregationId: 21 } } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(send).toHaveBeenCalledWith(
      "Aggregation ID and evidence ID are required",
    );
  });

  it("GET /product/unmark-useful should return 500 if user cannot be retrieved", async () => {
    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    await postUnmarkUseful(
      {
        body: { aggregationId: 21, evidenceId: 1 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(send).toHaveBeenCalledWith("Unable to determine user ID");
  });

  it("GET /product/unmark-useful should return 500 if the database operation fails", async () => {
    deleteFromMock.mockReturnValue({
      execute: vi.fn().mockRejectedValue(new Error("delete failed")),
      where: vi.fn().mockReturnThis(),
    });
    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await postUnmarkUseful(
      {
        body: { aggregationId: 21, evidenceId: 1 },
        user: { id: 3 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(send).toHaveBeenCalledWith("Failed to unmark as useful");
    consoleError.mockRestore();
  });

  describe("add contact pages", () => {
    const productPath = "/device-type/40/supplier/3/product/21";

    it.each([
      ["GET", renderProductAddContact],
      ["POST", postProductAddContact],
      ["GET done", renderProductAddContactDone],
    ])(
      "%s /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId/add-contact errors without a user ID",
      async (_, handler) => {
        await expect(
          handler(
            { params: productParams, query: {} } as unknown as Request,
            {} as unknown as Response,
          ),
        ).rejects.toThrow("Unable to determine user ID");
        expect(getSupplierInSearchMock).not.toHaveBeenCalled();
      },
    );

    it.each([
      [true, `${productPath}/add-contact/done?q=pump`],
      [false, `${productPath}?q=pump`],
    ])(
      "POST /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId/add-contact redirects when adding the user returns %s",
      async (added, location) => {
        getSupplierInSearchMock.mockResolvedValue(
          supplierPage({ searchQueryString: "?q=pump" }),
        );
        getAggregationWithIdMock.mockResolvedValue(pumpAggregation());
        addUserAsContactMock.mockResolvedValue(added);
        const redirect = vi.fn();

        await postProductAddContact(
          {
            params: productParams,
            query: { q: "pump" },
            user: { id: 56 },
          } as unknown as Request,
          { redirect } as unknown as Response,
        );

        expect(addUserAsContactMock).toHaveBeenCalledWith(56, {
          aggregationId: 21,
          gmdnCode: 40,
          manufacturerId: 3,
        });
        expect(redirect).toHaveBeenCalledWith(location);
      },
    );
  });

  describe("remove contact pages", () => {
    const productPath = "/device-type/40/supplier/3/product/21";

    const signedIn = (session: Record<string, unknown> = {}) =>
      ({
        params: productParams,
        query: { q: "pump" },
        session,
        user: { id: 56 },
      }) as unknown as Request;

    beforeEach(() => {
      getSupplierInSearchMock.mockResolvedValue(
        supplierPage({ searchQueryString: "?q=pump" }),
      );
      getAggregationWithIdMock.mockResolvedValue(pumpAggregation());
    });

    it("POST /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId/remove-contact sends the user back to the product to say they've been removed", async () => {
      removeUserAsContactMock.mockResolvedValue(true);
      const req = signedIn();
      const redirect = vi.fn();

      await postProductRemoveContact(req, {
        redirect,
      } as unknown as Response);

      expect(removeUserAsContactMock).toHaveBeenCalledWith(56, {
        aggregationId: 21,
        gmdnCode: 40,
        manufacturerId: 3,
      });
      expect(req.session.removedContact).toEqual({
        name: "Pump",
        pageHref: `${productPath}?q=pump`,
      });
      expect(redirect).toHaveBeenCalledWith(`${productPath}?q=pump`);
    });

    it("POST /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId/remove-contact says nothing if the user wasn't a contact", async () => {
      removeUserAsContactMock.mockResolvedValue(false);
      const req = signedIn();
      const redirect = vi.fn();

      await postProductRemoveContact(req, {
        redirect,
      } as unknown as Response);

      expect(req.session.removedContact).toBeUndefined();
      expect(redirect).toHaveBeenCalledWith(`${productPath}?q=pump`);
    });

    it.each([
      ["the product", `${productPath}?q=pump`, "Pump"],
      ["another page", "/device-type/40/supplier/3/product/22", undefined],
    ])(
      "GET /device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId says once that the user was removed as a contact for %s",
      async (_, pageHref, removedContactName) => {
        getProductTrustDataMock.mockResolvedValue({
          exact: {
            contractCount: 0,
            documentCounts: [],
            peopleCount: 0,
            trustCount: 0,
          },
          related: {
            contractCount: 0,
            documentCounts: [],
            peopleCount: 0,
            trustCount: 0,
          },
        });
        userHasContactForAggregationMock.mockResolvedValue(false);
        const req = signedIn({ removedContact: { name: "Pump", pageHref } });
        const render = vi.fn();

        await renderProduct(req, { render } as unknown as Response);

        expect(render).toHaveBeenCalledWith(
          "product",
          expect.objectContaining({ removedContactName }),
        );
        expect(req.session.removedContact).toBeUndefined();
      },
    );
  });
});
