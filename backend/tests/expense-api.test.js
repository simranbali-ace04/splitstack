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

const DB_NAME = `splitstack_expense_api_test_${Date.now()}`;
const results = [];
let server, baseUrl, ctx;

function tokenFor(user) {
  return jwt.sign({ id: user._id.toString(), email: user.email }, process.env.JWT_SECRET, { expiresIn: "1h" });
}

function validCreate(overrides = {}) {
  return {
    description: "Lunch",
    amount: 90,
    paidBy: ctx.admin._id.toString(),
    splitAmong: [
      { user: ctx.admin._id.toString(), share: 30 },
      { user: ctx.member._id.toString(), share: 30 },
      { user: ctx.member2._id.toString(), share: 30 },
    ],
    splitType: "equal",
    ...overrides,
  };
}

async function resetBaseExpense() {
  await Expense.updateOne({ _id: ctx.baseExpense._id }, {
    $set: {
      description: "Base",
      amount: 90,
      group: ctx.group._id,
      paidBy: ctx.admin._id,
      splitAmong: [
        { user: ctx.admin._id, share: 30 },
        { user: ctx.member._id, share: 30 },
        { user: ctx.member2._id, share: 30 },
      ],
      splitType: "equal",
      createdBy: ctx.member._id,
    }
  });
}

async function req(method, urlPath, { body, user = ctx.admin } = {}) {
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
  try { parsed = JSON.parse(text); } catch { parsed = text; }
  return { status: res.status, body: parsed, headers: res.headers };
}

async function run(name, expected, fn, { reset = false } = {}) {
  if (reset) await resetBaseExpense();
  let actual = "ERR";
  let detail = "";
  try {
    const r = await fn();
    actual = r.status;
    detail = (r.body && (r.body.message || r.body.error)) || "";
    const ok = Array.isArray(expected) ? expected.includes(actual) : actual === expected;
    results.push({ name, expected: Array.isArray(expected) ? expected.join("|") : expected, actual, passed: ok, detail });
  } catch (e) {
    results.push({ name, expected, actual, passed: false, detail: e.message });
  }
}

