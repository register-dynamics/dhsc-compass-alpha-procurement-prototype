import pgConnect from "connect-pg-simple";
import express, { type ErrorRequestHandler } from "express";
import session from "express-session";
import helmet from "helmet";
import nunjucks from "nunjucks";

import config from "./config.js";
import { pgPool } from "./database/client.js";
import { exposeCurrentUser, initializeAuth } from "./middleware/auth.js";
import { helmetConfig, permissionsPolicy } from "./middleware/helmetConfig.js";
import deviceTypeRoutes from "./routes/deviceType.routes.js";
import indexRoutes from "./routes/index.routes.js";
import productRoutes from "./routes/product.routes.js";
import searchRoutes from "./routes/search.routes.js";
import sessionRoutes from "./routes/session.routes.js";

const app = express();

// Apply security-related HTTP headers using Helmet
app.use(helmet(helmetConfig));

// Apply Permissions-Policy header that Helmet does not provide built-in support for
app.use(permissionsPolicy);

// Parse URL-encoded bodies (as sent by HTML forms) - used by passport for login form submission
app.use(express.urlencoded({ extended: false }));

// Parse JSON bodies (as sent by API clients)
app.use(express.json());

// Configure session and authentication middleware
const sessionStore = new (pgConnect(session))({
  createTableIfMissing: false,
  pool: pgPool,
  tableName: "user_sessions",
}) as session.Store;

const sessionOptions: session.SessionOptions = {
  cookie: {
    httpOnly: config.session.cookie.httpOnly,
    maxAge: config.session.cookie.maxAgeMs,
    sameSite: config.session.cookie.sameSite,
    secure: config.env === "production",
  },
  resave: false,
  saveUninitialized: true,
  secret: config.session.secret,
  store: sessionStore,
};

app.use(session(sessionOptions));
initializeAuth(app);
app.use(exposeCurrentUser);

// Set up Nunjucks templating engine with NHS Design System
const nunjucksEnv = nunjucks.configure(
  [
    "node_modules/nhsuk-frontend/dist/nhsuk/components",
    "node_modules/nhsuk-frontend/dist/nhsuk/macros",
    "node_modules/nhsuk-frontend/dist/nhsuk",
    "node_modules/nhsuk-frontend/dist",
    "views",
  ],
  {
    autoescape: true,
    express: app,
  },
);

nunjucksEnv.addGlobal("serviceName", config.app.name);
nunjucksEnv.addGlobal(
  "appInsightsConnectionString",
  config.appInsights.connectionString,
);

app.set("view engine", "html");

// Serve static files from the public directory
const publicDir = new URL("./public", import.meta.url).pathname;
app.use(express.static(publicDir));

// Hook-in to node_modules to serve the NHS Design System assets at /assets
app.use(
  "/assets",
  express.static("node_modules/nhsuk-frontend/dist/nhsuk/assets"),
);

// Register routes. Each route requires a signed-in user unless its definition
// is marked as public (see registerRoutes).
for (const router of [
  indexRoutes,
  searchRoutes,
  sessionRoutes,
  productRoutes,
  deviceTypeRoutes,
]) {
  app.use("/", router);
}

// Handle requests that do not match any registered route.
// This must be registered after all application routes.
app.use((req, res) => {
  res.status(404).render("not-found");
});

// Handle errors passed to next() and errors thrown by async route handlers.
// Keep the error details out of the response so that internal information is not exposed to users.
const globalErrorHandler: ErrorRequestHandler = (error, req, res, next) => {
  console.error("Unhandled application error", error);

  if (res.headersSent) {
    next(error);
    return;
  }

  res.status(500).render("error");
};

app.use(globalErrorHandler);

export default app;
