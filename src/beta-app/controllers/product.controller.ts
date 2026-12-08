import { Request, Response } from "express";

import { db } from "../database/client.js";
import { postMarkUsefulSchema } from "../models/request-schemas/postMarkUsefulSchema.js";
import { Breadcrumb } from "../models/view-models/breadcrumb.js";
import { getContractDetails } from "../models/view-models/contractDetails.js";
import { ProductAggregation } from "../models/view-models/productAggregation.js";
import { ProductTrusts } from "../models/view-models/productTrusts.js";
import { getRelatedContractsTable } from "../models/view-models/relatedContractsTable.js";
import {
  getContractsForTrustAndProduct,
  getContractWithRef,
} from "../services/atamisService.js";
import {
  addUserAsContact,
  getContactState,
  removeUserAsContact,
  userHasContactForAggregation,
} from "../services/evidenceService.js";
import {
  getAggregationWithId,
  getEvidenceCardsForProduct,
  getTrustExperienceForAggregation,
} from "../services/productsService.js";
import {
  getProductRelatedContracts,
  getProductTrustData,
  ProductScope,
} from "../services/trustDataService.js";
import {
  getSupplierInCategory,
  getSupplierInSearch,
} from "./deviceType.controller.js";

// An aggregation can span several device types (GMDN terms), so a product
// page is for its products of the device type in the URL.
interface ProductKey {
  aggregationId: number;
  gmdnCode: number;
  supplierId: number;
}

// A product key that's been found, with the aggregation's name to show
interface ProductPageKey extends ProductKey {
  aggregationName: string;
}

// What differs between reaching a product by search and by browsing
interface ProductRoute {
  addContactDoneHref: string;
  addContactHref: string;
  breadcrumbs: Breadcrumb[];
  deviceType: string;
  deviceTypeHref?: string;
  // 1 trust's experience of the product
  getTrustHref: (organisationId: number) => string;
  productHref: string;
  relatedTrustsHref: string;
  // relatedTrustsHref without the search query string. Its contracts' pages
  // are beneath it.
  relatedTrustsPath: string;
  removeContactHref: string;
  // The search the product was reached from, to keep on every link
  searchQueryString: string;
  supplierHref?: string;
  supplierName: string;
  trustsHref: string;
}

type SupplierPage =
  | Awaited<ReturnType<typeof getSupplierInCategory>>
  | Awaited<ReturnType<typeof getSupplierInSearch>>;

// Returns undefined if the URL doesn't name an aggregation, device type and
// supplier
const getProductKeyFromParams = (req: Request): ProductKey | undefined => {
  const aggregationId = Number(req.params.aggregationId);
  const gmdnCode = Number(req.params.deviceTypeId);
  const supplierId = Number(req.params.supplierId);

  if (
    !Number.isInteger(aggregationId) ||
    !Number.isInteger(gmdnCode) ||
    !Number.isInteger(supplierId)
  ) {
    return undefined;
  }

  return { aggregationId, gmdnCode, supplierId };
};

const toProductScope = ({
  aggregationId,
  gmdnCode,
  supplierId,
}: ProductKey): ProductScope => ({
  aggregationId,
  gmdnCode,
  manufacturerId: supplierId,
});

// A product page sits beneath the supplier page for its device type, wherever
// that was reached from. Returns undefined unless the aggregation is one of
// the supplier's devices of that type.
const getProductRoute = (
  supplierPage: SupplierPage,
  { aggregationId }: ProductKey,
  supplierHref: string | undefined,
): ProductRoute | undefined => {
  if (
    !supplierPage?.devices.some(
      (device) => device.aggregationId === aggregationId,
    )
  ) {
    return undefined;
  }

  const { breadcrumbs, searchQueryString, supplier, supplierPath } =
    supplierPage;
  const productPath = `${supplierPath}/product/${String(aggregationId)}`;
  const relatedTrustsPath = `${productPath}/related-trusts`;

  return {
    addContactDoneHref: `${productPath}/add-contact/done${searchQueryString}`,
    addContactHref: `${productPath}/add-contact${searchQueryString}`,
    breadcrumbs: [
      ...breadcrumbs,
      {
        href: `${supplierPath}${searchQueryString}`,
        text: supplier.manOrganisationName,
      },
    ],
    deviceType: supplierPage.gmdnTerm,
    deviceTypeHref: supplierPage.deviceTypePath,
    getTrustHref: (organisationId) =>
      `${productPath}/trust/${String(organisationId)}${searchQueryString}`,
    productHref: `${productPath}${searchQueryString}`,
    relatedTrustsHref: `${relatedTrustsPath}${searchQueryString}`,
    relatedTrustsPath,
    removeContactHref: `${productPath}/remove-contact${searchQueryString}`,
    searchQueryString,
    supplierHref,
    supplierName: supplier.manOrganisationName,
    trustsHref: `${productPath}/trusts${searchQueryString}`,
  };
};

