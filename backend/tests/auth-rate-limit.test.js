"use strict";

const { once } = require("node:events");
const express = require("express");
const cookieParser = require("cookie-parser");
const authRoutes = require("../routes/auth.routes");

const RATE_LIMIT_MESSAGE = "Too many requests. Please try again later.";
const results = [];
let server;
let baseUrl;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function post(urlPath, body = {}) {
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
  return { status: res.status, body: parsed, headers: res.headers };
}

async function run(name, expected, fn) {
  let actual = "ERR";
  let detail = "";
  try {
    const r = await fn();
    actual = r.status;
    detail = (r.body && (r.body.message || r.body.error)) || "";
    const ok = Array.isArray(expected)
      ? expected.includes(actual)
      : actual === expected;
    results.push({
      name,
      expected: Array.isArray(expected) ? expected.join("|") : expected,
      actual,
      passed: ok,
      detail,
    });
  } catch (error) {
    results.push({
      name,
      expected,
      actual,
      passed: false,
      detail: error.message,
    });
  }
}

async function setup() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/api/auth", authRoutes);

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
}

async function main() {
  await setup();

  await run("Login - first 10 attempts are processed", 400, async () => {
    let last;
    for (let i = 0; i < 10; i += 1) {
      last = await post("/api/auth/login", {});
      assert(last.status === 400, `attempt ${i + 1} returned ${last.status}`);
    }
    return last;
  });

  await run("Login - 11th attempt returns 429", 429, async () => {
    const r = await post("/api/auth/login", {});
    assert(
      r.body && r.body.message === RATE_LIMIT_MESSAGE,
      `unexpected 429 body: ${JSON.stringify(r.body)}`
    );
    assert(
      r.headers.get("ratelimit-policy") === "10;w=900",
      `unexpected policy: ${r.headers.get("ratelimit-policy")}`
    );
    assert(
      (r.headers.get("ratelimit") || "").startsWith("limit=10,"),
      `unexpected ratelimit header: ${r.headers.get("ratelimit")}`
    );
    assert(r.headers.get("retry-after"), "Retry-After header missing");
    return r;
  });

  await run("Register - first 5 attempts are processed", 400, async () => {
    let last;
    for (let i = 0; i < 5; i += 1) {
      last = await post("/api/auth/register", {});
      assert(last.status === 400, `attempt ${i + 1} returned ${last.status}`);
    }
    return last;
  });

  await run("Register - 6th attempt returns 429", 429, async () => {
    const r = await post("/api/auth/register", {});
    assert(
      r.body && r.body.message === RATE_LIMIT_MESSAGE,
      `unexpected 429 body: ${JSON.stringify(r.body)}`
    );
    assert(
      r.headers.get("ratelimit-policy") === "5;w=3600",
      `unexpected policy: ${r.headers.get("ratelimit-policy")}`
    );
    assert(
      (r.headers.get("ratelimit") || "").startsWith("limit=5,"),
      `unexpected ratelimit header: ${r.headers.get("ratelimit")}`
    );
    assert(r.headers.get("retry-after"), "Retry-After header missing");
    return r;
  });

  await run("Logout - is not rate limited", 200, async () => {
    let last;
    for (let i = 0; i < 11; i += 1) {
      last = await post("/api/auth/logout", {});
      assert(last.status === 200, `logout ${i + 1} returned ${last.status}`);
    }
    return last;
  });
}

function printResults() {
  console.log("\nAuthentication rate limiting");
  console.log("| Test case | Expected | Actual | Result |");
  console.log("| --- | ---: | ---: | --- |");
  for (const result of results) {
    console.log(
      `| ${result.name} | ${result.expected} | ${result.actual} | ${
        result.passed ? "PASS" : "FAIL"
      } |`
    );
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
