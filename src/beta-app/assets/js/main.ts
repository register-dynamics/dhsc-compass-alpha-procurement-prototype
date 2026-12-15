// Entry point for the client-side bundle loaded on every page
import { initAll } from "nhsuk-frontend";

import { initAppInsights } from "./app-insights.js";
import { initMarkUsefulButtons } from "./mark-useful.js";
import { initPaginatedTables } from "./paginated-table.js";

// Init AppInsights first to capture any errors
initAppInsights();
initAll();
initMarkUsefulButtons();
initPaginatedTables();
