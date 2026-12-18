import { NextFunction, Request, RequestHandler, Response } from "express";
import passport from "passport";

export const renderSignIn = (req: Request, res: Response) => {
  // If the user is already authenticated, redirect them to the dashboard
  if (req.isAuthenticated()) {
    res.redirect("/dashboard");
    return;
  }

  const messages = req.session.messages ?? [];
  const failedMethod = messages.length > 0 ? req.session.signInMethod : undefined;

  // Show failure messages once, rather than on every later visit
  delete req.session.messages;
  delete req.session.signInMethod;

  res.render("sign-in", {
    cis2SignInError: failedMethod === "cis2" ? (messages.at(-1) ?? "") : undefined,
    signInHasFailed: failedMethod === "local",
  });
};

export const postSignIn = (req: Request, res: Response, next: NextFunction) => {
  req.session.signInMethod = "local";

  const authenticate = passport.authenticate("local", {
    failureMessage: true,
    failureRedirect: "/sign-in",
    successRedirect: "/dashboard",
  }) as RequestHandler;

  authenticate(req, res, next);
};

export const signOut = (req: Request, res: Response) => {
  req.logout((err) => {
    if (err) {
      console.error("Error during logout:", err);
      res.status(500).send("Error during logout");
      return;
    }

    res.redirect("/");
  });
};

export const oidcSignIn = (req: Request, res: Response, next: NextFunction) => {
  req.session.signInMethod = "cis2";

  const authenticate = passport.authenticate("oidc", {
    failureMessage: true,
    failureRedirect: "/sign-in",
    successRedirect: "/dashboard",
  }) as RequestHandler;

  authenticate(req, res, next);
};
