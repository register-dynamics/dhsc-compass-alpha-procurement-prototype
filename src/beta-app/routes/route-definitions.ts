import type { RequestHandler, Router } from "express";

import { ensureAuthenticated } from "../middleware/auth.js";

export interface RouteDefinition {
  auth?: boolean;
  // Params are `any` so handlers can declare typed route params (e.g. Request<{ id: string }>)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: RequestHandler<any>;
  method: RouteMethod;
  path: string;
}

type RouteMethod = "delete" | "get" | "patch" | "post" | "put";

// Authentication is checked by the route itself, so it applies to exactly the
// requests Express sends to the handler, whatever their case or trailing slash
export const registerRoutes = (
  router: Router,
  definitions: RouteDefinition[],
) => {
  for (const { auth, handler, method, path } of definitions) {
    if (auth === false) {
      router[method](path, handler);
    } else {
      router[method](path, ensureAuthenticated, handler);
    }
  }
};
