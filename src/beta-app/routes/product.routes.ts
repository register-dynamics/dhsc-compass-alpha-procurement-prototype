import { Router } from "express";

import {
  postMarkUseful,
  postProductAddContact,
  postProductAddContactInCategory,
  postProductRemoveContact,
  postProductRemoveContactInCategory,
  postUnmarkUseful,
  renderProduct,
  renderProductAddContact,
  renderProductAddContactDone,
  renderProductAddContactDoneInCategory,
  renderProductAddContactInCategory,
  renderProductInCategory,
  renderProductRelatedContract,
  renderProductRelatedContractInCategory,
  renderProductRelatedTrusts,
  renderProductRelatedTrustsInCategory,
  renderProductRemoveContact,
  renderProductRemoveContactInCategory,
  renderProductTrustExperience,
  renderProductTrustExperienceInCategory,
  renderProductTrusts,
  renderProductTrustsInCategory,
} from "../controllers/product.controller.js";
import { registerRoutes, type RouteDefinition } from "./route-definitions.js";

const router = Router();

// An aggregation can span several device types, so the page is for its
// products of one type.
const searchProductPath =
  "/device-type/:deviceTypeId/supplier/:supplierId/product/:aggregationId";
const categoryProductPath = `/category/:categoryId${searchProductPath}`;

const routeDefinitions: RouteDefinition[] = [
  {
    handler: renderProduct,
    method: "get",
    path: searchProductPath,
  },
  {
    handler: renderProductInCategory,
    method: "get",
    path: categoryProductPath,
  },
  {
    handler: renderProductTrustsInCategory,
    method: "get",
    path: `${categoryProductPath}/trusts`,
  },
  {
    handler: renderProductRelatedTrustsInCategory,
    method: "get",
    path: `${categoryProductPath}/related-trusts`,
  },
  {
    handler: renderProductRelatedContractInCategory,
    method: "get",
    path: `${categoryProductPath}/related-trusts/contract/:contractId`,
  },
  {
    handler: renderProductTrustExperienceInCategory,
    method: "get",
    path: `${categoryProductPath}/trust/:trustId`,
  },
  {
    handler: postMarkUseful,
    method: "post",
    path: "/product/mark-useful",
  },
  {
    handler: postUnmarkUseful,
    method: "post",
    path: "/product/unmark-useful",
  },
  {
    handler: renderProductTrusts,
    method: "get",
    path: `${searchProductPath}/trusts`,
  },
  {
    handler: renderProductRelatedTrusts,
    method: "get",
    path: `${searchProductPath}/related-trusts`,
  },
  {
    handler: renderProductRelatedContract,
    method: "get",
    path: `${searchProductPath}/related-trusts/contract/:contractId`,
  },
  {
    handler: renderProductTrustExperience,
    method: "get",
    path: `${searchProductPath}/trust/:trustId`,
  },
  {
    handler: renderProductAddContact,
    method: "get",
    path: `${searchProductPath}/add-contact`,
  },
  {
    handler: postProductAddContact,
    method: "post",
    path: `${searchProductPath}/add-contact`,
  },
  {
    handler: renderProductAddContactDone,
    method: "get",
    path: `${searchProductPath}/add-contact/done`,
  },
  {
    handler: renderProductAddContactInCategory,
    method: "get",
    path: `${categoryProductPath}/add-contact`,
  },
  {
    handler: postProductAddContactInCategory,
    method: "post",
    path: `${categoryProductPath}/add-contact`,
  },
  {
    handler: renderProductAddContactDoneInCategory,
    method: "get",
    path: `${categoryProductPath}/add-contact/done`,
  },
  {
    handler: renderProductRemoveContact,
    method: "get",
    path: `${searchProductPath}/remove-contact`,
  },
  {
    handler: postProductRemoveContact,
    method: "post",
    path: `${searchProductPath}/remove-contact`,
  },
  {
    handler: renderProductRemoveContactInCategory,
    method: "get",
    path: `${categoryProductPath}/remove-contact`,
  },
  {
    handler: postProductRemoveContactInCategory,
    method: "post",
    path: `${categoryProductPath}/remove-contact`,
  },
];

registerRoutes(router, routeDefinitions);

export { routeDefinitions as productRouteDefinitions };

export default router;
