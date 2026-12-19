"use strict";

const path = require("node:path");
const { once } = require("node:events");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const express = require("express");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/user.model");
const Group = require("../models/group.model");
const Expense = require("../models/expense.model");
const groupRoutes = require("../routes/group.routes");
const { verifyToken } = require("../middlewares/auth.middleware");

const DB_NAME = `splitstack_group_balances_test_${Date.now()}`;
const results = [];
let server, baseUrl, ctx;

function tokenFor(user) {
  return jwt.sign(
    { id: user._id.toString(), email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
}

async function req(method, urlPath, { body, user = ctx.alice } = {}) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Cookie: `token=${tokenFor(user)}`,
    },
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
    results.push({
      name,
      expected: Array.isArray(expected) ? expected.join("|") : expected,
      actual,
      passed: ok,
      detail,
      body: r.body,
    });
    return r;
  } catch (e) {
    results.push({ name, expected, actual, passed: false, detail: e.message });
    return null;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function findBalance(body, userId) {
  return body.balances.find((b) => (b.user._id || b.user).toString() === userId.toString());
}

async function setup() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: DB_NAME });

  const alice = await User.create({ name: "Alice", email: "alice.bal@test.com", password: "temporary-password" });
  const bob = await User.create({ name: "Bob", email: "bob.bal@test.com", password: "temporary-password" });
  const charlie = await User.create({ name: "Charlie", email: "charlie.bal@test.com", password: "temporary-password" });
  const outsider = await User.create({ name: "Outsider", email: "outsider.bal@test.com", password: "temporary-password" });
  const deletedUser = await User.create({ name: "Temp", email: "temp.bal@test.com", password: "temporary-password" });

  const group = await Group.create({
    name: "Trip",
    createdBy: alice._id,
    members: [
      { user: alice._id, role: "admin" },
      { user: bob._id, role: "member" },
      { user: charlie._id, role: "member" },
    ],
  });

  const zeroGroup = await Group.create({
    name: "Empty",
    createdBy: alice._id,
    members: [
      { user: alice._id, role: "admin" },
      { user: bob._id, role: "member" },
    ],
  });

  const roundingGroup = await Group.create({
    name: "Rounding",
    createdBy: alice._id,
    members: [
      { user: alice._id, role: "admin" },
      { user: bob._id, role: "member" },
      { user: charlie._id, role: "member" },
    ],
  });

  const missingUserGroup = await Group.create({
    name: "MissingUser",
    createdBy: alice._id,
    members: [
      { user: alice._id, role: "admin" },
      { user: deletedUser._id, role: "member" },
    ],
  });

  ctx = { alice, bob, charlie, outsider, deletedUser, group, zeroGroup, roundingGroup, missingUserGroup };

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/api/groups", verifyToken, groupRoutes);

  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}