// The breadcrumbs lead back to the search. The device type and supplier
// links need a category in their URL, so they use one picked for the device
// type.
const getSearchProductRoute = async (req: Request, key: ProductKey) => {
  const supplierPage = await getSupplierInSearch(req);
  const supplierHref =
    supplierPage?.deviceTypePath &&
    `${supplierPage.deviceTypePath}/supplier/${String(key.supplierId)}`;

  return getProductRoute(supplierPage, key, supplierHref);
};

const getCategoryProductRoute = async (req: Request, key: ProductKey) => {
  const supplierPage = await getSupplierInCategory(req);

  return getProductRoute(supplierPage, key, supplierPage?.supplierPath);
};

// Returns undefined, having rendered a 404, if the URL isn't for a product
const getProductFromRequest = async (
  req: Request,
  res: Response,
  getRoute: (
    req: Request,
    key: ProductKey,
  ) => Promise<ProductRoute | undefined>,
) => {
  const key = getProductKeyFromParams(req);
  const route = key && (await getRoute(req, key));
  const aggregation =
    key &&
    route &&
    (await getAggregationWithId(
      key.aggregationId,
      key.supplierId,
      key.gmdnCode,
    ));

  if (!key || !route || !aggregation || aggregation.products.length === 0) {
    res.status(404).render("not-found");
    return undefined;
  }

  const pageKey: ProductPageKey = {
    ...key,
    aggregationName: aggregation.aggregation.aggregationName,
  };

  return { key: pageKey, route };
};

// After the user removes themselves as a contact, a banner on the page
// they're sent back to says so, once
const takeRemovedContactName = (req: Request, pageHref: string) => {
  const { removedContact } = req.session;

  if (!removedContact) {
    return undefined;
  }

  delete req.session.removedContact;

  return removedContact.pageHref === pageHref ? removedContact.name : undefined;
};

const renderProductPage = async (
  req: Request,
  res: Response,
  key: ProductPageKey,
  route: ProductRoute,
) => {
  const userId = req.user?.id;
  const [trustData, userHasContact] = await Promise.all([
    getProductTrustData(toProductScope(key)),
    userId === undefined
      ? false
      : userHasContactForAggregation(userId, key.aggregationId),
  ]);

  const productAggregation: ProductAggregation = {
    aggregationName: key.aggregationName,
    deviceType: route.deviceType,
    relatedTrustData: trustData.related,
    supplierName: route.supplierName,
    trustData: trustData.exact,
  };

  res.render("product", {
    addContactHref: route.addContactHref,
    breadcrumbs: route.breadcrumbs,
    deviceTypeHref: route.deviceTypeHref,
    productAggregation,
    relatedTrustsHref: route.relatedTrustsHref,
    removedContactName: takeRemovedContactName(req, route.productHref),
    supplierHref: route.supplierHref,
    trustsHref: route.trustsHref,
    userDoesNotHaveContactAdded: !userHasContact,
  });
};

export const renderProduct = async (req: Request, res: Response) => {
  const product = await getProductFromRequest(req, res, getSearchProductRoute);

  if (product) {
    await renderProductPage(req, res, product.key, product.route);
  }
};

export const renderProductInCategory = async (req: Request, res: Response) => {
  const product = await getProductFromRequest(
    req,
    res,
    getCategoryProductRoute,
  );

  if (product) {
    await renderProductPage(req, res, product.key, product.route);
  }
};

// Adding and removing the user as a contact for the branded device
type ContactHandler = (
  res: Response,
  product: { key: ProductPageKey; route: ProductRoute },
  userId: number,
  req: Request,
) => Promise<void>;

