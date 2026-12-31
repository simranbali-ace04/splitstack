"use strict";

const { once } = require("node:events");
const jwt = require("jsonwebtoken");
const { connectTestDB, cleanupTestDB } = require("./helpers/testDb");

const app = require("../server");
const User = require("../models/user.model");

const DB_NAME = `splitstack_user_search_test_${Date.now()}`;
const results = [];
let server;
let baseUrl;
let ctx;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function tokenFor(user) {
  return jwt.sign(
    { id: user._id.toString(), email: user.email },
    process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: "1h" },
  );
}

async function search(query, { user = ctx.alice, cookie } = {}) {
  const headers = {};
  if (cookie !== undefined) {
    if (cookie) headers.Cookie = cookie;
  } else if (user) {
    headers.Cookie = `token=${tokenFor(user)}`;
  }

  const url = query === undefined
    ? "/api/users/search"
    : `/api/users/search?${query}`;
  const res = await fetch(`${baseUrl}${url}`, { headers });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: res.status, body, headers: res.headers };
}

async function run(name, expected, fn) {
  let actual = "ERR";
  let detail = "";
  try {
    const response = await fn();
    actual = response.status;
    detail =
      (response.body && (response.body.message || response.body.error)) || "";
    const passed = Array.isArray(expected)
      ? expected.includes(actual)
      : actual === expected;
    results.push({ name, expected, actual, passed, detail });
    return response;
  } catch (error) {
    results.push({
      name,
      expected,
      actual,
      passed: false,
      detail: error.message,
    });
    return null;
  }
}