async function teardown() {
  if (server) {
    server.closeAllConnections?.();
    await new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}

async function main() {
  await setup();
  const gid = ctx.group._id.toString();
  const balancesUrl = `/api/groups/${gid}/balances`;

  // Seed expenses for aggregation / split scenarios
  // E1: equal split 90 among A,B,C (A paid) => each owes 30
  await Expense.create({
    description: "Dinner",
    amount: 90,
    group: ctx.group._id,
    paidBy: ctx.alice._id,
    splitAmong: [
      { user: ctx.alice._id, share: 30 },
      { user: ctx.bob._id, share: 30 },
      { user: ctx.charlie._id, share: 30 },
    ],
    splitType: "equal",
    createdBy: ctx.alice._id,
  });

  // E2: unequal split 100 paid by Bob, only B and C owe (subset split, payer included? Bob included) 
  await Expense.create({
    description: "Taxi",
    amount: 100,
    group: ctx.group._id,
    paidBy: ctx.bob._id,
    splitAmong: [
      { user: ctx.bob._id, share: 40 },
      { user: ctx.charlie._id, share: 60 },
    ],
    splitType: "unequal",
    createdBy: ctx.bob._id,
  });

  // E3: payer not included in splitAmong. Charlie paid 50, split between Alice and Bob only.
  await Expense.create({
    description: "Tickets",
    amount: 50,
    group: ctx.group._id,
    paidBy: ctx.charlie._id,
    splitAmong: [
      { user: ctx.alice._id, share: 25 },
      { user: ctx.bob._id, share: 25 },
    ],
    splitType: "unequal",
    createdBy: ctx.charlie._id,
  });

  // Rounding group: 100 split equally among 3 (33.34,33.33,33.33)
  await Expense.create({
    description: "Snacks",
    amount: 100,
    group: ctx.roundingGroup._id,
    paidBy: ctx.alice._id,
    splitAmong: [
      { user: ctx.alice._id, share: 33.34 },
      { user: ctx.bob._id, share: 33.33 },
      { user: ctx.charlie._id, share: 33.33 },
    ],
    splitType: "equal",
    createdBy: ctx.alice._id,
  });

  // Missing/deleted user group: create expense then delete user
  await Expense.create({
    description: "Temp expense",
    amount: 20,
    group: ctx.missingUserGroup._id,
    paidBy: ctx.alice._id,
    splitAmong: [
      { user: ctx.alice._id, share: 10 },
      { user: ctx.deletedUser._id, share: 10 },
    ],
    splitType: "equal",
    createdBy: ctx.alice._id,
  });
  await User.deleteOne({ _id: ctx.deletedUser._id });

  await run("GET balances - valid aggregation", 200, async () => {
    const r = await req("GET", balancesUrl, { user: ctx.alice });
    if (r.status !== 200) return r;
    const b = r.body;
    assert(Array.isArray(b.balances), "balances array missing");
    assert(b.balances.length === 3, "should include all 3 current members");
    assert(b.expenseCount === 3, "expenseCount mismatch");
    assert(b.currency === "INR", "currency should be INR");

    const alice = findBalance(b, ctx.alice._id);
    const bob = findBalance(b, ctx.bob._id);
    const charlie = findBalance(b, ctx.charlie._id);
    assert(alice && bob && charlie, "missing member balances");

    // Alice: paid 90, owed 30 (E1) + 25 (E3) = 55, net = +35
    assert(alice.totalPaid === 90, `alice paid ${alice.totalPaid}`);
    assert(alice.totalOwed === 55, `alice owed ${alice.totalOwed}`);
    assert(alice.netBalance === 35, `alice net ${alice.netBalance}`);

    // Bob: paid 100, owed 30 (E1) + 40 (E2) + 25 (E3) = 95, net = +5
    assert(bob.totalPaid === 100, `bob paid ${bob.totalPaid}`);
    assert(bob.totalOwed === 95, `bob owed ${bob.totalOwed}`);
    assert(bob.netBalance === 5, `bob net ${bob.netBalance}`);

    // Charlie: paid 50, owed 30 (E1) + 60 (E2) = 90, net = -40
    assert(charlie.totalPaid === 50, `charlie paid ${charlie.totalPaid}`);
    assert(charlie.totalOwed === 90, `charlie owed ${charlie.totalOwed}`);
    assert(charlie.netBalance === -40, `charlie net ${charlie.netBalance}`);

    const sum = b.balances.reduce((s, x) => s + Math.round(x.netBalance * 100), 0);
    assert(sum === 0, `net sum not zero: ${sum}`);
    assert(b.totals.netBalanceSum === 0, `totals.netBalanceSum ${b.totals.netBalanceSum}`);
    return r;
  });

  await run("GET balances - includes zero-balance/no-expense members (group with no expenses)", 200, async () => {
    const r = await req("GET", `/api/groups/${ctx.zeroGroup._id}/balances`, { user: ctx.alice });
    if (r.status !== 200) return r;
    assert(r.body.balances.length === 2, "should include both members");
    for (const b of r.body.balances) {
      assert(b.totalPaid === 0 && b.totalOwed === 0 && b.netBalance === 0, "expected zero balances");
    }
    const sum = r.body.balances.reduce((s, x) => s + Math.round(x.netBalance * 100), 0);
    assert(sum === 0, "net sum not zero");
    return r;
  });

  await run("GET balances - rounding case (100/3) and net sum zero", 200, async () => {
    const r = await req("GET", `/api/groups/${ctx.roundingGroup._id}/balances`, { user: ctx.alice });
    if (r.status !== 200) return r;
    const alice = findBalance(r.body, ctx.alice._id);
    const bob = findBalance(r.body, ctx.bob._id);
    const charlie = findBalance(r.body, ctx.charlie._id);
    // Alice paid 100, owed 33.34 => +66.66
    assert(alice.totalPaid === 100, `alice paid ${alice.totalPaid}`);
    assert(alice.totalOwed === 33.34, `alice owed ${alice.totalOwed}`);
    assert(alice.netBalance === 66.66, `alice net ${alice.netBalance}`);
    // Bob owed 33.33, paid 0 => -33.33
    assert(bob.totalPaid === 0, `bob paid ${bob.totalPaid}`);
    assert(bob.totalOwed === 33.33, `bob owed ${bob.totalOwed}`);
    assert(bob.netBalance === -33.33, `bob net ${bob.netBalance}`);
    // Charlie owed 33.33, paid 0 => -33.33
    assert(charlie.netBalance === -33.33, `charlie net ${charlie.netBalance}`);
    const sum = r.body.balances.reduce((s, x) => s + Math.round(x.netBalance * 100), 0);
    assert(sum === 0, `net sum not zero: ${sum}`);
    return r;
  });

  await run("GET balances - payer not in splitAmong handled", 200, async () => {
    // E3 in main group: charlie paid 50, split only alice/bob. Verify reflected in aggregation (already checked above)
    // Add a dedicated explicit check via a fresh group
    const g = await Group.create({
      name: "PayerNotSplit",
      createdBy: ctx.alice._id,
      members: [
        { user: ctx.alice._id, role: "admin" },
        { user: ctx.bob._id, role: "member" },
        { user: ctx.charlie._id, role: "member" },
      ],
    });
    await Expense.create({
      description: "Gift",
      amount: 50,
      group: g._id,
      paidBy: ctx.charlie._id,
      splitAmong: [
        { user: ctx.alice._id, share: 25 },
        { user: ctx.bob._id, share: 25 },
      ],
      splitType: "unequal",
      createdBy: ctx.charlie._id,
    });
    const r = await req("GET", `/api/groups/${g._id}/balances`, { user: ctx.alice });
    if (r.status !== 200) return r;
    const alice = findBalance(r.body, ctx.alice._id);
    const bob = findBalance(r.body, ctx.bob._id);
    const charlie = findBalance(r.body, ctx.charlie._id);
    assert(alice.netBalance === -25, `alice ${alice.netBalance}`);
    assert(bob.netBalance === -25, `bob ${bob.netBalance}`);
    assert(charlie.netBalance === 50, `charlie ${charlie.netBalance}`);
    const sum = r.body.balances.reduce((s, x) => s + Math.round(x.netBalance * 100), 0);
    assert(sum === 0, "net sum not zero");
    return r;
  });

  await run("GET balances - subset split handled (member not involved has zero)", 200, async () => {
    const g = await Group.create({
      name: "Subset",
      createdBy: ctx.alice._id,
      members: [
        { user: ctx.alice._id, role: "admin" },
        { user: ctx.bob._id, role: "member" },
        { user: ctx.charlie._id, role: "member" },
      ],
    });
    await Expense.create({
      description: "Taxi subset",
      amount: 100,
      group: g._id,
      paidBy: ctx.bob._id,
      splitAmong: [
        { user: ctx.bob._id, share: 40 },
        { user: ctx.charlie._id, share: 60 },
      ],
      splitType: "unequal",
      createdBy: ctx.bob._id,
    });
    const r = await req("GET", `/api/groups/${g._id}/balances`, { user: ctx.alice });
    if (r.status !== 200) return r;
    const alice = findBalance(r.body, ctx.alice._id);
    const bob = findBalance(r.body, ctx.bob._id);
    const charlie = findBalance(r.body, ctx.charlie._id);
    assert(alice.totalPaid === 0 && alice.totalOwed === 0 && alice.netBalance === 0, "alice should be zero");
    assert(bob.netBalance === 60, `bob ${bob.netBalance}`);
    assert(charlie.netBalance === -60, `charlie ${charlie.netBalance}`);
    const sum = r.body.balances.reduce((s, x) => s + Math.round(x.netBalance * 100), 0);
    assert(sum === 0, "net sum not zero");
    return r;
  });

  await run("GET balances - unequal split aggregation", 200, async () => {
    const g = await Group.create({
      name: "Unequal",
      createdBy: ctx.alice._id,
      members: [
        { user: ctx.alice._id, role: "admin" },
        { user: ctx.bob._id, role: "member" },
        { user: ctx.charlie._id, role: "member" },
      ],
    });
    await Expense.create({
      description: "U1",
      amount: 100,
      group: g._id,
      paidBy: ctx.alice._id,
      splitAmong: [
        { user: ctx.alice._id, share: 10 },
        { user: ctx.bob._id, share: 30 },
        { user: ctx.charlie._id, share: 60 },
      ],
      splitType: "unequal",
      createdBy: ctx.alice._id,
    });
    await Expense.create({
      description: "U2",
      amount: 50,
      group: g._id,
      paidBy: ctx.bob._id,
      splitAmong: [
        { user: ctx.alice._id, share: 20 },
        { user: ctx.bob._id, share: 20 },
        { user: ctx.charlie._id, share: 10 },
      ],
      splitType: "unequal",
      createdBy: ctx.bob._id,
    });
    const r = await req("GET", `/api/groups/${g._id}/balances`, { user: ctx.alice });
    if (r.status !== 200) return r;
    const alice = findBalance(r.body, ctx.alice._id);
    const bob = findBalance(r.body, ctx.bob._id);
    const charlie = findBalance(r.body, ctx.charlie._id);
    // Alice paid 100 owed 30 => +70
    assert(alice.totalPaid === 100 && alice.totalOwed === 30 && alice.netBalance === 70, `alice wrong ${JSON.stringify(alice)}`);
    // Bob paid 50 owed 50 => 0
    assert(bob.totalPaid === 50 && bob.totalOwed === 50 && bob.netBalance === 0, `bob wrong ${JSON.stringify(bob)}`);
    // Charlie paid 0 owed 70 => -70
    assert(charlie.totalPaid === 0 && charlie.totalOwed === 70 && charlie.netBalance === -70, `charlie wrong ${JSON.stringify(charlie)}`);
    const sum = r.body.balances.reduce((s, x) => s + Math.round(x.netBalance * 100), 0);
    assert(sum === 0, "net sum not zero");
    return r;
  });

  await run("GET balances - readable user info present", 200, async () => {
    const r = await req("GET", balancesUrl, { user: ctx.alice });
    if (r.status !== 200) return r;
    const alice = findBalance(r.body, ctx.alice._id);
    assert(alice.user.name === "Alice", "missing name");
    assert(alice.user.email === "alice.bal@test.com", "missing email");
    return r;
  });

  await run("GET balances - missing/deleted user record does not fail", 200, async () => {
    const r = await req("GET", `/api/groups/${ctx.missingUserGroup._id}/balances`, { user: ctx.alice });
    if (r.status !== 200) return r;
    assert(r.body.balances.length >= 2, "should include group members");
    const deleted = findBalance(r.body, ctx.deletedUser._id);
    assert(deleted, "deleted user balance entry missing");
    assert(deleted.totalOwed === 10, `deleted user owed ${deleted.totalOwed}`);
    assert(deleted.netBalance === -10, `deleted user net ${deleted.netBalance}`);
    // readable info may be missing; should not crash and should still have id
    assert((deleted.user._id || deleted.user).toString() === ctx.deletedUser._id.toString(), "missing user id");
    const sum = r.body.balances.reduce((s, x) => s + Math.round(x.netBalance * 100), 0);
    assert(sum === 0, "net sum not zero");
    return r;
  });

  await run("GET balances - access control (non-member) forbidden", 403, async () => {
    return req("GET", balancesUrl, { user: ctx.outsider });
  });

  await run("GET balances - invalid group ID", 400, async () => {
    return req("GET", `/api/groups/not-a-valid-id/balances`, { user: ctx.alice });
  });

  await run("GET balances - nonexistent group ID", 404, async () => {
    return req("GET", `/api/groups/${new mongoose.Types.ObjectId().toString()}/balances`, { user: ctx.alice });
  });
}

function print() {
  console.log("\nGROUP BALANCES API TESTS");
  console.log("| Test | Expected | Actual | Result | Detail |");
  console.log("|---|---:|---:|---|---|");
  for (const r of results) {
    console.log(`| ${r.name} | ${r.expected} | ${r.actual} | ${r.passed ? "PASS" : "FAIL"} | ${String(r.detail).replace(/\|/g, "/").slice(0, 100)} |`);
  }
  const passed = results.filter(r => r.passed).length;
  console.log(`\n${passed}/${results.length} passed`);
  const fails = results.filter(r => !r.passed);
  if (fails.length) {
    console.log("\nFailures:");
    for (const f of fails) console.log(`- ${f.name}: expected ${f.expected} got ${f.actual} (${f.detail})`);
    process.exitCode = 1;
  }
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(async () => { try { await teardown(); } catch (e) { console.error(e); process.exitCode = 1; } print(); });
