const DEFAULT_SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 8; // 8 hours in milliseconds

const resolveSessionMaxAgeMs = (rawValue: string | undefined) => {
  const parsedValue = Number(rawValue);

  if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
    return DEFAULT_SESSION_MAX_AGE_MS;
  }

  return parsedValue;
};

const config = {
  app: {
    name: "Exchange medtech knowledge",
  },
  database: {
    database: process.env.DATABASE_NAME,
    host: process.env.DATABASE_HOST,
    password: process.env.DATABASE_PASSWORD,
    password_file: process.env.DATABASE_PASSWORD_FILE,
    user: process.env.DATABASE_USER,
  },
  env: process.env.NODE_ENV ?? "development",
  oidc: {
    acrValues: process.env.CIS2_ACR_VALUES ?? "AAL2_OR_AAL3_ANY",
    authorizationUrl: process.env.CIS2_AUTHORIZATION_URL ?? "",
    clientId: process.env.CIS2_CLIENT_ID ?? "",
    clientSecret: process.env.CIS2_CLIENT_SECRET ?? "",
    issuer: process.env.CIS2_ISSUER ?? "",
    redirectUri: process.env.CIS2_REDIRECT_URI ?? "",
    // "openid" is always added by passport-openidconnect, so it isn't listed here
    scope: ["profile", "email", "nhsperson", "associatedorgs", "nationalrbacaccess"],
    tokenUrl: process.env.CIS2_TOKEN_URL ?? "",
    userInfoUrl: process.env.CIS2_USER_INFO_URL ?? "",
  },
  search: {
    pageSize: 25,
  },
  session: {
    cookie: {
      httpOnly: true,
      maxAgeMs: resolveSessionMaxAgeMs(process.env.SESSION_COOKIE_MAX_AGE_MS),
      sameSite: "lax" as const,
    },
    secret: process.env.SESSION_SECRET ?? "default-secret",
  },
};

export default config;
