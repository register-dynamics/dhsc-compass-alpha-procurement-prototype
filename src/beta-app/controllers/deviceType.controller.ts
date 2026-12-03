import { Request, Response } from "express";
import { NoResultError } from "kysely";

import { Breadcrumb } from "../models/view-models/breadcrumb.js";
import { getContractDetails } from "../models/view-models/contractDetails.js";
import {
  DeviceTypeRelatedTrusts,
  DeviceTypeTrusts,
  DeviceTypeTrustsScope,
} from "../models/view-models/deviceTypeTrusts.js";
import { getRelatedContractsTable } from "../models/view-models/relatedContractsTable.js";
import { getContractWithRef } from "../services/atamisService.js";
import {
  addUserAsContact,
  ContactScope,
  getAddContactState,
  userHasContactForDeviceTypeAndSupplier,
} from "../services/evidenceService.js";
import {
  getBrowsePathForDeviceType,
  getGmdnTermsBeneathCategory,
  getGmdnTermWithCode,
  getHierarchyForCategory,
} from "../services/gmdnCategoryService.js";
import { getSearchQueryString } from "../services/searchQueryService.js";
import {
  getDevicesForSupplierAndDeviceType,
  getSuppliersForDeviceType,
  getSupplierWithId,
  type SupplierDeviceForDeviceType,
} from "../services/supplierService.js";
import {
  getDeviceTypeRelatedContracts,
  getDeviceTypeTrustCards,
  getDeviceTypeTrustData,
} from "../services/trustDataService.js";

const getCategoryTrail = async (categoryId: number) => {
  if (!Number.isInteger(categoryId)) {
    return [];
  }

  try {
    return await getHierarchyForCategory(categoryId);
  } catch (error) {
    if (error instanceof NoResultError) {
      return [];
    }
    throw error;
  }
};

// A device type sits in many categories, so it has no single path up the tree.
// The category in the URL is the one the user came through. Returns undefined
// if that category doesn't exist or the device type isn't at or beneath it.
const getDeviceTypeInCategory = async (req: Request) => {
  const categoryId = Number(req.params.categoryId);
  const deviceTypeId = Number(req.params.deviceTypeId);

  const trail = await getCategoryTrail(categoryId);
  if (trail.length === 0) {
    return undefined;
  }

  const terms = await getGmdnTermsBeneathCategory(categoryId);
  const term = terms.find(({ gmdnCode }) => gmdnCode === deviceTypeId);
  if (!term) {
    return undefined;
  }

  return {
    breadcrumbs: [
      { href: "/search", text: "Search and browse" },
      ...trail.map(({ name, nodeId }) => ({
        href: `/category/${String(nodeId)}`,
        text: name,
      })),
    ],
    deviceTypeId,
    deviceTypePath: `/category/${String(categoryId)}/device-type/${String(deviceTypeId)}`,
    gmdnTerm: term.gmdnTermName,
  };
};

export const renderDeviceType = async (req: Request, res: Response) => {
  const deviceType = await getDeviceTypeInCategory(req);

  if (!deviceType) {
    res.status(404).render("not-found");
    return;
  }

  const { breadcrumbs, deviceTypeId, deviceTypePath, gmdnTerm } = deviceType;
  const [suppliers, trustData] = await Promise.all([
    getSuppliersForDeviceType(deviceTypeId),
    getDeviceTypeTrustData(deviceTypeId),
  ]);

  res.render("device-type", {
    breadcrumbs,
    deviceTypePath,
    gmdnTerm,
    relatedTrustsHref: `${deviceTypePath}/related-trusts`,
    suppliers,
    trustData,
    trustsHref: `${deviceTypePath}/trusts`,
  });
};

// Returns undefined if the device type isn't in the category in the URL
const getDeviceTypeTrustsScope = async (
  req: Request,
): Promise<DeviceTypeTrustsScope | undefined> => {
  const deviceType = await getDeviceTypeInCategory(req);

  if (!deviceType) {
    return undefined;
  }

  const { breadcrumbs, deviceTypeId, deviceTypePath, gmdnTerm } = deviceType;

  return {
    breadcrumbs: [...breadcrumbs, { href: deviceTypePath, text: gmdnTerm }],
    gmdnCode: deviceTypeId,
    gmdnTerm,
    parentHref: deviceTypePath,
    relatedTrustsPath: `${deviceTypePath}/related-trusts`,
    searchQueryString: "",
  };
};