async function setup() {
  await connectTestDB(DB_NAME);

  const alice = await User.create({
    name: "Alice Searcher",
    email: "alice.searcher@example.com",
    password: "temporary-password",
  });
  const aliceOther = await User.create({
    name: "Alice Other",
    email: "alice.other@example.com",
    password: "temporary-password",
  });
  const riya = await User.create({
    name: "Riya Sharma",
    email: "riya.sharma@example.com",
    password: "temporary-password",
  });
  const rahul = await User.create({
    name: "Rahul Verma",
    email: "rahul.verma@example.com",
    password: "temporary-password",
  });
  const regexUser = await User.create({
    name: "Regex Person",
    email: "regex.person@example.com",
    password: "temporary-password",
  });
  const deleted = await User.create({
    name: "Deleted Target",
    email: "deleted.target@example.com",
    password: "temporary-password",
  });

  const limitedUsers = [];
  for (let index = 1; index <= 12; index += 1) {
    const suffix = String(index).padStart(2, "0");
    limitedUsers.push(
      await User.create({
        name: `Match Person ${suffix}`,
        email: `match${suffix}@example.com`,
        password: "temporary-password",
      }),
    );
  }

  await User.deleteOne({ _id: deleted._id });

  ctx = {
    alice,
    aliceOther,
    riya,
    rahul,
    regexUser,
    deleted,
    limitedUsers,
  };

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

  await run("Search requires authentication", 401, async () => {
    const noCookie = await search(undefined, { user: null });
    assert(noCookie.status === 401, `no cookie returned ${noCookie.status}`);
    const badCookie = await search("q=riya", { cookie: "token=bad" });
    assert(badCookie.status === 401, `bad cookie returned ${badCookie.status}`);
    return noCookie;
  });

  await run("Search by name is case-insensitive and returns only ID and name", 200, async () => {
    const response = await search("q=RIYA");
    assert(response.status === 200, `expected 200, got ${response.status}`);
    assert(response.headers.get("cache-control") === "no-store", "missing no-store");
    assert(Array.isArray(response.body.users), "users array missing");
    assert(response.body.users.length === 1, `expected 1, got ${response.body.users.length}`);
    const user = response.body.users[0];
    assert(user._id === ctx.riya._id.toString(), "wrong user id");
    assert(user.name === "Riya Sharma", "wrong user name");
    assert(
      Object.keys(user).sort().join(",") === "_id,name",
      `unexpected user fields: ${Object.keys(user).join(",")}`,
    );
    assert(!JSON.stringify(response.body).includes("@"), "email leaked in response");
    return response;
  });

  await run("Search by full or partial email works without exposing email", 200, async () => {
    const byFull = await search(
      `q=${encodeURIComponent("rahul.verma@example.com")}`,
    );
    assert(byFull.body.users.length === 1, "full email search failed");
    assert(byFull.body.users[0]._id === ctx.rahul._id.toString(), "wrong match");
    assert(
      Object.keys(byFull.body.users[0]).sort().join(",") === "_id,name",
      "email field exposed",
    );

    const byPartial = await search(
      `q=${encodeURIComponent("sharma@example")}`,
    );
    assert(byPartial.body.users.length === 1, "partial email search failed");
    assert(byPartial.body.users[0].name === "Riya Sharma", "wrong partial match");
    assert(!JSON.stringify(byPartial.body).includes("@"), "email leaked");
    return byFull;
  });

  await run("Current user is excluded by name and by email", 200, async () => {
    const byName = await search("q=alice");
    assert(byName.body.users.length === 1, `expected 1 other Alice, got ${byName.body.users.length}`);
    assert(
      byName.body.users[0]._id === ctx.aliceOther._id.toString(),
      "current user or wrong match returned",
    );
    assert(
      !byName.body.users.some((user) => user._id === ctx.alice._id.toString()),
      "current user returned in name search",
    );

    const byEmail = await search(
      `q=${encodeURIComponent("alice.searcher@example.com")}`,
    );
    assert(byEmail.body.users.length === 0, "current user returned in email search");
    return byEmail;
  });

  await run("Short, blank, and missing queries return an empty list", 200, async () => {
    for (const query of ["q=", "q=%20%20", "q=a", "q=%20r%20"]) {
      const response = await search(query);
      assert(response.status === 200, `${query} returned ${response.status}`);
      assert(
        Array.isArray(response.body.users) && response.body.users.length === 0,
        `${query} should return no users`,
      );
    }
    const missing = await search(undefined);
    assert(missing.status === 200 && missing.body.users.length === 0, "missing q failed");
    return missing;
  });

  await run("Regex metacharacters are treated literally", 200, async () => {
    const wildcard = await search("q=.*");
    assert(wildcard.status === 200, `.* returned ${wildcard.status}`);
    assert(wildcard.body.users.length === 0, ".* matched users as regex");

    const bracket = await search(`q=${encodeURIComponent("[")}`);
    assert(bracket.status === 200, `[ returned ${bracket.status}`);
    assert(bracket.body.users.length === 0, "[ should not match users");
    return wildcard;
  });

  await run("Search results are sorted and limited to 10", 200, async () => {
    const response = await search("q=match");
    assert(response.status === 200, `expected 200, got ${response.status}`);
    assert(response.body.users.length === 10, `expected 10, got ${response.body.users.length}`);
    const names = response.body.users.map((user) => user.name);
    assert(names[0] === "Match Person 01", `unexpected first result: ${names[0]}`);
    assert(names[9] === "Match Person 10", `unexpected tenth result: ${names[9]}`);
    const sorted = [...names].sort((a, b) => a.localeCompare(b));
    assert(JSON.stringify(names) === JSON.stringify(sorted), "results not sorted by name");
    return response;
  });

  await run("Overlong, invalid, and repeated query parameters return 400", 400, async () => {
    const long = await search(`q=${"a".repeat(101)}`);
    assert(long.status === 400, `overlong query returned ${long.status}`);
    const repeated = await search("q=riya&q=rahul");
    assert(repeated.status === 400, `repeated q returned ${repeated.status}`);
    return long;
  });

  await run("Deleted users are not searchable", 200, async () => {
    const response = await search("q=deleted");
    assert(response.status === 200, `expected 200, got ${response.status}`);
    assert(response.body.users.length === 0, "deleted user returned in search");
    return response;
  });
}

function printResults() {
  console.log("\nUser search endpoint tests");
  console.log("| Test case | Expected | Actual | Result |");
  console.log("| --- | ---: | ---: | --- |");
  for (const result of results) {
    console.log(
      `| ${result.name} | ${
        Array.isArray(result.expected)
          ? result.expected.join("|")
          : result.expected
      } | ${result.actual} | ${result.passed ? "PASS" : "FAIL"} |`,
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
