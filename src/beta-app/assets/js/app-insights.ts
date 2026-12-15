import { ApplicationInsights } from "@microsoft/applicationinsights-web";

export const initAppInsights = () => {
  const connectionString = document.querySelector<HTMLMetaElement>(
    'meta[name="appinsights-connection-string"]',
  )?.content;

  if (!connectionString) {
    return;
  }

  const appInsights = new ApplicationInsights({
    config: {
      connectionString,
      extensionConfig: {
        AppInsightsCfgSyncPlugin: { blkCdnCfg: true },
      },
    },
  });

  appInsights.loadAppInsights();
  appInsights.trackPageView();
};
