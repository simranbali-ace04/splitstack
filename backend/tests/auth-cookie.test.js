"use strict";

const path = require("node:path");
const { once } = require("node:events");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const express = require("express");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const User = require("../models/user.model");
const authRoutes = require("../routes/auth.routes");
const {
  AUTH_COOKIE_NAME,
  AUTH_COOKIE_PATH,
  AUTH_SESSION_DURATION_MS,
} = require("../config/cookie");

const DB_NAME = `splitstack_auth_cookie_test_${Date.now()}`;
const results = [];
let server;
let baseUrl;
let user;
let originalNodeEnv;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function parseSetCookie(setCookie) {
  const parts = (setCookie || "").split(";").map((part) => part.trim());
  const nameValue = parts[0] || "";
  const attributes = parts.slice(1);
  const findAttribute = (name) =>
    attributes.find(
      (attribute) => attribute.toLowerCase().split("=")[0] === name.toLowerCase()
    );
  return { nameValue, attributes, findAttribute };
}

function attributeValue(parsed, name) {
  const attribute = parsed.findAttribute(name);
  if (!attribute || !attribute.includes("=")) return undefined;
  return attribute.slice(attribute.indexOf("=") + 1);
}

function assertCookieFlags(parsed, { secure }) {
  assert(parsed.nameValue.startsWith(`${AUTH_COOKIE_NAME}=`), "unexpected cookie name");
  assert(parsed.findAttribute("HttpOnly"), "HttpOnly flag missing");
  assert(
    (parsed.findAttribute("SameSite") || "").toLowerCase() === "samesite=lax",
    "SameSite=Lax flag missing"
  );
  assert(parsed.findAttribute("Path") === `Path=${AUTH_COOKIE_PATH}`, "Path=/ missing");
  assert(Boolean(parsed.findAttribute("Secure")) === secure, `Secure flag mismatch`);
}

function assertSevenDayExpiry(parsed, token) {
  const maxAge = attributeValue(parsed, "Max-Age");
  assert(maxAge === "604800", `Max-Age expected 604800, got ${maxAge}`);

  const expires = new Date(attributeValue(parsed, "Expires"));
  const expectedExpiry = Date.now() + AUTH_SESSION_DURATION_MS;
  assert(Number.isFinite(expires.getTime()), "Expires attribute missing");
  assert(
    Math.abs(expires.getTime() - expectedExpiry) < 10000,
    "cookie Expires is not approximately 7 days from now"
  );

  const decoded = jwt.decode(token);
  assert(decoded && typeof decoded === "object", "JWT payload missing");
  assert(
    decoded.exp - decoded.iat === 604800,
    `JWT lifetime expected 604800s, got ${decoded.exp - decoded.iat}`
  );
}

async function postJson(urlPath, body) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return { status: res.status, body: parsed, setCookie: res.headers.get("set-cookie") || "" };
}

async function login() {
  const result = await postJson("/api/auth/login", {
    email: user.email,
    password: "cookie-test-password",
  });
  assert(result.status === 200, `login returned ${result.status}`);
  assert(
    result.body && result.body.message === "Login successful",
    "unexpected login response"
  );
  const parsedCookie = parseSetCookie(result.setCookie);
  const token = parsedCookie.nameValue.slice(`${AUTH_COOKIE_NAME}=`.length);
  assert(token.length > 0, "login did not set token cookie");
  return { ...result, parsedCookie, token };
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
  originalNodeEnv = process.env.NODE_ENV;
  assert(
    AUTH_SESSION_DURATION_MS === 604800000,
    `session duration expected 604800000ms, got ${AUTH_SESSION_DURATION_MS}`
  );

  await mongoose.connect(process.env.MONGO_URI, { dbName: DB_NAME });
  const hashedPassword = await bcrypt.hash("cookie-test-password", 10);
  user = await User.create({
    name: "Cookie Test",
    email: "cookie.test@example.com",
    password: hashedPassword,
  });

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/api/auth", authRoutes);

  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}

async function teardown() {
  if (originalNodeEnv === undefined) {
    delete process.env.NODE_ENV;
  } else {
    process.env.NODE_ENV = originalNodeEnv;
  }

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

  await run("Login in development - 7 day JWT/cookie expiry and flags", async () => {
    process.env.NODE_ENV = "development";
    const { parsedCookie, token } = await login();
    assertCookieFlags(parsedCookie, { secure: false });
    assertSevenDayExpiry(parsedCookie, token);
  });

  await run("Login in production - 7 day JWT/cookie expiry and Secure flag", async () => {
    process.env.NODE_ENV = "production";
    const { parsedCookie, token } = await login();
    assertCookieFlags(parsedCookie, { secure: true });
    assertSevenDayExpiry(parsedCookie, token);
  });

  await run("Logout in production - clears cookie with matching flags", async () => {
    process.env.NODE_ENV = "production";
    const result = await postJson("/api/auth/logout", {});
    assert(result.status === 200, `logout returned ${result.status}`);
    assert(
      result.body && result.body.message === "Logout successful",
      "unexpected logout response"
    );
    const parsedCookie = parseSetCookie(result.setCookie);
    assert(parsedCookie.nameValue === `${AUTH_COOKIE_NAME}=`, "cookie was not cleared");
    assertCookieFlags(parsedCookie, { secure: true });
    const expires = new Date(attributeValue(parsedCookie, "Expires"));
    assert(
      Number.isFinite(expires.getTime()) && expires.getTime() <= Date.now(),
      "cleared cookie does not have a past Expires value"
    );
    assert(
      attributeValue(parsedCookie, "Max-Age") !== "604800",
      "cleared cookie unexpectedly has the 7-day Max-Age"
    );
  });

  await run("Logout in development - clears cookie with matching flags", async () => {
    process.env.NODE_ENV = "development";
    const result = await postJson("/api/auth/logout", {});
    assert(result.status === 200, `logout returned ${result.status}`);
    const parsedCookie = parseSetCookie(result.setCookie);
    assert(parsedCookie.nameValue === `${AUTH_COOKIE_NAME}=`, "cookie was not cleared");
    assertCookieFlags(parsedCookie, { secure: false });
    const expires = new Date(attributeValue(parsedCookie, "Expires"));
    assert(
      Number.isFinite(expires.getTime()) && expires.getTime() <= Date.now(),
      "cleared cookie does not have a past Expires value"
    );
  });
}

function printResults() {
  console.log("\nAuthentication cookie configuration");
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
