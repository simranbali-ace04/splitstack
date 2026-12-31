"use strict";

const { once } = require("node:events");
const { connectTestDB, cleanupTestDB } = require("./helpers/testDb");

const app = require("../server");
const User = require("../models/user.model");

const DB_NAME = `splitstack_auth_me_test_${Date.now()}`;
const results = [];
const ctx = {
  name: "Current User Test",
  email: "current.user@example.com",
  password: "current-user-test-password",
};

let server;
let baseUrl;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertCookieCleared(setCookies) {
  const cleared = (setCookies || []).find((header) =>
    header.startsWith("token="),
  );
  assert(cleared, "401 response did not clear the stale token cookie");
  assert(cleared.startsWith("token=;"), "token cookie value was not emptied");
  const expiresMatch = /expires=([^;]+)/i.exec(cleared);
  assert(expiresMatch, "cleared token cookie missing Expires attribute");
  assert(
    new Date(expiresMatch[1]).getTime() <= Date.now(),
    "cleared token cookie does not expire in the past",
  );
}

async function request(method, urlPath, { body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (cookie) {
    headers.Cookie = cookie;
  }

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }

  return {
    status: res.status,
    body: parsed,
    setCookies: res.headers.getSetCookie(),
  };
}

async function run(name, fn) {
  try {
    await fn();
    results.push({ name, passed: true, detail: "PASS" });
  } catch (error) {
    results.push({ name, passed: false, detail: error.message });
  }
}

async function setup() {
  await connectTestDB(DB_NAME);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}

async function teardown() {
  if (server) {
    server.closeAllConnections?.();
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  await cleanupTestDB();
}

async function main() {
  await setup();
  let cookie = "";

  await run("GET /api/auth/me returns 401 without authentication", async () => {
    const res = await request("GET", "/api/auth/me");
    assert(res.status === 401, `expected 401, got ${res.status}`);
    assert(
      res.body && res.body.message === "Access denied. No token provided",
      "unexpected unauthenticated response"
    );
  });

  await run("GET /api/auth/me rejects a stale invalid cookie and clears it", async () => {
    const res = await request("GET", "/api/auth/me", {
      cookie: "token=stale.invalid.token",
    });
    assert(res.status === 401, `expected 401, got ${res.status}`);
    assert(
      res.body && res.body.message === "Invalid token",
      "unexpected invalid-cookie response",
    );
    assertCookieCleared(res.setCookies);
  });

  await run("Register and log in a test user", async () => {
    const register = await request("POST", "/api/auth/register", {
      body: {
        name: ctx.name,
        email: ctx.email,
        password: ctx.password,
      },
    });
    assert(register.status === 201, `expected 201, got ${register.status}`);
    ctx.userId = register.body.user;

    const login = await request("POST", "/api/auth/login", {
      body: { email: ctx.email, password: ctx.password },
    });
    assert(login.status === 200, `expected 200, got ${login.status}`);
    const tokenCookie = login.setCookies.find((header) =>
      header.startsWith("token=")
    );
    assert(tokenCookie, "login did not set the token cookie");
    cookie = tokenCookie.split(";")[0];
    ctx.token = cookie.slice("token=".length);
  });

  await run("GET /api/auth/me returns safe user fields when authenticated", async () => {
    const res = await request("GET", "/api/auth/me", { cookie });
    assert(res.status === 200, `expected 200, got ${res.status}`);
    assert(res.body && res.body.user, "response missing user");

    const user = res.body.user;
    assert(user._id === ctx.userId, "user id mismatch");
    assert(user.name === ctx.name, "user name mismatch");
    assert(user.email === ctx.email, "user email mismatch");
    assert(
      Object.keys(user).sort().join(",") === "_id,email,name",
      "response includes unexpected user fields"
    );
    assert(!Object.hasOwn(user, "password"), "password hash leaked");
    assert(!Object.hasOwn(res.body, "token"), "token leaked in response body");
    assert(
      !JSON.stringify(res.body).includes(ctx.token),
      "JWT leaked in response body"
    );
  });

  await run("GET /api/auth/me returns 401 when the user no longer exists", async () => {
    await User.deleteOne({ _id: ctx.userId });

    const res = await request("GET", "/api/auth/me", { cookie });
    assert(res.status === 401, `expected 401, got ${res.status}`);
    assert(
      res.body && res.body.message === "User not found",
      "unexpected deleted-user response"
    );
    assertCookieCleared(res.setCookies);
  });
}

function printResults() {
  console.log("\nCurrent authenticated user endpoint");
  console.log("| Test case | Result |");
  console.log("| --- | --- |");
  for (const result of results) {
    console.log(`| ${result.name} | ${result.passed ? "PASS" : "FAIL"} |`);
  }

  const passed = results.filter((result) => result.passed).length;
  console.log(`\n${passed}/${results.length} passed`);

  const failures = results.filter((result) => !result.passed);
  if (failures.length) {
    console.log("\nFailure details:");
    for (const failure of failures) {
      console.log(`- ${failure.name}: ${failure.detail}`);
    }
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error("Test setup/run error:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await teardown();
    } catch (error) {
      console.error("Test teardown error:", error);
      process.exitCode = 1;
    }
    printResults();
  });
