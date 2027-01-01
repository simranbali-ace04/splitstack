"use strict";

const { once } = require("node:events");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { connectTestDB, cleanupTestDB } = require("./helpers/testDb");

const app = require("../server");
const User = require("../models/user.model");
const Group = require("../models/group.model");
const Expense = require("../models/expense.model");

const DB_NAME = `splitstack_authz_security_test_${Date.now()}`;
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

async function request(method, urlPath, { body, user, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie !== undefined) {
    if (cookie) headers.Cookie = cookie;
  } else if (user) {
    headers.Cookie = `token=${tokenFor(user)}`;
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
  return { status: res.status, body: parsed, headers: res.headers };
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

function validExpenseBody(paidBy, splitUsers) {
  return {
    description: "Injected expense",
    amount: 100,
    paidBy: paidBy._id.toString(),
    splitAmong: splitUsers.map((user) => ({
      user: user._id.toString(),
      share: 100 / splitUsers.length,
    })),
    splitType: "equal",
  };
}

async function setup() {
  await connectTestDB(DB_NAME);

  const alice = await User.create({
    name: "Alice Admin",
    email: "alice.authz@test.com",
    password: "temporary-password",
  });
  const bob = await User.create({
    name: "Bob Member",
    email: "bob.authz@test.com",
    password: "temporary-password",
  });
  const carol = await User.create({
    name: "Carol Outsider",
    email: "carol.authz@test.com",
    password: "temporary-password",
  });
  const dave = await User.create({
    name: "Dave Other",
    email: "dave.authz@test.com",
    password: "temporary-password",
  });
  const deleted = await User.create({
    name: "Deleted Member",
    email: "deleted.authz@test.com",
    password: "temporary-password",
  });

  const groupA = await Group.create({
    name: "Alice Group",
    createdBy: alice._id,
    members: [
      { user: alice._id, role: "admin" },
      { user: bob._id, role: "member" },
    ],
  });
  const groupB = await Group.create({
    name: "Dave Group",
    createdBy: dave._id,
    members: [{ user: dave._id, role: "admin" }],
  });
  const groupC = await Group.create({
    name: "Carol Group",
    createdBy: carol._id,
    members: [{ user: carol._id, role: "admin" }],
  });
  const deletedGroup = await Group.create({
    name: "Deleted User Group",
    createdBy: deleted._id,
    members: [{ user: deleted._id, role: "admin" }],
  });
  const legacyCreator = await User.create({
    name: "Legacy Creator",
    email: "legacy.creator@test.com",
    password: "temporary-password",
  });
  const legacyCreatorGroup = await Group.create({
    name: "Legacy Creator Group",
    createdBy: legacyCreator._id,
    members: [
      { user: legacyCreator._id, role: "member" },
      { user: bob._id, role: "member" },
    ],
  });

  const expenseA = await Expense.create({
    description: "Alice Expense",
    amount: 100,
    group: groupA._id,
    paidBy: alice._id,
    splitAmong: [
      { user: alice._id, share: 50 },
      { user: bob._id, share: 50 },
    ],
    splitType: "equal",
    createdBy: alice._id,
  });
  const expenseB = await Expense.create({
    description: "Dave Expense",
    amount: 80,
    group: groupB._id,
    paidBy: dave._id,
    splitAmong: [{ user: dave._id, share: 80 }],
    splitType: "equal",
    createdBy: dave._id,
  });
  const expenseC = await Expense.create({
    description: "Carol Expense",
    amount: 60,
    group: groupC._id,
    paidBy: carol._id,
    splitAmong: [{ user: carol._id, share: 60 }],
    splitType: "equal",
    createdBy: carol._id,
  });
  const legacyCreatorExpense = await Expense.create({
    description: "Legacy Creator Expense",
    amount: 50,
    group: legacyCreatorGroup._id,
    paidBy: bob._id,
    splitAmong: [
      { user: legacyCreator._id, share: 25 },
      { user: bob._id, share: 25 },
    ],
    splitType: "equal",
    createdBy: bob._id,
  });

  await User.deleteOne({ _id: deleted._id });

  ctx = {
    alice,
    bob,
    carol,
    dave,
    deleted,
    groupA,
    groupB,
    groupC,
    deletedGroup,
    legacyCreator,
    legacyCreatorGroup,
    expenseA,
    expenseB,
    expenseC,
    legacyCreatorExpense,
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
  const gA = `/api/groups/${ctx.groupA._id}`;
  const gB = `/api/groups/${ctx.groupB._id}`;
  const gC = `/api/groups/${ctx.groupC._id}`;
  const expenseAUrl = `${gA}/expenses/${ctx.expenseA._id}`;
  const protectedRequests = [
    ["GET", "/api/groups"],
    ["POST", "/api/groups", { body: { name: "No Auth", members: [] } }],
    ["GET", gA],
    ["GET", `${gA}/balances`],
    ["GET", `${gA}/settlements`],
    ["GET", `${gA}/expenses`],
    ["GET", expenseAUrl],
    [
      "POST",
      `${gA}/expenses`,
      { body: validExpenseBody(ctx.alice, [ctx.alice]) },
    ],
    ["DELETE", expenseAUrl],
    ["PATCH", expenseAUrl, { body: { description: "No auth edit" } }],
    [
      "PUT",
      expenseAUrl,
      { body: validExpenseBody(ctx.alice, [ctx.alice]) },
    ],
    [
      "PATCH",
      `${gA}/members`,
      { body: { members: [ctx.carol._id.toString()] } },
    ],
    ["GET", "/api/users/search?q=alice"],
  ];

  await run(
    "All protected group, expense, and user-search routes reject unauthenticated requests",
    401,
    async () => {
      for (const [method, urlPath, options = {}] of protectedRequests) {
        const response = await request(method, urlPath, options);
        assert(
          response.status === 401,
          `${method} ${urlPath} returned ${response.status}, expected 401`,
        );
        assert(
          response.body &&
            response.body.message === "Access denied. No token provided",
          `${method} ${urlPath} returned an unexpected 401 body`,
        );
        assert(
          response.headers.get("cache-control") === "no-store",
          `${method} ${urlPath} missing Cache-Control: no-store`,
        );
      }
      return { status: 401, body: { message: "checked all protected routes" } };
    },
  );

  await run(
    "Invalid and malformed tokens are rejected",
    401,
    async () => {
      for (const cookie of ["token=not-a-jwt", "token=", "token=abc.def.ghi"]) {
        const response = await request("GET", "/api/groups", { cookie });
        assert(
          response.status === 401,
          `cookie ${cookie} returned ${response.status}`,
        );
      }
      return { status: 401, body: { message: "invalid tokens rejected" } };
    },
  );

  await run(
    "Deleted account token is rejected even while its group still exists",
    401,
    async () => {
      const response = await request("GET", "/api/groups", {
        user: ctx.deleted,
      });
      assert(
        response.body && response.body.message === "User not found",
        `unexpected deleted-user response: ${JSON.stringify(response.body)}`,
      );
      const groupResponse = await request(
        "GET",
        `/api/groups/${ctx.deletedGroup._id}`,
        { user: ctx.deleted },
      );
      assert(
        groupResponse.status === 401,
        `deleted token accessed group with ${groupResponse.status}`,
      );
      return response;
    },
  );

  await run(
    "Group list only returns groups for the authenticated user",
    200,
    async () => {
      const aliceRes = await request("GET", "/api/groups", {
        user: ctx.alice,
      });
      assert(aliceRes.status === 200 && Array.isArray(aliceRes.body), "bad list");
      assert(
        aliceRes.body.length === 1 &&
          aliceRes.body[0]._id === ctx.groupA._id.toString(),
        `Alice list leaked or missed groups: ${JSON.stringify(
          aliceRes.body.map((group) => group.name),
        )}`,
      );
      assert(
        !JSON.stringify(aliceRes.body).includes("Dave Group") &&
          !JSON.stringify(aliceRes.body).includes("Carol Group"),
        "other users' groups leaked in list",
      );
      assert(
        aliceRes.headers.get("cache-control") === "no-store",
        "groups response missing Cache-Control: no-store",
      );

      const carolRes = await request("GET", "/api/groups", {
        user: ctx.carol,
      });
      assert(
        carolRes.body.length === 1 &&
          carolRes.body[0]._id === ctx.groupC._id.toString(),
        "Carol list should contain only Carol's group",
      );
      return aliceRes;
    },
  );

  await run(
    "Group member can read details, balances, settlements, and expenses",
    200,
    async () => {
      for (const urlPath of [
        gA,
        `${gA}/balances`,
        `${gA}/settlements`,
        `${gA}/expenses`,
        expenseAUrl,
      ]) {
        const response = await request("GET", urlPath, { user: ctx.bob });
        assert(
          response.status === 200,
          `member GET ${urlPath} returned ${response.status}`,
        );
      }
      const details = await request("GET", gA, { user: ctx.bob });
      assert(
        details.body && details.body.name === "Alice Group",
        "member did not receive group details",
      );
      return details;
    },
  );

  await run(
    "Outsider cannot read or mutate another user's group, balances, settlements, or expenses",
    403,
    async () => {
      const attempts = [
        ["GET", gA],
        ["GET", `${gA}/balances`],
        ["GET", `${gA}/settlements`],
        ["GET", `${gA}/expenses`],
        ["GET", expenseAUrl],
        [
          "POST",
          `${gA}/expenses`,
          { body: validExpenseBody(ctx.carol, [ctx.carol]) },
        ],
        ["DELETE", expenseAUrl],
        ["PATCH", expenseAUrl, { body: { description: "Outsider edit" } }],
        [
          "PUT",
          expenseAUrl,
          { body: validExpenseBody(ctx.carol, [ctx.carol]) },
        ],
        [
          "PATCH",
          `${gA}/members`,
          { body: { members: [ctx.carol._id.toString()] } },
        ],
      ];

      for (const [method, urlPath, options = {}] of attempts) {
        const response = await request(method, urlPath, {
          ...options,
          user: ctx.carol,
        });
        assert(
          response.status === 403,
          `${method} ${urlPath} returned ${response.status}, expected 403`,
        );
        assert(
          response.body &&
            response.body.message === "You are not a member of this group",
          `unexpected 403 body for ${method} ${urlPath}`,
        );
        assert(
          !JSON.stringify(response.body).includes("Alice Expense") &&
            !JSON.stringify(response.body).includes("Alice Group"),
          "forbidden response leaked group data",
        );
      }

      const unchanged = await Expense.findById(ctx.expenseA._id).lean();
      const groupUnchanged = await Group.findById(ctx.groupA._id).lean();
      assert(
        unchanged &&
          unchanged.description === "Alice Expense" &&
          unchanged.amount === 100,
        "outsider modified expenseA",
      );
      assert(
        groupUnchanged.members.length === 2 &&
          !groupUnchanged.members.some(
            (member) => member.user.toString() === ctx.carol._id.toString(),
          ),
        "outsider added themselves to group A",
      );
      return { status: 403, body: { message: "all outsider attempts blocked" } };
    },
  );

  await run(
    "Other group resources are forbidden when changing group IDs",
    403,
    async () => {
      for (const [urlPath, user] of [
        [gB, ctx.alice],
        [`${gB}/balances`, ctx.alice],
        [`${gB}/settlements`, ctx.alice],
        [`${gB}/expenses`, ctx.alice],
        [gA, ctx.dave],
        [`${gA}/balances`, ctx.dave],
      ]) {
        const response = await request("GET", urlPath, { user });
        assert(
          response.status === 403,
          `GET ${urlPath} returned ${response.status}, expected 403`,
        );
      }
      return { status: 403, body: { message: "cross-group access blocked" } };
    },
  );

  await run(
    "Changing expense ID across groups cannot bypass membership or group scoping",
    [403, 404],
    async () => {
      const crossedOwnGroup = await request(
        "GET",
        `${gC}/expenses/${ctx.expenseA._id}`,
        { user: ctx.carol },
      );
      assert(
        crossedOwnGroup.status === 404,
        `foreign expense in own group returned ${crossedOwnGroup.status}`,
      );

      const crossedAliceGroup = await request(
        "GET",
        `${gA}/expenses/${ctx.expenseB._id}`,
        { user: ctx.alice },
      );
      assert(
        crossedAliceGroup.status === 404,
        `foreign expense in Alice group returned ${crossedAliceGroup.status}`,
      );

      const carolOnAliceGroup = await request(
        "GET",
        `${gA}/expenses/${ctx.expenseC._id}`,
        { user: ctx.carol },
      );
      assert(
        carolOnAliceGroup.status === 403,
        `Carol using own expense ID on Alice group returned ${carolOnAliceGroup.status}`,
      );

      const deleteCross = await request(
        "DELETE",
        `${gA}/expenses/${ctx.expenseB._id}`,
        { user: ctx.alice },
      );
      assert(
        deleteCross.status === 404,
        `cross-group delete returned ${deleteCross.status}`,
      );
      const expenseBStillExists = await Expense.exists({ _id: ctx.expenseB._id });
      assert(expenseBStillExists, "cross-group delete removed expenseB");

      return {
        status: 404,
        body: { message: "cross-group expense IDs are scoped" },
      };
    },
  );

  await run(
    "Non-admin member cannot manage members or modify another user's expense",
    403,
    async () => {
      const addMember = await request("PATCH", `${gA}/members`, {
        user: ctx.bob,
        body: { members: [ctx.dave._id.toString()] },
      });
      assert(
        addMember.status === 403 &&
          addMember.body.message === "Only admins can perform this action",
        `non-admin add member returned ${addMember.status}`,
      );

      for (const [method, options] of [
        ["PATCH", { body: { description: "Bob hack" } }],
        ["PUT", { body: validExpenseBody(ctx.bob, [ctx.alice, ctx.bob]) }],
        ["DELETE", {}],
      ]) {
        const response = await request(method, expenseAUrl, {
          user: ctx.bob,
          ...options,
        });
        assert(
          response.status === 403,
          `non-admin ${method} returned ${response.status}`,
        );
      }

      const unchanged = await Expense.findById(ctx.expenseA._id).lean();
      assert(
        unchanged &&
          unchanged.description === "Alice Expense" &&
          unchanged.amount === 100 &&
          unchanged.createdBy.toString() === ctx.alice._id.toString(),
        "non-admin modified another user's expense",
      );
      return { status: 403, body: { message: "member restrictions enforced" } };
    },
  );

  await run(
    "Group creator retains admin expense permissions even with a stored member role",
    200,
    async () => {
      const res = await request(
        "PATCH",
        `/api/groups/${ctx.legacyCreatorGroup._id}/expenses/${ctx.legacyCreatorExpense._id}`,
        {
          user: ctx.legacyCreator,
          body: { description: "Creator updated expense" },
        },
      );
      assert(
        res.status === 200,
        `creator expense edit returned ${res.status}: ${JSON.stringify(res.body)}`,
      );
      const updated = await Expense.findById(ctx.legacyCreatorExpense._id).lean();
      assert(
        updated && updated.description === "Creator updated expense",
        "group creator did not update the expense",
      );
      return res;
    },
  );

  await run("Invalid and missing group IDs are rejected safely", [400, 404], async () => {
    const invalid = await request("GET", "/api/groups/not-a-valid-id", {
      user: ctx.alice,
    });
    assert(invalid.status === 400, `invalid group id returned ${invalid.status}`);
    const missingId = new mongoose.Types.ObjectId().toString();
    const missing = await request("GET", `/api/groups/${missingId}`, {
      user: ctx.alice,
    });
    assert(missing.status === 404, `missing group returned ${missing.status}`);
    return { status: 404, body: missing.body };
  });
}

function printResults() {
  console.log("\nAuthorization and cross-user access regression tests");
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
