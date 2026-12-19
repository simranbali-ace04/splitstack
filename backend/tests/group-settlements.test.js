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

const DB_NAME = `splitstack_group_settlements_test_${Date.now()}`;
const results = [];
let server, baseUrl, ctx;

function tokenFor(user) {
  return jwt.sign({ id: user._id.toString(), email: user.email }, process.env.JWT_SECRET, { expiresIn: "1h" });
}

async function req(method, urlPath, { body, user = ctx.alice } = {}) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: { "Content-Type": "application/json", Cookie: `token=${tokenFor(user)}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed;
  try { parsed = JSON.parse(text); } catch { parsed = text; }
  return { status: res.status, body: parsed };
}

async function run(name, expected, fn) {
  let actual = "ERR";
  let detail = "";
  try {
    const r = await fn();
    actual = r.status;
    detail = (r.body && (r.body.message || r.body.error)) || "";
    const ok = Array.isArray(expected) ? expected.includes(actual) : actual === expected;
    results.push({ name, expected: Array.isArray(expected) ? expected.join("|") : expected, actual, passed: ok, detail, body: r.body });
    return r;
  } catch (e) {
    results.push({ name, expected, actual, passed: false, detail: e.message });
    return null;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function idOf(v) {
  return (v && (v._id || v.id || v)).toString();
}

async function setup() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: DB_NAME });

  const alice = await User.create({ name: "Alice", email: "alice.set@test.com", password: "temporary-password" });
  const bob = await User.create({ name: "Bob", email: "bob.set@test.com", password: "temporary-password" });
  const charlie = await User.create({ name: "Charlie", email: "charlie.set@test.com", password: "temporary-password" });
  const dave = await User.create({ name: "Dave", email: "dave.set@test.com", password: "temporary-password" });
  const outsider = await User.create({ name: "Outsider", email: "outsider.set@test.com", password: "temporary-password" });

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
  const multiGroup = await Group.create({
    name: "Multi",
    createdBy: alice._id,
    members: [
      { user: alice._id, role: "admin" },
      { user: bob._id, role: "member" },
      { user: charlie._id, role: "member" },
      { user: dave._id, role: "member" },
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

  ctx = { alice, bob, charlie, dave, outsider, group, zeroGroup, multiGroup, roundingGroup };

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

function sumPaise(amounts) {
  return amounts.reduce((s, a) => s + Math.round(Number(a) * 100), 0);
}

async function main() {
  await setup();

  // Main group: creates multiple debtors/creditors scenario
  // E1: Alice paid 120, equal among A,B,C => each owes 40. Alice +80, Bob -40, Charlie -40
  await Expense.create({
    description: "Hotel",
    amount: 120,
    group: ctx.group._id,
    paidBy: ctx.alice._id,
    splitAmong: [
      { user: ctx.alice._id, share: 40 },
      { user: ctx.bob._id, share: 40 },
      { user: ctx.charlie._id, share: 40 },
    ],
    splitType: "equal",
    createdBy: ctx.alice._id,
  });
  // E2: Bob paid 30, only Bob and Charlie split (subset) => Bob +15, Charlie -15
  await Expense.create({
    description: "Coffee",
    amount: 30,
    group: ctx.group._id,
    paidBy: ctx.bob._id,
    splitAmong: [
      { user: ctx.bob._id, share: 15 },
      { user: ctx.charlie._id, share: 15 },
    ],
    splitType: "unequal",
    createdBy: ctx.bob._id,
  });
  // Net: Alice +80, Bob -25, Charlie -55 => settlements should be Bob->Alice 25, Charlie->Alice 55

  // Multi group: multiple creditors and debtors
  // A pays 100 for all 4 equal (25 each): A +75, B -25, C -25, D -25
  await Expense.create({
    description: "Dinner",
    amount: 100,
    group: ctx.multiGroup._id,
    paidBy: ctx.alice._id,
    splitAmong: [
      { user: ctx.alice._id, share: 25 },
      { user: ctx.bob._id, share: 25 },
      { user: ctx.charlie._id, share: 25 },
      { user: ctx.dave._id, share: 25 },
    ],
    splitType: "equal",
    createdBy: ctx.alice._id,
  });
  // D pays 60 for B,C,D only (20 each): D +40, B -20, C -20
  await Expense.create({
    description: "Taxi",
    amount: 60,
    group: ctx.multiGroup._id,
    paidBy: ctx.dave._id,
    splitAmong: [
      { user: ctx.bob._id, share: 20 },
      { user: ctx.charlie._id, share: 20 },
      { user: ctx.dave._id, share: 20 },
    ],
    splitType: "unequal",
    createdBy: ctx.dave._id,
  });
  // Nets: A +75, B -45, C -45, D +15 (total +90/-90)

  // Rounding group: 100 split 3 ways => 33.34,33.33,33.33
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

  await run("GET settlements - no expenses/zero balances returns empty settlements", 200, async () => {
    const r = await req("GET", `/api/groups/${ctx.zeroGroup._id}/settlements`, { user: ctx.alice });
    if (r.status !== 200) return r;
    assert(Array.isArray(r.body.settlements), "settlements missing");
    assert(r.body.settlements.length === 0, `expected empty, got ${r.body.settlements.length}`);
    assert(r.body.totals.totalToPay === 0, "totalToPay should be 0");
    assert(r.body.totals.totalToReceive === 0, "totalToReceive should be 0");
    return r;
  });

  await run("GET settlements - simple/multi debtor to single creditor correctness", 200, async () => {
    const r = await req("GET", `/api/groups/${ctx.group._id}/settlements`, { user: ctx.alice });
    if (r.status !== 200) return r;
    const s = r.body.settlements;
    assert(s.length === 2, `expected 2 settlements, got ${s.length}`);
    // Both should pay Alice
    for (const t of s) {
      assert(idOf(t.to) === ctx.alice._id.toString(), "receiver should be Alice");
      assert([ctx.bob._id.toString(), ctx.charlie._id.toString()].includes(idOf(t.from)), "payer should be Bob or Charlie");
      assert(typeof t.amount === "number", "amount should be number");
    }
    const bobPay = s.find(t => idOf(t.from) === ctx.bob._id.toString());
    const charliePay = s.find(t => idOf(t.from) === ctx.charlie._id.toString());
    assert(bobPay && bobPay.amount === 25, `bob pay ${bobPay && bobPay.amount}`);
    assert(charliePay && charliePay.amount === 55, `charlie pay ${charliePay && charliePay.amount}`);
    assert(r.body.totals.totalToPay === 80, `totalToPay ${r.body.totals.totalToPay}`);
    assert(r.body.totals.totalToReceive === 80, `totalToReceive ${r.body.totals.totalToReceive}`);
    return r;
  });

  await run("GET settlements - multiple creditors and multiple debtors", 200, async () => {
    const r = await req("GET", `/api/groups/${ctx.multiGroup._id}/settlements`, { user: ctx.alice });
    if (r.status !== 200) return r;
    const s = r.body.settlements;
    assert(s.length >= 2, `expected >=2 settlements, got ${s.length}`);
    // totals must match
    assert(r.body.totals.totalToPay === 90, `totalToPay ${r.body.totals.totalToPay}`);
    assert(r.body.totals.totalToReceive === 90, `totalToReceive ${r.body.totals.totalToReceive}`);
    // net effect per user should settle balances
    const net = new Map();
    for (const m of [ctx.alice, ctx.bob, ctx.charlie, ctx.dave]) net.set(m._id.toString(), 0);
    for (const t of s) {
      net.set(idOf(t.from), net.get(idOf(t.from)) - Math.round(t.amount * 100));
      net.set(idOf(t.to), net.get(idOf(t.to)) + Math.round(t.amount * 100));
    }
    assert(net.get(ctx.alice._id.toString()) === 7500, `alice net ${net.get(ctx.alice._id.toString())}`);
    assert(net.get(ctx.bob._id.toString()) === -4500, `bob net ${net.get(ctx.bob._id.toString())}`);
    assert(net.get(ctx.charlie._id.toString()) === -4500, `charlie net ${net.get(ctx.charlie._id.toString())}`);
    assert(net.get(ctx.dave._id.toString()) === 1500, `dave net ${net.get(ctx.dave._id.toString())}`);
    // no self transfers and positive amounts
    for (const t of s) {
      assert(idOf(t.from) !== idOf(t.to), "self transfer");
      assert(t.amount > 0, "amount must be positive");
    }
    return r;
  });

  await run("GET settlements - rounding case settles exact paise amounts", 200, async () => {
    const r = await req("GET", `/api/groups/${ctx.roundingGroup._id}/settlements`, { user: ctx.alice });
    if (r.status !== 200) return r;
    const s = r.body.settlements;
    assert(s.length === 2, `expected 2 settlements, got ${s.length}`);
    const bobPay = s.find(t => idOf(t.from) === ctx.bob._id.toString());
    const charliePay = s.find(t => idOf(t.from) === ctx.charlie._id.toString());
    assert(bobPay && bobPay.amount === 33.33, `bob ${bobPay && bobPay.amount}`);
    assert(charliePay && charliePay.amount === 33.33, `charlie ${charliePay && charliePay.amount}`);
    assert(r.body.totals.totalToPay === 66.66, `totalToPay ${r.body.totals.totalToPay}`);
    assert(r.body.totals.totalToReceive === 66.66, `totalToReceive ${r.body.totals.totalToReceive}`);
    // ensure sum of settlement amounts equals totalToReceive exactly in paise
    assert(sumPaise(s.map(t => t.amount)) === 6666, "paise sum mismatch");
    return r;
  });

  await run("GET settlements - access control (non-member) forbidden", 403, async () => {
    return req("GET", `/api/groups/${ctx.group._id}/settlements`, { user: ctx.outsider });
  });

  await run("GET settlements - invalid group ID", 400, async () => {
    return req("GET", `/api/groups/not-a-valid-id/settlements`, { user: ctx.alice });
  });

  await run("GET settlements - nonexistent group ID", 404, async () => {
    return req("GET", `/api/groups/${new mongoose.Types.ObjectId().toString()}/settlements`, { user: ctx.alice });
  });

  await run("GET settlements - read-only (no expenses/balances modified)", 200, async () => {
    const beforeExpenses = await Expense.find({ group: ctx.group._id }).lean();
    const r = await req("GET", `/api/groups/${ctx.group._id}/settlements`, { user: ctx.alice });
    const afterExpenses = await Expense.find({ group: ctx.group._id }).lean();
    if (r.status !== 200) return r;
    assert(beforeExpenses.length === afterExpenses.length, "expense count changed");
    assert(JSON.stringify(beforeExpenses) === JSON.stringify(afterExpenses), "expenses modified");
    return r;
  });
}

function print() {
  console.log("\nGROUP SETTLEMENTS API TESTS");
  console.log("| Test | Expected | Actual | Result | Detail |");
  console.log("|---|---:|---:|---|---|");
  for (const r of results) {
    console.log(`| ${r.name} | ${r.expected} | ${r.actual} | ${r.passed ? "PASS" : "FAIL"} | ${String(r.detail).replace(/\|/g, "/").slice(0, 120)} |`);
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
