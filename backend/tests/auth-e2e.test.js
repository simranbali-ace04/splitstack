"use strict";

const { once } = require("node:events");
const mongoose = require("mongoose");

const app = require("../server");
const {
  AUTH_COOKIE_NAME,
  AUTH_COOKIE_PATH,
  AUTH_SESSION_DURATION_MS,
} = require("../config/cookie");

const DB_NAME = `splitstack_auth_e2e_test_${Date.now()}`;
const results = [];
const ctx = {
  name: "E2E Test User",
  email: "e2e.user@example.com",
  password: "e2e-test-password",
};

let server;
let baseUrl;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }

  applySetCookie(setCookies) {
    for (const header of setCookies) {
      const [pair, ...rawAttributes] = header
        .split(";")
        .map((part) => part.trim());
      const equalsIndex = pair.indexOf("=");
      if (equalsIndex <= 0) continue;

      const name = pair.slice(0, equalsIndex).trim();
      const value = pair.slice(equalsIndex + 1).trim();
      const attributes = new Map();
      for (const attribute of rawAttributes) {
        const index = attribute.indexOf("=");
        if (index === -1) {
          attributes.set(attribute.toLowerCase(), "");
        } else {
          attributes.set(
            attribute.slice(0, index).trim().toLowerCase(),
            attribute.slice(index + 1).trim()
          );
        }
      }

      const maxAge = attributes.has("max-age")
        ? Number(attributes.get("max-age"))
        : undefined;
      const expires = attributes.has("expires")
        ? new Date(attributes.get("expires")).getTime()
        : undefined;
      const expired =
        value === "" ||
        (Number.isFinite(maxAge) && maxAge <= 0) ||
        (Number.isFinite(expires) && expires <= Date.now());

      if (expired) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  headerValue() {
    return Array.from(this.cookies.entries())
      .map(([name, value]) => `${name}=${value}`)
      .join("; ");
  }
}

async function request(method, urlPath, { body, jar } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let sentCookieHeader = null;
  if (jar) {
    const cookieHeader = jar.headerValue();
    if (cookieHeader) {
      headers.Cookie = cookieHeader;
      sentCookieHeader = cookieHeader;
    }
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

  const setCookies = res.headers.getSetCookie();
  if (jar) {
    jar.applySetCookie(setCookies);
  }

  return {
    status: res.status,
    body: parsed,
    headers: res.headers,
    setCookies,
    sentCookieHeader,
  };
}

function parseSetCookie(header) {
  const [pair, ...attributes] = header.split(";").map((part) => part.trim());
  const equalsIndex = pair.indexOf("=");
  const attributeMap = new Map();
  for (const attribute of attributes) {
    const index = attribute.indexOf("=");
    if (index === -1) {
      attributeMap.set(attribute.toLowerCase(), "");
    } else {
      attributeMap.set(
        attribute.slice(0, index).trim().toLowerCase(),
        attribute.slice(index + 1).trim()
      );
    }
  }
  return {
    name: equalsIndex <= 0 ? "" : pair.slice(0, equalsIndex).trim(),
    value: equalsIndex <= 0 ? "" : pair.slice(equalsIndex + 1).trim(),
    attributes: attributeMap,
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
  await mongoose.connect(process.env.MONGO_URI, { dbName: DB_NAME });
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

  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}

async function main() {
  await setup();
  const jar = new CookieJar();

  await run("Register a new user", async () => {
    const res = await request("POST", "/api/auth/register", {
      body: {
        name: ctx.name,
        email: ctx.email,
        password: ctx.password,
      },
    });
    assert(res.status === 201, `expected 201, got ${res.status}`);
    assert(
      res.body && res.body.message === "User registered successfully",
      "unexpected registration response"
    );
    assert(res.body.user, "registration response missing user id");
    ctx.userId = res.body.user;
  });

  await run("Log in and set JWT cookie", async () => {
    const res = await request("POST", "/api/auth/login", {
      body: { email: ctx.email, password: ctx.password },
      jar,
    });
    assert(res.status === 200, `expected 200, got ${res.status}`);
    assert(res.body && res.body.message === "Login successful", "unexpected login response");
    assert(!Object.prototype.hasOwnProperty.call(res.body, "token"), "token leaked in JSON body");

    const authHeader = res.setCookies.find((header) =>
      header.startsWith(`${AUTH_COOKIE_NAME}=`)
    );
    assert(authHeader, "login did not set the token cookie");
    const parsed = parseSetCookie(authHeader);
    assert(parsed.value.length > 0, "token cookie value is empty");
    assert(parsed.attributes.has("httponly"), "token cookie missing HttpOnly");
    assert(
      parsed.attributes.get("samesite") === "Lax",
      "token cookie missing SameSite=Lax"
    );
    assert(
      parsed.attributes.get("path") === AUTH_COOKIE_PATH,
      "token cookie path mismatch"
    );
    assert(
      parsed.attributes.get("max-age") === String(AUTH_SESSION_DURATION_MS / 1000),
      "token cookie max-age mismatch"
    );
    assert(jar.headerValue().startsWith(`${AUTH_COOKIE_NAME}=`), "cookie jar missing token");
  });

  await run("Access protected route with login cookie", async () => {
    const res = await request("GET", "/api/groups", { jar });
    assert(res.status === 200, `expected 200, got ${res.status}`);
    assert(Array.isArray(res.body), "groups response should be an array");
    assert(
      res.sentCookieHeader &&
        res.sentCookieHeader.startsWith(`${AUTH_COOKIE_NAME}=`),
      "login cookie was not sent with protected request"
    );
  });

  await run("Protected route returns 401 without authentication", async () => {
    const res = await request("GET", "/api/groups");
    assert(res.status === 401, `expected 401, got ${res.status}`);
    assert(
      res.body && res.body.message === "Access denied. No token provided",
      "unexpected 401 response"
    );
  });

  await run("Log out and clear authentication cookie", async () => {
    const res = await request("POST", "/api/auth/logout", { jar });
    assert(res.status === 200, `expected 200, got ${res.status}`);
    assert(res.body && res.body.message === "Logout successful", "unexpected logout response");

    const clearHeader = res.setCookies.find((header) =>
      header.startsWith(`${AUTH_COOKIE_NAME}=`)
    );
    assert(clearHeader, "logout did not return clearing Set-Cookie header");
    const parsed = parseSetCookie(clearHeader);
    assert(parsed.name === AUTH_COOKIE_NAME, "logout cleared the wrong cookie");
    assert(parsed.value === "", "logout cookie value should be empty");
    assert(parsed.attributes.has("httponly"), "cleared cookie missing HttpOnly");
    assert(
      parsed.attributes.get("samesite") === "Lax",
      "cleared cookie missing SameSite=Lax"
    );
    assert(
      parsed.attributes.get("path") === AUTH_COOKIE_PATH,
      "cleared cookie path mismatch"
    );
    const expires = new Date(parsed.attributes.get("expires")).getTime();
    assert(Number.isFinite(expires) && expires <= Date.now(), "cleared cookie not expired");
    assert(jar.headerValue() === "", "cookie jar still contains authentication cookie");
  });

  await run("Browser no longer sends cleared cookie", async () => {
    assert(jar.headerValue() === "", "cookie jar should be empty before final request");
    const res = await request("GET", "/api/groups", { jar });
    assert(res.sentCookieHeader === null, "cleared cookie was still sent in Cookie header");
    assert(res.status === 401, `expected 401 after logout, got ${res.status}`);
  });
}

function printResults() {
  console.log("\nEnd-to-end authentication flow");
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
