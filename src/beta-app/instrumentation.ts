// Loaded with `--import` before the app (see package.json scripts) so that
// Application Insights can instrument Express, pg etc. as they are loaded.
// Loaded via createRequire rather than an ESM import: applicationinsights is CommonJS
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const appInsights =
  require("applicationinsights") as typeof import("applicationinsights");

// Only enabled when a connection string is provided, so local development doesn't send telemetry
if (process.env.APPLICATIONINSIGHTS_CONNECTION_STRING) {
  appInsights.setup().start();
} else {
  console.warn(
    "Application Insights is not enabled. Set APPLICATIONINSIGHTS_CONNECTION_STRING to enable telemetry.",
  );
}

export default appInsights;
