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

const DB_NAME = `splitstack_put_expense_test_${Date.now()}`;
const results = [];

let server;
let baseUrl;
let ctx;

function tokenFor(user) {
  return jwt.sign(
    { id: user._id.toString(), email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
}

function validBody(overrides = {}) {
  return {
    description: "Dinner",
    amount: 100,
    paidBy: ctx.userA._id.toString(),
    splitAmong: [
      { user: ctx.userA._id.toString(), share: 50 },
      { user: ctx.userB._id.toString(), share: 50 },
    ],
    splitType: "equal",
    ...overrides,
  };
}

function bodyWithout(field) {
  const body = validBody();
  delete body[field];
  return body;
}

async function resetExpense() {
  await Expense.replaceOne(
    { _id: ctx.expenseA._id },
    {
      description: "Original expense",
      amount: 100,
      group: ctx.groupA._id,
      paidBy: ctx.userA._id,
      splitAmong: [
        { user: ctx.userA._id, share: 50 },
        { user: ctx.userB._id, share: 50 },
      ],
      splitType: "equal",
      createdBy: ctx.userA._id,
    }
  );
}

async function putExpense({
  groupId = ctx.groupA._id.toString(),
  expenseId = ctx.expenseA._id.toString(),
  body,
  user = ctx.userA,
}) {
  const response = await fetch(
    `${baseUrl}/api/groups/${groupId}/expenses/${expenseId}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: `token=${tokenFor(user)}`,
      },
      body: JSON.stringify(body),
    }
  );

  const text = await response.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }

  return { status: response.status, body: parsed };
}

async function runCase(name, expected, fn) {
  await resetExpense();

  let actual = "ERROR";
  let detail = "";
  try {
    const result = await fn();
    actual = result.status;
    detail =
      (result.body && (result.body.message || result.body.error)) ||
      JSON.stringify(result.body);
  } catch (error) {
    detail = error.message;
  }

  const passed = actual === expected;
  results.push({ name, expected, actual, passed, detail });
}

async function setup() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: DB_NAME });

  const userA = await User.create({
    name: "Alice",
    email: "alice.put.test@example.com",
    password: "temporary-password",
  });
  const userB = await User.create({
    name: "Bob",
    email: "bob.put.test@example.com",
    password: "temporary-password",
  });
  const outsider = await User.create({
    name: "Outsider",
    email: "outsider.put.test@example.com",
    password: "temporary-password",
  });

  const groupA = await Group.create({
    name: "Group A",
    createdBy: userA._id,
    members: [
      { user: userA._id, role: "admin" },
      { user: userB._id, role: "member" },
    ],
  });
  const groupB = await Group.create({
    name: "Group B",
    createdBy: userA._id,
    members: [{ user: userA._id, role: "admin" }],
  });

  const expenseA = await Expense.create({
    description: "Original expense",
    amount: 100,
    group: groupA._id,
    paidBy: userA._id,
    splitAmong: [
      { user: userA._id, share: 50 },
      { user: userB._id, share: 50 },
    ],
    splitType: "equal",
    createdBy: userA._id,
  });
  const expenseB = await Expense.create({
    description: "Expense in other group",
    amount: 100,
    group: groupB._id,
    paidBy: userA._id,
    splitAmong: [{ user: userA._id, share: 100 }],
    splitType: "equal",
    createdBy: userA._id,
  });

  ctx = { userA, userB, outsider, groupA, groupB, expenseA, expenseB };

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

  await runCase("Valid PUT - equal split", 200, () =>
    putExpense({ body: validBody() })
  );

  await runCase("Valid PUT - unequal split", 200, () =>
    putExpense({
      body: validBody({
        splitType: "unequal",
        splitAmong: [
          { user: ctx.userA._id.toString(), share: 70 },
          { user: ctx.userB._id.toString(), share: 30 },
        ],
      }),
    })
  );

  await runCase("Missing required field - description", 400, () =>
    putExpense({ body: bodyWithout("description") })
  );
  await runCase("Missing required field - amount", 400, () =>
    putExpense({ body: bodyWithout("amount") })
  );
  await runCase("Missing required field - paidBy", 400, () =>
    putExpense({ body: bodyWithout("paidBy") })
  );
  await runCase("Missing required field - splitAmong", 400, () =>
    putExpense({ body: bodyWithout("splitAmong") })
  );
  await runCase("Missing required field - splitType", 400, () =>
    putExpense({ body: bodyWithout("splitType") })
  );

  await runCase("Invalid expense ID - malformed", 400, () =>
    putExpense({ expenseId: "not-an-object-id", body: validBody() })
  );
  await runCase("Invalid expense ID - well-formed but nonexistent", 404, () =>
    putExpense({
      expenseId: new mongoose.Types.ObjectId().toString(),
      body: validBody(),
    })
  );

  await runCase("Invalid payer ID - malformed", 400, () =>
    putExpense({ body: validBody({ paidBy: "not-an-object-id" }) })
  );
  await runCase("Payer is not a group member", 400, () =>
    putExpense({
      body: validBody({ paidBy: ctx.outsider._id.toString() }),
    })
  );
  await runCase("Split participant is not a group member", 400, () =>
    putExpense({
      body: validBody({
        splitAmong: [
          { user: ctx.userA._id.toString(), share: 50 },
          { user: ctx.outsider._id.toString(), share: 50 },
        ],
      }),
    })
  );
  await runCase("Duplicate split participants", 400, () =>
    putExpense({
      body: validBody({
        splitAmong: [
          { user: ctx.userA._id.toString(), share: 50 },
          { user: ctx.userA._id.toString(), share: 50 },
        ],
      }),
    })
  );
  await runCase("Negative share", 400, () =>
    putExpense({
      body: validBody({
        splitType: "unequal",
        splitAmong: [
          { user: ctx.userA._id.toString(), share: -10 },
          { user: ctx.userB._id.toString(), share: 110 },
        ],
      }),
    })
  );
  await runCase("Incorrect unequal split total", 400, () =>
    putExpense({
      body: validBody({
        splitType: "unequal",
        splitAmong: [
          { user: ctx.userA._id.toString(), share: 30 },
          { user: ctx.userB._id.toString(), share: 60 },
        ],
      }),
    })
  );
  await runCase("Incorrect equal split shares", 400, () =>
    putExpense({
      body: validBody({
        splitAmong: [
          { user: ctx.userA._id.toString(), share: 40 },
          { user: ctx.userB._id.toString(), share: 60 },
        ],
      }),
    })
  );

  await runCase("Expense ID belongs to another group", 404, () =>
    putExpense({ expenseId: ctx.expenseB._id.toString(), body: validBody() })
  );

  await runCase("Access by non-member", 403, () =>
    putExpense({ body: validBody(), user: ctx.outsider })
  );
}

function printResults() {
  console.log("\nPUT /api/groups/:groupid/expenses/:id");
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
