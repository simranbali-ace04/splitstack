"use strict";

const { once } = require("node:events");

const results = [];
let originalNodeEnv;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function loadApp(nodeEnv) {
  process.env.NODE_ENV = nodeEnv;
  const serverPath = require.resolve("../server");
  delete require.cache[serverPath];
  return require("../server");
}

async function requestFromApp(nodeEnv, urlPath) {
  const app = loadApp(nodeEnv);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const res = await fetch(`${baseUrl}${urlPath}`);
    await res.text();
    return { status: res.status, headers: res.headers };
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

function assertCommonHeaders(headers) {
  assert(headers.get("x-powered-by") === null, "X-Powered-By should be absent");
  assert(
    headers.get("x-content-type-options") === "nosniff",
    "X-Content-Type-Options should be nosniff"
  );
  assert(
    headers.get("x-frame-options") === "SAMEORIGIN",
    "X-Frame-Options should be SAMEORIGIN"
  );
  assert(
    headers.get("referrer-policy") === "no-referrer",
    "Referrer-Policy should be no-referrer"
  );
  assert(
    headers.get("cross-origin-resource-policy") === "same-origin",
    "Cross-Origin-Resource-Policy should be same-origin"
  );
  assert(
    (headers.get("content-security-policy") || "").includes("default-src 'self'"),
    "default Helmet Content-Security-Policy should be present"
  );
}

async function run(name, fn) {
  try {
    await fn();
    results.push({ name, passed: true, detail: "PASS" });
  } catch (error) {
    results.push({ name, passed: false, detail: error.message });
  }
}

async function main() {
  originalNodeEnv = process.env.NODE_ENV;

  await run("Development - security headers present, HSTS disabled", async () => {
    const res = await requestFromApp("development", "/api/groups");
    assert(res.status === 401, `expected 401 from protected route, got ${res.status}`);
    assertCommonHeaders(res.headers);
    assert(
      res.headers.get("strict-transport-security") === null,
      "HSTS should not be sent in development"
    );
  });

  await run("Production - security headers present, HSTS enabled", async () => {
    const res = await requestFromApp("production", "/api/groups");
    assert(res.status === 401, `expected 401 from protected route, got ${res.status}`);
    assertCommonHeaders(res.headers);
    const hsts = res.headers.get("strict-transport-security");
    assert(hsts && hsts.includes("max-age="), "HSTS header should be present in production");
    assert(hsts.includes("includeSubDomains"), "HSTS should includeSubDomains");
  });
}

function teardown() {
  if (originalNodeEnv === undefined) {
    delete process.env.NODE_ENV;
  } else {
    process.env.NODE_ENV = originalNodeEnv;
  }
}

function printResults() {
  console.log("\nSecurity headers");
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
  .finally(() => {
    teardown();
    printResults();
  });
