import request from "supertest";
import { describe, expect, it, vi } from "vitest";

import app from "../app.js";
import { loginAndGetCookie } from "../tests/helpers.js";
import { signOut } from "./session.controller.js";

describe("Session controller", () => {
  it("GET /sign-in should return 200 and sign-in page", async () => {
    const response = await request(app).get("/sign-in");
    expect(response.status).toBe(200);
    expect(response.text).toContain("Sign in");
  });

  it("GET /sign-in while already signed in should redirect to dashboard", async () => {
    const cookies = await loginAndGetCookie();

    const response = await request(app).get("/sign-in").set("Cookie", cookies);

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe("/dashboard");
  });

  it("POST /sign-in with invalid credentials should redirect to /sign-in with failure message", async () => {
    const response = await request(app)
      .post("/sign-in")
      .send({ password: "invalid", username: "invalid" });

    console.log(response.text);

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe("/sign-in");
  });

  it("GET /sign-in after a failed CIS2 sign-in shows the CIS2 failure message", async () => {
    const agent = request.agent(app);

    const callback = await agent
      .get("/callback")
      .query({ error: "access_denied", error_description: "User cancelled sign in" });

    expect(callback.status).toBe(302);
    expect(callback.headers.location).toBe("/sign-in");

    const response = await agent.get("/sign-in");

    expect(response.text).toContain("There is a problem signing in with your Care Identity");
    expect(response.text).toContain("User cancelled sign in");
    expect(response.text).not.toContain("Check your details and try again");
  });

  it("GET /sign-in after a failed local sign-in shows the existing message, not the CIS2 one", async () => {
    const agent = request.agent(app);

    await agent.post("/sign-in").send({ password: "invalid", username: "invalid" });

    const response = await agent.get("/sign-in");

    expect(response.text).toContain("Check your details and try again");
    expect(response.text).not.toContain("signing in with your Care Identity");
  });

  it("GET /sign-in shows a failure message only once", async () => {
    const agent = request.agent(app);

    await agent.post("/sign-in").send({ password: "invalid", username: "invalid" });
    await agent.get("/sign-in");

    const response = await agent.get("/sign-in");

    expect(response.text).not.toContain("There is a problem");
  });

  it("GET /sign-out should redirect to root", async () => {
    const cookies = await loginAndGetCookie();

    const response = await request(app).get("/sign-out").set("Cookie", cookies);

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe("/");
  });

  it("GET /sign-out should be accessible without authentication", async () => {
    const response = await request(app).get("/sign-out").redirects(0);

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe("/");
  });

  it("GET /sign-out handles logout errors by returning 500", () => {
    const logoutError = new Error(
      "logout failed (simulated error for testing, don't worry if you see this in the test logs!)",
    );
    const req = {
      logout: vi.fn((cb) => cb(logoutError) as Error),
    } as never;

    const status = vi.fn().mockReturnThis();
    const send = vi.fn();
    const res = { send, status } as never;

    signOut(req, res);

    expect(status).toHaveBeenCalledWith(500);
    expect(send).toHaveBeenCalledWith("Error during logout");
  });

  it("GET protected page should redirect to /sign-in when not authenticated", async () => {
    const response = await request(app).get("/search").redirects(0);

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe("/sign-in");
  });

  it("GET another protected page should redirect to /sign-in when not authenticated", async () => {
    const response = await request(app).get("/search-results").redirects(0);

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe("/sign-in");
  });
});
