import { Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  postAddEvidence,
  postAddEvidenceContactSelf,
  postMarkUseful,
  postUnmarkUseful,
  renderAddEvidence,
  renderAddEvidenceContactSelf,
  renderProduct,
  renderProductInCategory,
  renderProductTrustExperience,
} from "./product.controller.js";

const {
  countMock,
  deleteFromMock,
  insertIntoMock,
  maxMock,
  selectFromMock,
  startTransactionMock,
} = vi.hoisted(() => ({
  countMock: vi.fn(),
  deleteFromMock: vi.fn(),
  insertIntoMock: vi.fn(),
  maxMock: vi.fn(),
  selectFromMock: vi.fn(),
  startTransactionMock: vi.fn(),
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
    startTransaction: startTransactionMock,
    withSchema: vi.fn().mockReturnThis(),
  },
}));

const {
  getAggregationIdForProductIdMock,
  getAggregationWithIdMock,
  getContractsForTrustAndProductMock,
  getProductTrustDataMock,
  getSupplierInCategoryMock,
  getSupplierInSearchMock,
  getTrustExperienceForAggregationMock,
} = vi.hoisted(() => ({
  getAggregationIdForProductIdMock: vi.fn(),
  getAggregationWithIdMock: vi.fn(),
  getContractsForTrustAndProductMock: vi.fn(),
  getProductTrustDataMock: vi.fn(),
  getSupplierInCategoryMock: vi.fn(),
  getSupplierInSearchMock: vi.fn(),
  getTrustExperienceForAggregationMock: vi.fn(),
}));