const contactHandler =
  (
    getRoute: (
      req: Request,
      key: ProductKey,
    ) => Promise<ProductRoute | undefined>,
    handle: ContactHandler,
  ) =>
  async (req: Request, res: Response) => {
    const userId = req.user?.id;

    if (userId === undefined) {
      throw new Error("Unable to determine user ID");
    }

    const product = await getProductFromRequest(req, res, getRoute);

    if (product) {
      await handle(res, product, userId, req);
    }
  };

const renderAddContactPage: ContactHandler = async (
  res,
  { key, route },
  userId,
) => {
  const { contact, isContact, organisation } = await getContactState(
    userId,
    toProductScope(key),
  );

  if (isContact) {
    res.redirect(route.productHref);
    return;
  }

  res.render("add-contact/index", {
    addContactHref: route.addContactHref,
    contact,
    name: key.aggregationName,
    organisationName: organisation.organisationName,
    pageHref: route.productHref,
  });
};

const addContact: ContactHandler = async (res, { key, route }, userId) => {
  const added = await addUserAsContact(userId, toProductScope(key));

  res.redirect(added ? route.addContactDoneHref : route.productHref);
};

const renderAddContactDonePage: ContactHandler = async (
  res,
  { key, route },
  userId,
) => {
  const { isContact, organisation } = await getContactState(
    userId,
    toProductScope(key),
  );

  if (!isContact) {
    res.redirect(route.productHref);
    return;
  }

  res.render("add-contact/done", {
    contactDetailsHref: route.getTrustHref(organisation.organisationId),
    name: key.aggregationName,
    pageHref: route.productHref,
  });
};

const renderRemoveContactPage: ContactHandler = async (
  res,
  { key, route },
  userId,
) => {
  const { isContact, organisation } = await getContactState(
    userId,
    toProductScope(key),
  );

  // The link is only on their own card, but the URL still works
  if (!isContact) {
    res.redirect(route.productHref);
    return;
  }

  res.render("remove-contact/index", {
    name: key.aggregationName,
    // Their card, on their trust's page
    pageHref: route.getTrustHref(organisation.organisationId),
    removeContactHref: route.removeContactHref,
  });
};

const removeContact: ContactHandler = async (
  res,
  { key, route },
  userId,
  req,
) => {
  if (await removeUserAsContact(userId, toProductScope(key))) {
    req.session.removedContact = {
      name: key.aggregationName,
      pageHref: route.productHref,
    };
  }

  res.redirect(route.productHref);
};

export const renderProductAddContact = contactHandler(
  getSearchProductRoute,
  renderAddContactPage,
);

export const renderProductAddContactInCategory = contactHandler(
  getCategoryProductRoute,
  renderAddContactPage,
);

export const postProductAddContact = contactHandler(
  getSearchProductRoute,
  addContact,
);

export const postProductAddContactInCategory = contactHandler(
  getCategoryProductRoute,
  addContact,
);

export const renderProductAddContactDone = contactHandler(
  getSearchProductRoute,
  renderAddContactDonePage,
);

export const renderProductAddContactDoneInCategory = contactHandler(
  getCategoryProductRoute,
  renderAddContactDonePage,
);

// Useful marks are on the link between evidence and a branded device, which
// the page identifies by aggregation and evidence
const getAggregationEvidenceId = async (
  aggregationId: number,
  evidenceId: number,
) => {
  const link = await db
    .withSchema("app")
    .selectFrom("aggregation_evidence")
    .select("aggregationEvidenceId")
    .where("aggregationId", "=", aggregationId)
    .where("evidenceId", "=", evidenceId)
    .executeTakeFirst();

  return link?.aggregationEvidenceId;
};

const countUsefulMarks = async (aggregationEvidenceId: number) => {
  const countUseful = await db
    .withSchema("app")
    .selectFrom("aggregation_evidence_useful")
    .select(db.fn.count<string>("userId").as("count"))
    .where("aggregationEvidenceId", "=", aggregationEvidenceId)
    .execute();

  // Postgres returns count() as a bigint, which pg gives as a string
  return Number(countUseful[0].count);
};