async function setup() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: DB_NAME });
  const admin = await User.create({ name: "Admin", email: "admin@test.com", password: "temporary-password" });
  const member = await User.create({ name: "Member", email: "member@test.com", password: "temporary-password" });
  const member2 = await User.create({ name: "Member2", email: "member2@test.com", password: "temporary-password" });
  const outsider = await User.create({ name: "Out", email: "out@test.com", password: "temporary-password" });

  const group = await Group.create({
    name: "G1",
    createdBy: admin._id,
    members: [
      { user: admin._id, role: "admin" },
      { user: member._id, role: "member" },
      { user: member2._id, role: "member" },
    ],
  });
  const otherGroup = await Group.create({
    name: "G2",
    createdBy: admin._id,
    members: [{ user: admin._id, role: "admin" }],
  });

  const baseExpense = await Expense.create({
    description: "Base",
    amount: 90,
    group: group._id,
    paidBy: admin._id,
    splitAmong: [
      { user: admin._id, share: 30 },
      { user: member._id, share: 30 },
      { user: member2._id, share: 30 },
    ],
    splitType: "equal",
    createdBy: member._id, // created by member (not admin)
  });

  ctx = { admin, member, member2, outsider, group, otherGroup, baseExpense };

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
  const g = () => `/api/groups/${ctx.group._id}/expenses`;
  const ge = (id) => `${g()}/${id}`;

  // CREATE
  await run("POST create valid equal", 201, () => req("POST", g(), { body: validCreate() }));
  await run("POST create valid unequal", 201, () => req("POST", g(), { body: validCreate({ splitType: "unequal", splitAmong: [
    { user: ctx.admin._id.toString(), share: 50 },
    { user: ctx.member._id.toString(), share: 25 },
    { user: ctx.member2._id.toString(), share: 15 },
  ] }) }));
  await run("POST missing description", 400, () => req("POST", g(), { body: validCreate({ description: undefined }) }));
  await run("POST empty description spaces", 400, () => req("POST", g(), { body: validCreate({ description: "   " }) }));
  await run("POST missing amount", 400, () => req("POST", g(), { body: { ...validCreate(), amount: undefined } }));
  await run("POST negative amount", 400, () => req("POST", g(), { body: validCreate({ amount: -5 }) }));
  await run("POST zero amount", 400, () => req("POST", g(), { body: validCreate({ amount: 0 }) }));
  await run("POST NaN amount", 400, () => req("POST", g(), { body: validCreate({ amount: "abc" }) }));
  await run("POST invalid splitType", 400, () => req("POST", g(), { body: validCreate({ splitType: "random" }) }));
  await run("POST invalid paidBy id", 400, () => req("POST", g(), { body: validCreate({ paidBy: "bad" }) }));
  await run("POST payer not member", 400, () => req("POST", g(), { body: validCreate({ paidBy: ctx.outsider._id.toString() }) }));
  await run("POST empty splitAmong", 400, () => req("POST", g(), { body: validCreate({ splitAmong: [] }) }));
  await run("POST invalid split participant id", 400, () => req("POST", g(), { body: validCreate({ splitAmong: [{ user: "x", share: 90 }] }) }));
  await run("POST negative share", 400, () => req("POST", g(), { body: validCreate({ splitType:"unequal", splitAmong: [
    { user: ctx.admin._id.toString(), share: -10 },
    { user: ctx.member._id.toString(), share: 50 },
    { user: ctx.member2._id.toString(), share: 50 },
  ] }) }));
  await run("POST duplicate participants", 400, () => req("POST", g(), { body: validCreate({ splitAmong: [
    { user: ctx.admin._id.toString(), share: 45 },
    { user: ctx.admin._id.toString(), share: 45 },
  ], amount: 90 }) }));
  await run("POST participant not in group", 400, () => req("POST", g(), { body: validCreate({ splitAmong: [
    { user: ctx.admin._id.toString(), share: 45 },
    { user: ctx.outsider._id.toString(), share: 45 },
  ] }) }));
  await run("POST equal shares wrong values (sum ok but not equal)", 400, () => req("POST", g(), { body: validCreate({ amount: 90, splitAmong: [
    { user: ctx.admin._id.toString(), share: 10 },
    { user: ctx.member._id.toString(), share: 30 },
    { user: ctx.member2._id.toString(), share: 50 },
  ], splitType: "equal" }) }));
  await run("POST unequal shares sum mismatch", 400, () => req("POST", g(), { body: validCreate({ splitType:"unequal", splitAmong: [
    { user: ctx.admin._id.toString(), share: 10 },
    { user: ctx.member._id.toString(), share: 10 },
    { user: ctx.member2._id.toString(), share: 10 },
  ] }) }));
  await run("POST share not finite", 400, () => req("POST", g(), { body: validCreate({ splitType:"unequal", splitAmong: [
    { user: ctx.admin._id.toString(), share: Infinity },
    { user: ctx.member._id.toString(), share: 0 },
    { user: ctx.member2._id.toString(), share: 0 },
  ] }) }));

  // GET ALL
  await run("GET all expenses", 200, async () => {
    const r = await req("GET", g());
    if (r.status === 200 && Array.isArray(r.body) && r.headers.get("x-total-expenses")) return r;
    return { ...r, status: 500, body: { message: "missing array or header" } };
  });

  // GET BY ID
  await run("GET by id valid", 200, () => req("GET", ge(ctx.baseExpense._id.toString())));
  await run("GET by id invalid", 400, () => req("GET", ge("bad-id")));
  await run("GET by id not found", 404, () => req("GET", ge(new mongoose.Types.ObjectId().toString())));
  await run("GET by id other group", 404, () => req("GET", `/api/groups/${ctx.otherGroup._id}/expenses/${ctx.baseExpense._id}` , { user: ctx.admin }));

  // DELETE auth
  await run("DELETE by non-creator non-admin member forbidden", 403, () => req("DELETE", ge(ctx.baseExpense._id.toString()), { user: ctx.member2 }), { reset: true });
  await run("DELETE by creator member allowed", 200, async () => {
    const created = await req("POST", g(), { user: ctx.member, body: validCreate({ paidBy: ctx.member._id.toString() }) });
    return req("DELETE", ge(created.body.expense._id), { user: ctx.member });
  });
  await run("DELETE by admin allowed", 200, async () => {
    const created = await req("POST", g(), { user: ctx.member, body: validCreate({ paidBy: ctx.member._id.toString() }) });
    return req("DELETE", ge(created.body.expense._id), { user: ctx.admin });
  });
  await run("DELETE invalid id", 400, () => req("DELETE", ge("bad")));
  await run("DELETE not found", 404, () => req("DELETE", ge(new mongoose.Types.ObjectId().toString())));

  // PATCH
  await run("PATCH valid description only", 200, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { body: { description: "Updated" } }), { reset: true });
  await run("PATCH empty body", 400, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { body: {} }), { reset: true });
  await run("PATCH invalid id", 400, () => req("PATCH", ge("bad"), { body: { description: "x" } }));
  await run("PATCH not found", 404, () => req("PATCH", ge(new mongoose.Types.ObjectId().toString()), { body: { description: "x" } }));
  await run("PATCH invalid splitType", 400, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { body: { splitType: "nope" } }), { reset: true });
  await run("PATCH invalid amount", 400, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { body: { amount: -1 } }), { reset: true });
  await run("PATCH amount change recalculates equal shares", 200, async () => {
    const r = await req("PATCH", ge(ctx.baseExpense._id.toString()), { body: { amount: 100 } });
    if (r.status !== 200) return r;
    const shares = r.body.expense.splitAmong.map(s => s.share).sort((a,b)=>a-b);
    const ok = JSON.stringify(shares) === JSON.stringify([33.33,33.33,33.34]);
    return { ...r, status: ok ? 200 : 500, body: { message: `shares=${shares}` } };
  }, { reset: true });
  await run("PATCH unequal total mismatch", 400, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { body: { splitType: "unequal", splitAmong: [
    { user: ctx.admin._id.toString(), share: 1 },
    { user: ctx.member._id.toString(), share: 1 },
    { user: ctx.member2._id.toString(), share: 1 },
  ] } }), { reset: true });
  await run("PATCH switch to unequal valid", 200, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { body: { splitType: "unequal", splitAmong: [
    { user: ctx.admin._id.toString(), share: 50 },
    { user: ctx.member._id.toString(), share: 30 },
    { user: ctx.member2._id.toString(), share: 10 },
  ] } }), { reset: true });
  await run("PATCH by non-creator non-admin forbidden", 403, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { user: ctx.member2, body: { description: "Hack" } }), { reset: true });
  await run("PATCH by admin allowed", 200, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { user: ctx.admin, body: { description: "Admin edit" } }), { reset: true });
  await run("PATCH invalid payer", 400, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { body: { paidBy: "bad" } }), { reset: true });
  await run("PATCH payer not member", 400, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { body: { paidBy: ctx.outsider._id.toString() } }), { reset: true });
  await run("PATCH duplicate split participants", 400, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { body: { splitAmong: [
    { user: ctx.admin._id.toString(), share: 45 },
    { user: ctx.admin._id.toString(), share: 45 },
  ] } }), { reset: true });
  await run("PATCH split participant not member", 400, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { body: { splitAmong: [
    { user: ctx.admin._id.toString(), share: 45 },
    { user: ctx.outsider._id.toString(), share: 45 },
  ] } }), { reset: true });
  await run("PATCH equal shares invalid values", 400, () => req("PATCH", ge(ctx.baseExpense._id.toString()), { body: { splitAmong: [
    { user: ctx.admin._id.toString(), share: 10 },
    { user: ctx.member._id.toString(), share: 30 },
    { user: ctx.member2._id.toString(), share: 50 },
  ] } }), { reset: true });

  // PUT auth
  await run("PUT by non-creator non-admin forbidden", 403, () => req("PUT", ge(ctx.baseExpense._id.toString()), { user: ctx.member2, body: validCreate() }), { reset: true });
  await run("PUT by creator allowed", 200, () => req("PUT", ge(ctx.baseExpense._id.toString()), { user: ctx.member, body: validCreate() }), { reset: true });

  // Access control
  await run("POST by outsider (not group member) forbidden", 403, () => req("POST", g(), { user: ctx.outsider, body: validCreate() }));
  await run("GET all by outsider forbidden", 403, () => req("GET", g(), { user: ctx.outsider }));
}

function print() {
  console.log("\nEXPENSE API TESTS");
  console.log("| Test | Expected | Actual | Result | Detail |");
  console.log("|---|---:|---:|---|---|");
  for (const r of results) {
    console.log(`| ${r.name} | ${r.expected} | ${r.actual} | ${r.passed ? "PASS" : "FAIL"} | ${String(r.detail).replace(/\|/g, "/").slice(0, 80)} |`);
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

main().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { try { await teardown(); } catch (e) { console.error(e); process.exitCode = 1; } print(); });
