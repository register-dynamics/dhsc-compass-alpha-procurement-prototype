// Used by the SDKs when a connection string has no IngestionEndpoint
const DEFAULT_INGESTION_ENDPOINT = "https://dc.services.visualstudio.com";

/**
 * Extracts the ingestion endpoint origin from an Application Insights connection string.
 * Connection strings are semicolon-separated `Key=Value` pairs with case-insensitive keys.
 * We pull the IngestionEndpoint value and return its origin (scheme + host + port).
 */
export const getIngestionOrigin = (connectionString: string): string => {
  const ingestionEndpoint = connectionString
    .split(";")
    .map((pair) => {
      const separatorIndex = pair.indexOf("=");
      return [
        pair.slice(0, separatorIndex).trim().toLowerCase(),
        pair.slice(separatorIndex + 1).trim(),
      ];
    })
    // An empty value is treated as missing
    .find(([key, value]) => key === "ingestionendpoint" && value)?.[1];

  try {
    return new URL(ingestionEndpoint ?? DEFAULT_INGESTION_ENDPOINT).origin;
  } catch {
    return DEFAULT_INGESTION_ENDPOINT;
  }
};
