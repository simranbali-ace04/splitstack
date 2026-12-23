"use strict";

const { once } = require("node:events");
const app = require("../server");

const results = [];
let server;
let baseUrl;

async function request(method, urlPath, body) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return { status: res.status, body: parsed };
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
    results.push({ name, expected, actual, passed: ok, detail });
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

  await run("GET /api/expenses - legacy collection route returns 404", 404, () =>
    request("GET", "/api/expenses")
  );

  await run("POST /api/expenses - legacy create route returns 404", 404, () =>
    request("POST", "/api/expenses", {})
  );

  await run("GET /api/expenses/:id - legacy item route returns 404", 404, () =>
    request("GET", "/api/expenses/6a98473e6d5d1ad68890df4b")
  );

  await run("GET /api/groups/:groupId/expenses - still requires auth", 401, () =>
    request("GET", "/api/groups/6a98473e6d5d1ad68890df4b/expenses")
  );
}

function printResults() {
  console.log("\nLegacy expenses route removal");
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