// The trusts counted on the exact "Available trust data" card
const renderTrustsPage = async (
  res: Response,
  scope: DeviceTypeTrustsScope | undefined,
) => {
  if (!scope) {
    res.status(404).render("not-found");
    return;
  }

  const viewModel: DeviceTypeTrusts = {
    ...scope,
    trustCards: await getDeviceTypeTrustCards(
      scope.gmdnCode,
      scope.manufacturerId,
    ),
  };

  res.render("device-type/trusts", viewModel);
};

// The contracts counted on the related "Available trust data" card
const renderRelatedTrustsPage = async (
  req: Request,
  res: Response,
  scope: DeviceTypeTrustsScope | undefined,
) => {
  if (!scope) {
    res.status(404).render("not-found");
    return;
  }

  const contracts = await getDeviceTypeRelatedContracts(
    scope.gmdnCode,
    scope.manufacturerId,
  );

  const viewModel: DeviceTypeRelatedTrusts = {
    ...scope,
    contractsTable: getRelatedContractsTable(
      contracts,
      req.query,
      scope.searchQueryString,
      scope.relatedTrustsPath,
    ),
  };

  res.render("device-type/related-trusts", viewModel);
};

// 1 of the contracts listed on the related trusts page. Any other contract
// is a 404, so the page can't be used to look up contracts it doesn't list.
const renderRelatedContractPage = async (
  req: Request,
  res: Response,
  scope: DeviceTypeTrustsScope | undefined,
) => {
  const contractRef = req.params.contractId as string;
  const isRelated =
    scope &&
    (
      await getDeviceTypeRelatedContracts(scope.gmdnCode, scope.manufacturerId)
    ).some((contract) => contract.contractRef === contractRef);
  const contract = isRelated && (await getContractWithRef(contractRef));

  if (!scope || !contract) {
    res.status(404).render("not-found");
    return;
  }

  res.render("contract", {
    breadcrumbs: [
      ...scope.breadcrumbs,
      {
        href: `${scope.relatedTrustsPath}${scope.searchQueryString}`,
        text: "Contracts in the same or related categories",
      },
    ],
    contract: getContractDetails(contract),
  });
};

export const renderDeviceTypeTrusts = async (req: Request, res: Response) => {
  await renderTrustsPage(res, await getDeviceTypeTrustsScope(req));
};

export const renderDeviceTypeRelatedTrusts = async (
  req: Request,
  res: Response,
) => {
  await renderRelatedTrustsPage(req, res, await getDeviceTypeTrustsScope(req));
};

export const renderDeviceTypeRelatedContract = async (
  req: Request,
  res: Response,
) => {
  await renderRelatedContractPage(
    req,
    res,
    await getDeviceTypeTrustsScope(req),
  );
};

// A supplier's devices of one type, wherever the page was reached from.
// Returns undefined if the supplier doesn't exist or has no devices of the type.
const getSupplierDevices = async (deviceTypeId: number, supplierId: number) => {
  if (!Number.isInteger(deviceTypeId) || !Number.isInteger(supplierId)) {
    return undefined;
  }

  const [supplier, devices] = await Promise.all([
    getSupplierWithId(supplierId),
    getDevicesForSupplierAndDeviceType(deviceTypeId, supplierId),
  ]);

  if (!supplier || devices.length === 0) {
    return undefined;
  }

  return { devices, supplier };
};

// Each device links to its product page beneath the supplier page, carrying
// any search the supplier page was reached from
const withProductHrefs = (
  devices: SupplierDeviceForDeviceType[],
  productPathPrefix: string,
  searchQueryString = "",
) =>
  devices.map((device) => ({
    ...device,
    href: `${productPathPrefix}/product/${String(device.aggregationId)}${searchQueryString}`,
  }));

// The supplier's devices of this type, for the path in the URL. Returns
// undefined if any part of that path doesn't exist.
export const getSupplierInCategory = async (req: Request) => {
  const deviceType = await getDeviceTypeInCategory(req);

  if (!deviceType) {
    return undefined;
  }

  const { breadcrumbs, deviceTypeId, deviceTypePath, gmdnTerm } = deviceType;
  const supplierId = Number(req.params.supplierId);
  const supplierDevices = await getSupplierDevices(deviceTypeId, supplierId);

  if (!supplierDevices) {
    return undefined;
  }

  const supplierPath = `${deviceTypePath}/supplier/${String(supplierId)}`;

  return {
    breadcrumbs: [...breadcrumbs, { href: deviceTypePath, text: gmdnTerm }],
    devices: withProductHrefs(supplierDevices.devices, supplierPath),
    deviceTypeId,
    deviceTypePath,
    gmdnTerm,
    searchQueryString: "",
    supplier: supplierDevices.supplier,
    supplierPath,
  };
};

