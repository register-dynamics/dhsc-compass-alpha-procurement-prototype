import { Router } from "express";

import {
  postDeviceTypeSupplierAddContactFromSearch,
  postDeviceTypeSupplierAddContactInCategory,
  renderDeviceType,
  renderDeviceTypeRelatedContract,
  renderDeviceTypeRelatedTrusts,
  renderDeviceTypeSupplier,
  renderDeviceTypeSupplierAddContactDoneFromSearch,
  renderDeviceTypeSupplierAddContactDoneInCategory,
  renderDeviceTypeSupplierAddContactFromSearch,
  renderDeviceTypeSupplierAddContactInCategory,
  renderDeviceTypeSupplierFromSearch,
  renderDeviceTypeSupplierRelatedContract,
  renderDeviceTypeSupplierRelatedContractFromSearch,
  renderDeviceTypeSupplierRelatedTrusts,
  renderDeviceTypeSupplierRelatedTrustsFromSearch,
  renderDeviceTypeSupplierTrusts,
  renderDeviceTypeSupplierTrustsFromSearch,
  renderDeviceTypeTrusts,
} from "../controllers/deviceType.controller.js";
import { registerRoutes, type RouteDefinition } from "./route-definitions.js";

const router = Router();

const categorySupplierPath =
  "/category/:categoryId/device-type/:deviceTypeId/supplier/:supplierId";
const searchSupplierPath = "/device-type/:deviceTypeId/supplier/:supplierId";

const routeDefinitions: RouteDefinition[] = [
  {
    handler: renderDeviceType,
    method: "get",
    path: "/category/:categoryId/device-type/:deviceTypeId",
  },
  {
    handler: renderDeviceTypeTrusts,
    method: "get",
    path: "/category/:categoryId/device-type/:deviceTypeId/trusts",
  },
  {
    handler: renderDeviceTypeRelatedTrusts,
    method: "get",
    path: "/category/:categoryId/device-type/:deviceTypeId/related-trusts",
  },
  {
    handler: renderDeviceTypeRelatedContract,
    method: "get",
    path: "/category/:categoryId/device-type/:deviceTypeId/related-trusts/contract/:contractId",
  },
  {
    // Device type x supplier from GMDN category browse
    handler: renderDeviceTypeSupplier,
    method: "get",
    path: categorySupplierPath,
  },
  {
    handler: renderDeviceTypeSupplierTrusts,
    method: "get",
    path: `${categorySupplierPath}/trusts`,
  },
  {
    handler: renderDeviceTypeSupplierRelatedTrusts,
    method: "get",
    path: `${categorySupplierPath}/related-trusts`,
  },
  {
    handler: renderDeviceTypeSupplierRelatedContract,
    method: "get",
    path: `${categorySupplierPath}/related-trusts/contract/:contractId`,
  },
  {
    // Device type x supplier from search
    handler: renderDeviceTypeSupplierFromSearch,
    method: "get",
    path: searchSupplierPath,
  },
  {
    handler: renderDeviceTypeSupplierTrustsFromSearch,
    method: "get",
    path: `${searchSupplierPath}/trusts`,
  },
  {
    handler: renderDeviceTypeSupplierRelatedTrustsFromSearch,
    method: "get",
    path: `${searchSupplierPath}/related-trusts`,
  },
  {
    handler: renderDeviceTypeSupplierRelatedContractFromSearch,
    method: "get",
    path: `${searchSupplierPath}/related-trusts/contract/:contractId`,
  },
  {
    handler: renderDeviceTypeSupplierAddContactFromSearch,
    method: "get",
    path: `${searchSupplierPath}/add-contact`,
  },
  {
    handler: postDeviceTypeSupplierAddContactFromSearch,
    method: "post",
    path: `${searchSupplierPath}/add-contact`,
  },
  {
    handler: renderDeviceTypeSupplierAddContactDoneFromSearch,
    method: "get",
    path: `${searchSupplierPath}/add-contact/done`,
  },
  {
    handler: renderDeviceTypeSupplierAddContactInCategory,
    method: "get",
    path: `${categorySupplierPath}/add-contact`,
  },
  {
    handler: postDeviceTypeSupplierAddContactInCategory,
    method: "post",
    path: `${categorySupplierPath}/add-contact`,
  },
  {
    handler: renderDeviceTypeSupplierAddContactDoneInCategory,
    method: "get",
    path: `${categorySupplierPath}/add-contact/done`,
  },
];

registerRoutes(router, routeDefinitions);

export { routeDefinitions as deviceTypeRouteDefinitions };

export default router;
