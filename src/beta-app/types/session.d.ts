import "express-session";

declare module "express-session" {
  interface SessionData {
    messages?: string[];
    // The page to say so on, once, after the user removes themselves as a
    // contact
    removedContact?: { name: string; pageHref: string };
  }
}
