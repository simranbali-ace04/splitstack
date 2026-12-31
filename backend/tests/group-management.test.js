"use strict";

const { once } = require("node:events");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { connectTestDB, cleanupTestDB } = require("./helpers/testDb");

const app = require("../server");
const User = require("../models/user.model");
const Group = require("../models/group.model");

const DB_NAME = `splitstack_group_management_test_${Date.now()}`;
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

async function request(method, urlPath, { body, user } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (user) headers.Cookie = `token=${tokenFor(user)}`;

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
  return { status: res.status, body: parsed };
}

async function run(name, expected, fn) {
  let actual = "ERR";
  let detail = "";
  try {
    const response = await fn();
    actual = response.status;
    detail = response.body?.message || "";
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

  const makeUser = (name, email) =>
    User.create({ name, email, password: "temporary-password" });

  const alice = await makeUser("Alice Admin", "alice.manage@test.com");
  const bob = await makeUser("Bob Member", "bob.manage@test.com");
  const owner = await makeUser("Owner Creator", "owner.manage@test.com");
  const riya = await makeUser("Riya New", "riya.manage@test.com");
  const rahul = await makeUser("Rahul New", "rahul.manage@test.com");
  const meera = await makeUser("Meera New", "meera.manage@test.com");
  const dave = await makeUser("Dave Outsider", "dave.manage@test.com");

  const mainGroup = await Group.create({
    name: "Main Group",
    createdBy: alice._id,
    members: [
      { user: alice._id, role: "admin" },
      { user: bob._id, role: "member" },
    ],
  });
  const addGroup = await Group.create({
    name: "Add Members Group",
    createdBy: alice._id,
    members: [
      { user: alice._id, role: "admin" },
      { user: bob._id, role: "member" },
    ],
  });
  const ownerGroup = await Group.create({
    name: "Owner Group",
    createdBy: owner._id,
    members: [
      { user: owner._id, role: "member" },
      { user: bob._id, role: "member" },
    ],
  });

  ctx = {
    alice,
    bob,
    owner,
    riya,
    rahul,
    meera,
    dave,
    mainGroup,
    addGroup,
    ownerGroup,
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
  const mainUrl = `/api/groups/${ctx.mainGroup._id}`;
  const addUrl = `/api/groups/${ctx.addGroup._id}`;
  const ownerUrl = `/api/groups/${ctx.ownerGroup._id}`;

  await run("Group management routes reject unauthenticated requests", 401, async () => {
    const nameRes = await request("PATCH", mainUrl, {
      body: { name: "No Auth" },
    });
    assert(nameRes.status === 401, `name update returned ${nameRes.status}`);
    const memberRes = await request("PATCH", `${mainUrl}/members`, {
      body: { members: [ctx.riya._id.toString()] },
    });
    assert(memberRes.status === 401, `member add returned ${memberRes.status}`);
    return nameRes;
  });

  await run("Regular member cannot update group name or add members", 403, async () => {
    const nameRes = await request("PATCH", mainUrl, {
      user: ctx.bob,
      body: { name: "Bob Renamed" },
    });
    assert(nameRes.status === 403, `member name update returned ${nameRes.status}`);
    assert(
      nameRes.body?.message === "Only admins can perform this action",
      "unexpected member name-update error message",
    );

    const memberRes = await request("PATCH", `${mainUrl}/members`, {
      user: ctx.bob,
      body: { members: [ctx.riya._id.toString()] },
    });
    assert(memberRes.status === 403, `member add returned ${memberRes.status}`);
    assert(
      memberRes.body?.message === "Only admins can perform this action",
      "unexpected member-add error message",
    );

    const group = await Group.findById(ctx.mainGroup._id).lean();
    assert(group.name === "Main Group", "member changed group name");
    assert(group.members.length === 2, "member changed group membership");
    return nameRes;
  });

  await run("Outsider cannot manage a group even with valid IDs", 403, async () => {
    const nameRes = await request("PATCH", mainUrl, {
      user: ctx.dave,
      body: { name: "Outsider Renamed" },
    });
    assert(nameRes.status === 403, `outsider name update returned ${nameRes.status}`);
    assert(
      nameRes.body?.message === "You are not a member of this group",
      "unexpected outsider response",
    );
    const memberRes = await request("PATCH", `${mainUrl}/members`, {
      user: ctx.dave,
      body: { members: [ctx.riya._id.toString()] },
    });
    assert(memberRes.status === 403, `outsider add returned ${memberRes.status}`);
    const group = await Group.findById(ctx.mainGroup._id).lean();
    assert(group.name === "Main Group" && group.members.length === 2, "outsider changed group");
    return nameRes;
  });

  await run("Admin can update group name and receives populated group", 200, async () => {
    const res = await request("PATCH", mainUrl, {
      user: ctx.alice,
      body: { name: "  Renamed Main Group  " },
    });
    assert(res.status === 200, `expected 200, got ${res.status}`);
    assert(res.body?.message === "Group updated successfully", "unexpected success message");
    const group = res.body?.group;
    assert(group?.name === "Renamed Main Group", `name not trimmed/saved: ${group?.name}`);
    assert(Array.isArray(group?.members) && group.members.length === 2, "members missing in response");
    const aliceMember = group.members.find(
      (member) => String(member.user?._id) === ctx.alice._id.toString(),
    );
    assert(aliceMember?.user?.name === "Alice Admin", "members were not populated with names");
    assert(!JSON.stringify(res.body).includes("password"), "password leaked in response");

    const saved = await Group.findById(ctx.mainGroup._id).lean();
    assert(saved.name === "Renamed Main Group", "new name was not persisted");
    return res;
  });

  await run("Group name validation rejects missing, blank, non-string, and overlong names", 400, async () => {
    const invalidBodies = [
      {},
      { name: "" },
      { name: "   " },
      { name: 123 },
      { name: null },
      { name: "x".repeat(101) },
    ];
    for (const body of invalidBodies) {
      const res = await request("PATCH", mainUrl, {
        user: ctx.alice,
        body,
      });
      assert(
        res.status === 400,
        `body ${JSON.stringify(body)} returned ${res.status}`,
      );
    }
    const saved = await Group.findById(ctx.mainGroup._id).lean();
    assert(saved.name === "Renamed Main Group", "invalid update changed group name");
    return { status: 400, body: { message: "validation checked" } };
  });

  await run("Group creator remains authorized even if stored role is member", 200, async () => {
    const nameRes = await request("PATCH", ownerUrl, {
      user: ctx.owner,
      body: { name: "Owner Renamed Group" },
    });
    assert(nameRes.status === 200, `creator name update returned ${nameRes.status}`);
    assert(nameRes.body?.group?.name === "Owner Renamed Group", "creator name not updated");

    const memberRes = await request("PATCH", `${ownerUrl}/members`, {
      user: ctx.owner,
      body: { members: [ctx.riya._id.toString()] },
    });
    assert(memberRes.status === 200, `creator member add returned ${memberRes.status}`);
    assert(
      memberRes.body?.group?.members.some(
        (member) => String(member.user?._id) === ctx.riya._id.toString(),
      ),
      "creator did not add new member",
    );
    return nameRes;
  });

  await run("Admin can add new members with role member and populated response", 200, async () => {
    const res = await request("PATCH", `${addUrl}/members`, {
      user: ctx.alice,
      body: {
        members: [ctx.riya._id.toString(), ctx.rahul._id.toString()],
      },
    });
    assert(res.status === 200, `expected 200, got ${res.status}`);
    assert(res.body?.message === "Members added successfully", "unexpected add message");
    const group = res.body?.group;
    assert(group?.members?.length === 4, `expected 4 members, got ${group?.members?.length}`);
    const newMembers = group.members.filter(
      (member) =>
        String(member.user?._id) === ctx.riya._id.toString() ||
        String(member.user?._id) === ctx.rahul._id.toString(),
    );
    assert(newMembers.length === 2, "new members missing in response");
    assert(
      newMembers.every(
        (member) =>
          member.role === "member" &&
          member.user?.name &&
          member.user?.email,
      ),
      "new members should be populated and have member role",
    );
    assert(!JSON.stringify(res.body).includes("password"), "password leaked in response");

    const saved = await Group.findById(ctx.addGroup._id).lean();
    assert(saved.members.length === 4, "new members were not persisted");
    return res;
  });

  await run("Duplicate members are rejected and mixed duplicates are skipped", 200, async () => {
    const allDuplicate = await request("PATCH", `${addUrl}/members`, {
      user: ctx.alice,
      body: { members: [ctx.riya._id.toString(), ctx.bob._id.toString()] },
    });
    assert(allDuplicate.status === 400, `all-duplicate returned ${allDuplicate.status}`);
    assert(
      allDuplicate.body?.message === "All provided members are already in the group",
      "unexpected duplicate message",
    );

    const mixed = await request("PATCH", `${addUrl}/members`, {
      user: ctx.alice,
      body: {
        members: [ctx.riya._id.toString(), ctx.meera._id.toString()],
      },
    });
    assert(mixed.status === 200, `mixed duplicate add returned ${mixed.status}`);
    const saved = await Group.findById(ctx.addGroup._id).lean();
    assert(saved.members.length === 5, `expected 5 unique members, got ${saved.members.length}`);
    const riyaEntries = saved.members.filter(
      (member) => member.user.toString() === ctx.riya._id.toString(),
    );
    assert(riyaEntries.length === 1, "duplicate Riya entry was added");
    assert(
      saved.members.some(
        (member) => member.user.toString() === ctx.meera._id.toString(),
      ),
      "new mixed member Meera was not added",
    );
    return mixed;
  });

  await run("Member add validation rejects invalid, missing, and non-existent users", 400, async () => {
    const memberUrl = `${addUrl}/members`;
    const invalidBodies = [
      {},
      { members: [] },
      { members: "not-an-array" },
      { members: ["not-an-object-id"] },
      { members: [ctx.riya._id.toString(), null] },
    ];
    for (const body of invalidBodies) {
      const res = await request("PATCH", memberUrl, {
        user: ctx.alice,
        body,
      });
      assert(
        res.status === 400,
        `body ${JSON.stringify(body)} returned ${res.status}`,
      );
    }

    const missingUser = new mongoose.Types.ObjectId().toString();
    const notFound = await request("PATCH", memberUrl, {
      user: ctx.alice,
      body: { members: [missingUser] },
    });
    assert(notFound.status === 400, `non-existent user returned ${notFound.status}`);
    assert(
      notFound.body?.message === "One or more members do not exist",
      "unexpected non-existent-user message",
    );

    const saved = await Group.findById(ctx.addGroup._id).lean();
    assert(saved.members.length === 5, "invalid add attempts changed membership");
    return notFound;
  });

  await run("Invalid and missing group IDs are rejected for management requests", [400, 404], async () => {
    const invalid = await request("PATCH", "/api/groups/not-an-id", {
      user: ctx.alice,
      body: { name: "Nope" },
    });
    assert(invalid.status === 400, `invalid group id returned ${invalid.status}`);

    const missingId = new mongoose.Types.ObjectId().toString();
    const missing = await request("PATCH", `/api/groups/${missingId}`, {
      user: ctx.alice,
      body: { name: "Nope" },
    });
    assert(missing.status === 404, `missing group returned ${missing.status}`);

    const missingMembers = await request(
      "PATCH",
      `/api/groups/${missingId}/members`,
      {
        user: ctx.alice,
        body: { members: [ctx.riya._id.toString()] },
      },
    );
    assert(
      missingMembers.status === 404,
      `missing group member add returned ${missingMembers.status}`,
    );
    return missing;
  });
}

function printResults() {
  console.log("\nGroup admin management tests");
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