export const postMarkUseful = async (req: Request, res: Response) => {
  const result = postMarkUsefulSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).send("Aggregation ID and evidence ID are required");
  }

  const { aggregationId, evidenceId } = result.data;

  // Get the user ID from the session or request context
  const userId = req.user?.id;

  if (!userId) {
    // TODO: Send to better error handling page
    return res.status(500).send("Unable to determine user ID");
  }

  try {
    const aggregationEvidenceId = await getAggregationEvidenceId(
      aggregationId,
      evidenceId,
    );

    if (aggregationEvidenceId === undefined) {
      return res.status(404).send("Evidence not found for this device");
    }

    await db
      .withSchema("app")
      .insertInto("aggregation_evidence_useful")
      .values({ aggregationEvidenceId, userId })
      .execute();

    const count = await countUsefulMarks(aggregationEvidenceId);

    res.status(200).send({ count: count });
  } catch (error) {
    console.error("Failed to mark as useful", error);
    // TODO: Add proper error handling and logging here
    res.status(500).send("Failed to mark as useful");
  }
};

export const postUnmarkUseful = async (req: Request, res: Response) => {
  const result = postMarkUsefulSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).send("Aggregation ID and evidence ID are required");
  }

  const { aggregationId, evidenceId } = result.data;

  // Get the user ID from the session or request context
  const userId = req.user?.id;

  if (!userId) {
    // TODO: Send to better error handling page
    return res.status(500).send("Unable to determine user ID");
  }

  try {
    const aggregationEvidenceId = await getAggregationEvidenceId(
      aggregationId,
      evidenceId,
    );

    if (aggregationEvidenceId === undefined) {
      return res.status(404).send("Evidence not found for this device");
    }

    await db
      .withSchema("app")
      .deleteFrom("aggregation_evidence_useful")
      .where("aggregationEvidenceId", "=", aggregationEvidenceId)
      .where("userId", "=", userId)
      .execute();

    const count = await countUsefulMarks(aggregationEvidenceId);

    res.status(200).send({ count: count });
  } catch (error) {
    console.error("Failed to unmark as useful", error);
    // TODO: Add proper error handling and logging here
    res.status(500).send("Failed to unmark as useful");
  }
};

const renderProductTrustsPage = async (
  req: Request,
  res: Response,
  key: ProductPageKey,
  route: ProductRoute,
) => {
  const evidenceCards = await getEvidenceCardsForProduct(
    toProductScope(key),
    req.user?.id,
  );

  const viewModel: ProductTrusts = {
    aggregationId: key.aggregationId,
    aggregationName: key.aggregationName,
    evidenceCards: evidenceCards.map((evidenceCard) => ({
      ...evidenceCard,
      href:
        evidenceCard.organisationId === null
          ? null
          : route.getTrustHref(evidenceCard.organisationId),
    })),
    supplierName: route.supplierName,
  };

  res.render("product/trusts", {
    ...viewModel,
    breadcrumbs: [
      ...route.breadcrumbs,
      { href: route.productHref, text: viewModel.aggregationName },
    ],
    productHref: route.productHref,
  });
};

export const renderProductTrusts = async (req: Request, res: Response) => {
  const product = await getProductFromRequest(req, res, getSearchProductRoute);

  if (product) {
    await renderProductTrustsPage(req, res, product.key, product.route);
  }
};

export const renderProductTrustsInCategory = async (
  req: Request,
  res: Response,
) => {
  const product = await getProductFromRequest(
    req,
    res,
    getCategoryProductRoute,
  );

  if (product) {
    await renderProductTrustsPage(req, res, product.key, product.route);
  }
};

// The contracts counted on the product page's related card
const renderProductRelatedTrustsPage = async (
  req: Request,
  res: Response,
  key: ProductPageKey,
  route: ProductRoute,
) => {
  const contracts = await getProductRelatedContracts(toProductScope(key));

  res.render("product/related-trusts", {
    aggregationName: key.aggregationName,
    breadcrumbs: [
      ...route.breadcrumbs,
      { href: route.productHref, text: key.aggregationName },
    ],
    contractsTable: getRelatedContractsTable(
      contracts,
      req.query,
      route.searchQueryString,
      route.relatedTrustsPath,
    ),
    productHref: route.productHref,
    supplierName: route.supplierName,
  });
};