vi.mock("../services/productsService.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/productsService.js")>()),
  getAggregationIdForProductId: getAggregationIdForProductIdMock,
  getAggregationWithId: getAggregationWithIdMock,
  getTrustExperienceForAggregation: getTrustExperienceForAggregationMock,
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
    startTransactionMock.mockReset();
    getAggregationWithIdMock.mockReset();
    getProductTrustDataMock.mockReset();
    getSupplierInCategoryMock.mockReset();
    getSupplierInSearchMock.mockReset();
    getTrustExperienceForAggregationMock.mockReset();
    getContractsForTrustAndProductMock.mockReset();

    getAggregationIdForProductIdMock.mockReset();
    getAggregationIdForProductIdMock.mockResolvedValue(21);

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
      { params: productParams, query: { q: "pump" } } as unknown as Request,
      { render } as unknown as Response,
    );

    expect(getProductTrustDataMock).toHaveBeenCalledWith({
      aggregationId: 21,
      gmdnCode: 40,
      manufacturerId: 3,
    });
    expect(render).toHaveBeenCalledWith("product", {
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
    });
  });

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
      supplierName: "Acme Medical",
      trustExperience,
    });
  });

  it("GET /product/mark-useful should mark evidence as useful", async () => {
    const insertQuery = {
      execute: vi.fn().mockResolvedValue(undefined),
      values: vi.fn().mockReturnThis(),
    };
    const countQuery = {
      execute: vi.fn().mockResolvedValue([{ count: 4 }]),
      select: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    insertIntoMock.mockReturnValue(insertQuery);
    selectFromMock.mockReturnValue(countQuery);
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

    expect(insertIntoMock).toHaveBeenCalledWith("product_evidence_useful");
    expect(insertQuery.values).toHaveBeenCalledWith(
      expect.objectContaining({
        aggregationId: 21,
        evidenceId: 12,
        userId: 56,
      }),
    );
    expect(status).toHaveBeenCalledWith(200);
    expect(send).toHaveBeenCalledWith({ count: 4 });
  });

  it("GET /product/unmark-useful should unmark evidence as useful", async () => {
    const deleteQuery = {
      execute: vi.fn().mockResolvedValue(undefined),
      where: vi.fn().mockReturnThis(),
    };
    const countQuery = {
      execute: vi.fn().mockResolvedValue([{ count: 2 }]),
      select: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    deleteFromMock.mockReturnValue(deleteQuery);
    selectFromMock.mockReturnValue(countQuery);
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

    expect(deleteFromMock).toHaveBeenCalledWith("product_evidence_useful");
    expect(deleteQuery.where).toHaveBeenNthCalledWith(1, "evidenceId", "=", 12);
    expect(deleteQuery.where).toHaveBeenNthCalledWith(
      2,
      "aggregationId",
      "=",
      21,
    );
    expect(deleteQuery.where).toHaveBeenNthCalledWith(3, "userId", "=", 56);
    expect(status).toHaveBeenCalledWith(200);
    expect(send).toHaveBeenCalledWith({ count: 2 });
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

  it("GET /product/:productId/add-evidence should return 200", async () => {
    const product = { productId: 42, productName: "Pump" };
    const userOrg = { organisationId: 1, organisationName: "Test Trust" };
    const productQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(product),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    const organisationQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(userOrg),
      innerJoin: vi.fn().mockReturnThis(),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };

    selectFromMock
      .mockReturnValueOnce(productQuery)
      .mockReturnValueOnce(organisationQuery);

    const render = vi.fn();
    await renderAddEvidence(
      {
        params: { productId: "42" },
        user: { id: 99 },
      } as unknown as Request,
      { render } as unknown as Response,
    );

    expect(selectFromMock).toHaveBeenNthCalledWith(1, "search");
    expect(render).toHaveBeenCalledWith("product/add-evidence", {
      organisationName: "Test Trust",
      productId: 42,
      productName: "Pump",
    });
  });

  it("GET /product/:productId/add-evidence should return 500 if the database operation fails", async () => {
    selectFromMock.mockReturnValue({
      executeTakeFirst: vi.fn().mockRejectedValue(new Error("db failed")),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    });

    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await renderAddEvidence(
      {
        params: { productId: "42" },
        user: { id: 99 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(send).toHaveBeenCalledWith("Failed to render add evidence form");
    consoleError.mockRestore();
  });

  it("POST /product/:productId/add-evidence should return 200", async () => {
    const product = { productId: 42, productName: "Pump" };
    const userOrg = { organisationId: 1, organisationName: "Test Trust" };
    const productQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(product),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    const organisationQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(userOrg),
      innerJoin: vi.fn().mockReturnThis(),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };

    const transaction = {
      commit: vi.fn().mockReturnValue({
        execute: vi.fn().mockResolvedValue(undefined),
      }),
      insertInto: vi
        .fn()
        .mockReturnValueOnce({
          executeTakeFirstOrThrow: vi
            .fn()
            .mockResolvedValue({ evidenceId: 42 }),
          returning: vi.fn().mockReturnThis(),
          values: vi.fn().mockReturnThis(),
        })
        .mockReturnValueOnce({
          executeTakeFirstOrThrow: vi.fn().mockResolvedValue(undefined),
          values: vi.fn().mockReturnThis(),
        }),
      rollback: vi.fn().mockReturnValue({
        execute: vi.fn().mockResolvedValue(undefined),
      }),
      withSchema: vi.fn().mockReturnThis(),
    };

    selectFromMock
      .mockReturnValueOnce(productQuery)
      .mockReturnValueOnce(organisationQuery);
    startTransactionMock.mockReturnValue({
      execute: vi.fn().mockResolvedValue(transaction),
    });

    const render = vi.fn();
    await postAddEvidence(
      {
        params: { productId: "42" },
        user: { id: 99 },
      } as unknown as Request,
      { render } as unknown as Response,
    );

    expect(startTransactionMock).toHaveBeenCalledTimes(1);
    expect(render).toHaveBeenCalledWith("product/add-evidence-success", {
      evidenceId: 42,
      organisationName: "Test Trust",
      productId: 42,
      productName: "Pump",
    });
  });

  it("POST /product/:productId/add-evidence should return 500 if the database operation fails", async () => {
    const product = { productId: 42, productName: "Pump" };
    const userOrg = { organisationId: 1, organisationName: "Test Trust" };
    const productQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(product),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    const organisationQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(userOrg),
      innerJoin: vi.fn().mockReturnThis(),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };

    selectFromMock
      .mockReturnValueOnce(productQuery)
      .mockReturnValueOnce(organisationQuery);
    startTransactionMock.mockReturnValue({
      execute: vi.fn().mockRejectedValue(new Error("insert failed")),
    });

    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await postAddEvidence(
      {
        params: { productId: "42" },
        user: { id: 99 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(send).toHaveBeenCalledWith("Failed to add evidence");
    consoleError.mockRestore();
  });

  it("GET /product/:productId/evidence/add-evidence-contact-self should return 200", async () => {
    const product = { productId: 42, productName: "Pump" };
    const userOrg = { organisationId: 1, organisationName: "Test Trust" };
    const contact = {
      contactId: 7,
      email: "alex@example.com",
      givenName: "Alex",
      phoneNo: "123456",
      role: "Clinical Lead",
      surname: "One",
      title: "Dr",
      userId: 99,
    };
    const productQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(product),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    const organisationQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(userOrg),
      innerJoin: vi.fn().mockReturnThis(),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    const contactQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(contact),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };

    selectFromMock
      .mockReturnValueOnce(productQuery)
      .mockReturnValueOnce(organisationQuery)
      .mockReturnValueOnce(contactQuery);

    const render = vi.fn();
    await renderAddEvidenceContactSelf(
      {
        params: { productId: "42" },
        user: { id: 99 },
      } as unknown as Request,
      { render } as unknown as Response,
    );

    expect(render).toHaveBeenCalledWith("product/add-evidence-contact-self", {
      contact,
      organisationName: "Test Trust",
      productId: 42,
      productName: "Pump",
    });
  });

  it("GET /product/:productId/evidence/add-evidence-contact-self should return 500 if the database operation fails", async () => {
    selectFromMock.mockReturnValue({
      executeTakeFirst: vi.fn().mockRejectedValue(new Error("db failed")),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    });

    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await renderAddEvidenceContactSelf(
      {
        params: { productId: "42" },
        user: { id: 99 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(send).toHaveBeenCalledWith(
      "Failed to render add evidence contact form",
    );
    consoleError.mockRestore();
  });

  it("POST /product/:productId/evidence/add-evidence-contact-self should return 200", async () => {
    const product = { productId: 42, productName: "Pump" };
    const userOrg = { organisationId: 1, organisationName: "Test Trust" };
    const contact = {
      contactId: 7,
      email: "alex@example.com",
      givenName: "Alex",
      phoneNo: "123456",
      role: "Clinical Lead",
      surname: "One",
      title: "Dr",
      userId: 99,
    };
    const productQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(product),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    const organisationQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(userOrg),
      innerJoin: vi.fn().mockReturnThis(),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    const contactQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(contact),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    const transaction = {
      commit: vi.fn().mockReturnValue({
        execute: vi.fn().mockResolvedValue(undefined),
      }),
      insertInto: vi
        .fn()
        .mockReturnValueOnce({
          executeTakeFirstOrThrow: vi
            .fn()
            .mockResolvedValue({ evidenceId: 42 }),
          returning: vi.fn().mockReturnThis(),
          values: vi.fn().mockReturnThis(),
        })
        .mockReturnValueOnce({
          executeTakeFirstOrThrow: vi.fn().mockResolvedValue(undefined),
          values: vi.fn().mockReturnThis(),
        }),
      rollback: vi.fn().mockReturnValue({
        execute: vi.fn().mockResolvedValue(undefined),
      }),
      withSchema: vi.fn().mockReturnThis(),
    };

    selectFromMock
      .mockReturnValueOnce(productQuery)
      .mockReturnValueOnce(organisationQuery)
      .mockReturnValueOnce(contactQuery);
    insertIntoMock.mockReturnValue({
      executeTakeFirstOrThrow: vi.fn().mockResolvedValue(undefined),
      values: vi.fn().mockReturnThis(),
    });
    startTransactionMock.mockReturnValue({
      execute: vi.fn().mockResolvedValue(transaction),
    });

    const render = vi.fn();
    await postAddEvidenceContactSelf(
      {
        body: { contactId: 7 },
        params: { productId: "42" },
        user: { id: 99 },
      } as unknown as Request,
      { render } as unknown as Response,
    );

    expect(insertIntoMock).toHaveBeenCalledWith("evidence_contacts");
    expect(render).toHaveBeenCalledWith(
      "product/add-evidence-contact-success",
      {
        contactName: "Dr Alex One",
        organisationName: "Test Trust",
        productId: 42,
        productName: "Pump",
      },
    );
  });

  it("POST /product/:productId/evidence/add-evidence-contact-self should return 500 if the database operation fails", async () => {
    const product = { productId: 42, productName: "Pump" };
    const userOrg = { organisationId: 1, organisationName: "Test Trust" };
    const productQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(product),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    const organisationQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue(userOrg),
      innerJoin: vi.fn().mockReturnThis(),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };
    const contactQuery = {
      executeTakeFirst: vi.fn().mockResolvedValue({
        contactId: 7,
        givenName: "Alex",
        surname: "One",
        title: "Dr",
      }),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };

    selectFromMock
      .mockReturnValueOnce(productQuery)
      .mockReturnValueOnce(organisationQuery)
      .mockReturnValueOnce(contactQuery);
    startTransactionMock.mockReturnValue({
      execute: vi.fn().mockRejectedValue(new Error("insert failed")),
    });

    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await postAddEvidenceContactSelf(
      {
        body: { contactId: 7 },
        params: { productId: "42" },
        user: { id: 99 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(send).toHaveBeenCalledWith("Failed to add evidence contact");
    consoleError.mockRestore();
  });

  it("GET /product/:productId/add-evidence should return 400 if the product ID is invalid", async () => {
    const status = vi.fn().mockReturnThis();
    const send = vi.fn();

    await renderAddEvidence(
      { params: { productId: "abc" }, user: { id: 99 } } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(send).toHaveBeenCalledWith("Valid product ID is required");
  });

  it("POST /product/:productId/add-evidence should return 400 if the product ID is invalid", async () => {
    const status = vi.fn().mockReturnThis();
    const send = vi.fn();

    await postAddEvidence(
      { params: { productId: "abc" }, user: { id: 99 } } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(send).toHaveBeenCalledWith("Valid product ID is required");
  });

  it("POST /product/:productId/evidence/add-evidence-contact-self should return 400 if the request body is invalid", async () => {
    const status = vi.fn().mockReturnThis();
    const send = vi.fn();

    await postAddEvidenceContactSelf(
      {
        body: {},
        params: { productId: "42" },
        user: { id: 99 },
      } as unknown as Request,
      { send, status } as unknown as Response,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(send).toHaveBeenCalledWith("Invalid request body");
  });
});