// The same page reached from search results, so with no category in the URL.
// The breadcrumbs lead back to the search, and the device type link uses a
// category picked for it. Returns undefined if the device type or supplier
// doesn't exist.
export const getSupplierInSearch = async (req: Request) => {
  const deviceTypeId = Number(req.params.deviceTypeId);
  const supplierId = Number(req.params.supplierId);

  if (!Number.isInteger(deviceTypeId)) {
    return undefined;
  }

  const [term, supplierDevices, browsePath] = await Promise.all([
    getGmdnTermWithCode(deviceTypeId),
    getSupplierDevices(deviceTypeId, supplierId),
    getBrowsePathForDeviceType(deviceTypeId),
  ]);

  if (!term || !supplierDevices) {
    return undefined;
  }

  const searchQueryString = getSearchQueryString(req.query);
  const supplierPath = `/device-type/${String(deviceTypeId)}/supplier/${String(supplierId)}`;
  const breadcrumbs: Breadcrumb[] = [
    { href: "/", text: "Home" },
    searchQueryString
      ? { href: `/search-results${searchQueryString}`, text: "Search results" }
      : { href: "/search", text: "Search" },
  ];

  return {
    breadcrumbs,
    // Products are linked beneath this page, so they lead back to the search
    devices: withProductHrefs(
      supplierDevices.devices,
      supplierPath,
      searchQueryString,
    ),
    deviceTypeId,
    deviceTypePath:
      browsePath &&
      `/category/${String(browsePath.categoryId)}/device-type/${String(deviceTypeId)}`,
    gmdnTerm: term.gmdnTermName,
    searchQueryString,
    supplier: supplierDevices.supplier,
    supplierPath,
  };
};

type SupplierPage =
  | Awaited<ReturnType<typeof getSupplierInCategory>>
  | Awaited<ReturnType<typeof getSupplierInSearch>>;

const renderSupplierPage = async (
  res: Response,
  supplierPage: SupplierPage,
  userId: number | undefined,
) => {
  if (!supplierPage) {
    res.status(404).render("not-found");
    return;
  }

  const { deviceTypeId, searchQueryString, supplier, supplierPath } =
    supplierPage;
  const [trustData, userHasContact] = await Promise.all([
    getDeviceTypeTrustData(deviceTypeId, supplier.manufacturerId),
    userId === undefined
      ? false
      : userHasContactForDeviceTypeAndSupplier(
          userId,
          deviceTypeId,
          supplier.manufacturerId,
        ),
  ]);

  res.render("device-type/supplier", {
    ...supplierPage,
    addContactHref: `${supplierPath}/add-contact${searchQueryString}`,
    relatedTrustsHref: `${supplierPath}/related-trusts${searchQueryString}`,
    trustData,
    trustsHref: `${supplierPath}/trusts${searchQueryString}`,
    userDoesNotHaveContactAdded: !userHasContact,
  });
};

type AddContactHandler = (
  res: Response,
  supplierPage: NonNullable<SupplierPage>,
  userId: number,
) => Promise<void>;

const getSupplierAddContact = ({
  deviceTypeId,
  gmdnTerm,
  searchQueryString,
  supplier,
  supplierPath,
}: NonNullable<SupplierPage>) => ({
  addContactHref: `${supplierPath}/add-contact${searchQueryString}`,
  doneHref: `${supplierPath}/add-contact/done${searchQueryString}`,
  name: `${gmdnTerm} by ${supplier.manOrganisationName}`,
  scope: {
    aggregationId: null,
    gmdnCode: deviceTypeId,
    manufacturerId: supplier.manufacturerId,
  } satisfies ContactScope,
  supplierHref: `${supplierPath}${searchQueryString}`,
});

const addContactHandler =
  (
    getSupplierPage: (req: Request) => Promise<SupplierPage>,
    handle: AddContactHandler,
  ) =>
  async (req: Request, res: Response) => {
    const userId = req.user?.id;

    if (userId === undefined) {
      throw new Error("Unable to determine user ID");
    }

    const supplierPage = await getSupplierPage(req);

    if (!supplierPage) {
      res.status(404).render("not-found");
      return;
    }

    await handle(res, supplierPage, userId);
  };

const renderAddContactPage: AddContactHandler = async (
  res,
  supplierPage,
  userId,
) => {
  const { addContactHref, name, scope, supplierHref } =
    getSupplierAddContact(supplierPage);
  const { contact, isContact, organisation } = await getAddContactState(
    userId,
    scope,
  );

  if (isContact) {
    res.redirect(supplierHref);
    return;
  }

  res.render("add-contact/index", {
    addContactHref,
    contact,
    name,
    organisationName: organisation.organisationName,
    pageHref: supplierHref,
  });
};