// 1 of the contracts listed on the related trusts page. Any other contract
// is a 404, so the page can't be used to look up contracts it doesn't list.
const renderProductRelatedContractPage = async (
  req: Request,
  res: Response,
  key: ProductPageKey,
  route: ProductRoute,
) => {
  const contractRef = req.params.contractId as string;
  const isRelated = (
    await getProductRelatedContracts(toProductScope(key))
  ).some((contract) => contract.contractRef === contractRef);
  const contract = isRelated && (await getContractWithRef(contractRef));

  if (!contract) {
    res.status(404).render("not-found");
    return;
  }

  res.render("contract", {
    breadcrumbs: [
      ...route.breadcrumbs,
      { href: route.productHref, text: key.aggregationName },
      {
        href: route.relatedTrustsHref,
        text: "Contracts in the same or related categories",
      },
    ],
    contract: getContractDetails(contract),
  });
};

export const renderProductRelatedContract = async (
  req: Request,
  res: Response,
) => {
  const product = await getProductFromRequest(req, res, getSearchProductRoute);

  if (product) {
    await renderProductRelatedContractPage(
      req,
      res,
      product.key,
      product.route,
    );
  }
};

export const renderProductRelatedContractInCategory = async (
  req: Request,
  res: Response,
) => {
  const product = await getProductFromRequest(
    req,
    res,
    getCategoryProductRoute,
  );

  if (product) {
    await renderProductRelatedContractPage(
      req,
      res,
      product.key,
      product.route,
    );
  }
};

export const renderProductRelatedTrusts = async (
  req: Request,
  res: Response,
) => {
  const product = await getProductFromRequest(req, res, getSearchProductRoute);

  if (product) {
    await renderProductRelatedTrustsPage(req, res, product.key, product.route);
  }
};

export const renderProductRelatedTrustsInCategory = async (
  req: Request,
  res: Response,
) => {
  const product = await getProductFromRequest(
    req,
    res,
    getCategoryProductRoute,
  );

  if (product) {
    await renderProductRelatedTrustsPage(req, res, product.key, product.route);
  }
};

const renderProductTrustExperiencePage = async (
  req: Request,
  res: Response,
  key: ProductPageKey,
  route: ProductRoute,
) => {
  const organisationId = Number(req.params.trustId);
  const trustExperience =
    Number.isInteger(organisationId) &&
    (await getTrustExperienceForAggregation(
      key.aggregationId,
      organisationId,
      req.user?.id,
    ));

  if (!trustExperience) {
    res.status(404).render("not-found");
    return;
  }

  const contracts = await getContractsForTrustAndProduct(
    toProductScope(key),
    trustExperience.organisationName,
  );

  res.render("product/trust", {
    aggregationId: key.aggregationId,
    aggregationName: key.aggregationName,
    breadcrumbs: [
      ...route.breadcrumbs,
      { href: route.productHref, text: key.aggregationName },
      {
        href: route.trustsHref,
        text: "Trusts sharing experience with this device",
      },
    ],
    contracts,
    removeContactHref: route.removeContactHref,
    supplierName: route.supplierName,
    trustExperience,
  });
};

export const renderProductTrustExperience = async (
  req: Request,
  res: Response,
) => {
  const product = await getProductFromRequest(req, res, getSearchProductRoute);

  if (product) {
    await renderProductTrustExperiencePage(
      req,
      res,
      product.key,
      product.route,
    );
  }
};

export const renderProductTrustExperienceInCategory = async (
  req: Request,
  res: Response,
) => {
  const product = await getProductFromRequest(
    req,
    res,
    getCategoryProductRoute,
  );

  if (product) {
    await renderProductTrustExperiencePage(
      req,
      res,
      product.key,
      product.route,
    );
  }
};

export const renderProductRemoveContact = contactHandler(
  getSearchProductRoute,
  renderRemoveContactPage,
);

export const renderProductRemoveContactInCategory = contactHandler(
  getCategoryProductRoute,
  renderRemoveContactPage,
);

export const postProductRemoveContact = contactHandler(
  getSearchProductRoute,
  removeContact,
);

export const postProductRemoveContactInCategory = contactHandler(
  getCategoryProductRoute,
  removeContact,
);
