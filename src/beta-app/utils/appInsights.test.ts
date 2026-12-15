import { describe, expect, it } from "vitest";

import { getIngestionOrigin } from "./appInsights.js";

describe("getIngestionOrigin", () => {
  it("returns the origin of the connection string's ingestion endpoint", () => {
    expect(
      getIngestionOrigin(
        "InstrumentationKey=00000000-0000-0000-0000-000000000000;IngestionEndpoint=https://uksouth-1.in.applicationinsights.azure.com/;LiveEndpoint=https://uksouth.livediagnostics.monitor.azure.com/",
      ),
    ).toBe("https://uksouth-1.in.applicationinsights.azure.com");
  });

  it("matches the IngestionEndpoint key case-insensitively", () => {
    expect(
      getIngestionOrigin(
        "instrumentationkey=abc;ingestionendpoint=https://ukwest-0.in.applicationinsights.azure.com/",
      ),
    ).toBe("https://ukwest-0.in.applicationinsights.azure.com");
  });

  it.each([
    ["has no ingestion endpoint", "InstrumentationKey=abc"],
    [
      "has an invalid ingestion endpoint",
      "InstrumentationKey=abc;IngestionEndpoint=not a url",
    ],
  ])(
    "falls back to the default endpoint when the connection string %s",
    (_, connectionString) => {
      expect(getIngestionOrigin(connectionString)).toBe(
        "https://dc.services.visualstudio.com",
      );
    },
  );
});