const addContact: AddContactHandler = async (res, supplierPage, userId) => {
  const { doneHref, scope, supplierHref } = getSupplierAddContact(supplierPage);
  const added = await addUserAsContact(userId, scope);

  res.redirect(added ? doneHref : supplierHref);
};

const renderAddContactDonePage: AddContactHandler = async (
  res,
  supplierPage,
  userId,
) => {
  const { name, scope, supplierHref } = getSupplierAddContact(supplierPage);
  const { isContact } = await getAddContactState(userId, scope);

  // Only once they're a contact
  if (!isContact) {
    res.redirect(supplierHref);
    return;
  }

  res.render("add-contact/done", { name, pageHref: supplierHref });
};

export const renderDeviceTypeSupplierAddContactInCategory = addContactHandler(
  getSupplierInCategory,
  renderAddContactPage,
);

export const renderDeviceTypeSupplierAddContactFromSearch = addContactHandler(
  getSupplierInSearch,
  renderAddContactPage,
);

export const postDeviceTypeSupplierAddContactInCategory = addContactHandler(
  getSupplierInCategory,
  addContact,
);

export const postDeviceTypeSupplierAddContactFromSearch = addContactHandler(
  getSupplierInSearch,
  addContact,
);

export const renderDeviceTypeSupplierAddContactDoneInCategory =
  addContactHandler(getSupplierInCategory, renderAddContactDonePage);

export const renderDeviceTypeSupplierAddContactDoneFromSearch =
  addContactHandler(getSupplierInSearch, renderAddContactDonePage);

// The trusts pages for the supplier's devices of the type sit beneath its
// page, wherever that was reached from
const getSupplierTrustsScope = (
  supplierPage: SupplierPage,
): DeviceTypeTrustsScope | undefined => {
  if (!supplierPage) {
    return undefined;
  }

  const { searchQueryString, supplier, supplierPath } = supplierPage;
  const supplierHref = `${supplierPath}${searchQueryString}`;

  return {
    breadcrumbs: [
      ...supplierPage.breadcrumbs,
      { href: supplierHref, text: supplier.manOrganisationName },
    ],
    gmdnCode: supplierPage.deviceTypeId,
    gmdnTerm: supplierPage.gmdnTerm,
    manufacturerId: supplier.manufacturerId,
    parentHref: supplierHref,
    relatedTrustsPath: `${supplierPath}/related-trusts`,
    searchQueryString,
    supplierName: supplier.manOrganisationName,
  };
};

export const renderDeviceTypeSupplier = async (req: Request, res: Response) => {
  await renderSupplierPage(res, await getSupplierInCategory(req), req.user?.id);
};

export const renderDeviceTypeSupplierFromSearch = async (
  req: Request,
  res: Response,
) => {
  await renderSupplierPage(res, await getSupplierInSearch(req), req.user?.id);
};

export const renderDeviceTypeSupplierTrusts = async (
  req: Request,
  res: Response,
) => {
  await renderTrustsPage(
    res,
    getSupplierTrustsScope(await getSupplierInCategory(req)),
  );
};

export const renderDeviceTypeSupplierTrustsFromSearch = async (
  req: Request,
  res: Response,
) => {
  await renderTrustsPage(
    res,
    getSupplierTrustsScope(await getSupplierInSearch(req)),
  );
};

export const renderDeviceTypeSupplierRelatedTrusts = async (
  req: Request,
  res: Response,
) => {
  await renderRelatedTrustsPage(
    req,
    res,
    getSupplierTrustsScope(await getSupplierInCategory(req)),
  );
};

export const renderDeviceTypeSupplierRelatedTrustsFromSearch = async (
  req: Request,
  res: Response,
) => {
  await renderRelatedTrustsPage(
    req,
    res,
    getSupplierTrustsScope(await getSupplierInSearch(req)),
  );
};

export const renderDeviceTypeSupplierRelatedContract = async (
  req: Request,
  res: Response,
) => {
  await renderRelatedContractPage(
    req,
    res,
    getSupplierTrustsScope(await getSupplierInCategory(req)),
  );
};

export const renderDeviceTypeSupplierRelatedContractFromSearch = async (
  req: Request,
  res: Response,
) => {
  await renderRelatedContractPage(
    req,
    res,
    getSupplierTrustsScope(await getSupplierInSearch(req)),
  );
};
