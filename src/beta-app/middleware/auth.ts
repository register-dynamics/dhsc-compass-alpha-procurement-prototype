import type { Express, RequestHandler } from "express";

import argon2 from "argon2";
import passport, { type Profile } from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Strategy as OpenIDConnectStrategy } from "passport-openidconnect";

import type { User } from "../database/types.js";

import config from "../config.js";
import { db } from "../database/client.js";

export const normalizeAuthError = (error: unknown) => {
  if (error instanceof Error) {
    return error;
  }

  return new Error("Authentication error");
};

// Authentication context parsed from the ID token's acr, amr and auth_time claims
interface OidcContext {
  class?: string;
  methods?: string | string[];
  timestamp?: Date;
}

type OidcStrategyConstructor = new (
  options: {
    acrValues?: string;
    authorizationURL: string;
    callbackURL: string;
    clientID: string;
    clientSecret: string;
    issuer: string;
    scope?: string | string[];
    skipUserProfile?: boolean;
    tokenURL: string;
    userInfoURL: string;
  },
  verify: (
    issuer: string,
    profile: Profile,
    context: OidcContext,
    done: OidcVerifyDone,
  ) => void,
) => passport.Strategy;

type OidcVerifyDone = (error: Error | null, user?: false | User, info?: { message: string }) => void;

// CIS2 ACR values that satisfy each requested acr_values setting
const acceptableAcrValues: Record<string, string[]> = {
  AAL2_OR_AAL3_ANY: ["AAL2_OR_AAL3_ANY", "AAL3_ANY"],
  AAL3_ANY: ["AAL3_ANY"],
};

// Configure the local authentication strategy for Passport.js
passport.use(
  new LocalStrategy(function (username, password, done) {
    console.log("Authenticating user:", username);

    (async () => {
      const user = await db
        .withSchema("app")
        .selectFrom("users")
        .selectAll()
        .where("users.username", "=", username)
        .executeTakeFirst();

      if (!user) {
        console.log("User not found:", username);
        done(null, false, { message: "Invalid username" });
        return;
      }

      console.log("User found with id: ", user.id);

      const isValid = await argon2.verify(user.passwordHash, password);

      if (!isValid) {
        done(null, false, { message: "Invalid password" });
        return;
      }

      done(null, user);
    })().catch((error: unknown) => {
      done(normalizeAuthError(error));
    });
  }),
);

// Configure the OIDC authentication strategy for Passport.js
const OidcStrategy = OpenIDConnectStrategy as unknown as OidcStrategyConstructor;

const oidcStrategy = new OidcStrategy({
  acrValues: config.oidc.acrValues,
  authorizationURL: config.oidc.authorizationUrl,
  callbackURL: config.oidc.redirectUri,
  clientID: config.oidc.clientId,
  clientSecret: config.oidc.clientSecret,
  issuer: config.oidc.issuer,
  scope: config.oidc.scope,
  // Fetch UserInfo, where CIS2 returns the profile, email and nhsperson claims
  skipUserProfile: false,
  tokenURL: config.oidc.tokenUrl,
  userInfoURL: config.oidc.userInfoUrl,
}, (issuer: string, profile: Profile, context: OidcContext, done: OidcVerifyDone) => {
  void issuer;

  const allowedAcrValues = acceptableAcrValues[config.oidc.acrValues] ?? [config.oidc.acrValues];

  if (!context.class || !allowedAcrValues.includes(context.class)) {
    done(null, false, { message: "Insufficient authentication assurance level" });
    return;
  }

  (async () => {
    const existingUser = await db
      .withSchema("app")
      .selectFrom("users")
      .selectAll()
      .where("users.oidcSubject", "=", profile.id)
      .executeTakeFirst();

    if (existingUser) {
      done(null, existingUser);
      return;
    }

    console.log(profile);

    const givenName = profile.name?.givenName ?? profile.displayName;
    const lastName = profile.name?.familyName ?? "User";
    const username = `oidc:${profile.id}`;

    const newUser = await db
      .withSchema("app")
      .insertInto("users")
      .values({
        givenName,
        lastName,
        modifiedAt: new Date(),
        oidcSubject: profile.id,
        passwordHash: "",
        username,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    done(null, newUser);
  })().catch((error: unknown) => {
    done(normalizeAuthError(error));
  });
});

passport.use("oidc", oidcStrategy);

passport.serializeUser((user, done) => {
  const storedUser = user as User;

  done(null, storedUser.id);
});

passport.deserializeUser((id, done) => {
  db.withSchema("app")
    .selectFrom("users")
    .selectAll()
    .where("id", "=", id as number)
    .executeTakeFirst()
    .then((user) => {
      done(null, user ?? false);
    })
    .catch((err: unknown) => {
      done(normalizeAuthError(err));
    });
});

export const initializeAuth = (app: Express) => {
  app.use(passport.initialize());
  app.use(passport.session());
};

export const ensureAuthenticated: RequestHandler = (req, res, next) => {
  if (req.isAuthenticated()) {
    next();
    return;
  }
  res.redirect("/sign-in");
};

// Expose the signed-in user to views as `currentUser`
export const exposeCurrentUser: RequestHandler = (req, res, next) => {
  res.locals.currentUser = req.user;
  next();
};
