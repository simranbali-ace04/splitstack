const mongoose = require("mongoose");
const Group = require("../models/group.model");
const User = require("../models/user.model");
const Expense = require("../models/expense.model");

const toPaise = (amount) => Math.round(Number(amount) * 100);
const toINR = (paise) => Number((paise / 100).toFixed(2));
const MAX_GROUP_NAME_LENGTH = 100;

async function computeGroupBalanceSummary(group) {
  const memberIds = group.members.map((member) => member.user.toString());
  const uniqueMemberIds = [...new Set(memberIds)];

  // Readable user info where available; do not fail for missing/deleted user records
  const users = await User.find({ _id: { $in: uniqueMemberIds } }).select(
    "name email"
  );
  const userInfoMap = new Map(
    users.map((user) => [
      user._id.toString(),
      { _id: user._id.toString(), name: user.name, email: user.email },
    ])
  );

  // Initialize balances for every current group member (integer paise)
  const balanceMap = new Map();
  for (const userId of uniqueMemberIds) {
    balanceMap.set(userId, {
      userId,
      totalPaidPaise: 0,
      totalOwedPaise: 0,
      isCurrentMember: true,
    });
  }

  // Fetch all expenses belonging to the requested group
  const expenses = await Expense.find({ group: group._id }).select(
    "amount paidBy splitAmong"
  );

  for (const expense of expenses) {
    const amountPaise = toPaise(expense.amount);
    const payerId = expense.paidBy ? expense.paidBy.toString() : null;

    if (payerId) {
      if (!balanceMap.has(payerId)) {
        // Defensive: legacy/non-member payer; include so net balances remain balanced
        balanceMap.set(payerId, {
          userId: payerId,
          totalPaidPaise: 0,
          totalOwedPaise: 0,
          isCurrentMember: false,
        });
      }
      balanceMap.get(payerId).totalPaidPaise += amountPaise;
    }

    for (const split of expense.splitAmong || []) {
      if (!split.user) continue;
      const splitUserId = split.user.toString();
      if (!balanceMap.has(splitUserId)) {
        // Defensive: legacy/non-member participant; include so net balances remain balanced
        balanceMap.set(splitUserId, {
          userId: splitUserId,
          totalPaidPaise: 0,
          totalOwedPaise: 0,
          isCurrentMember: false,
        });
      }
      balanceMap.get(splitUserId).totalOwedPaise += toPaise(split.share);
    }
  }

  const balancesPaise = [];
  let netSumPaise = 0;

  // Return current group members first, then any defensive legacy participants
  const orderedIds = [
    ...uniqueMemberIds,
    ...[...balanceMap.keys()].filter((id) => !uniqueMemberIds.includes(id)),
  ];

  for (const userId of orderedIds) {
    const entry = balanceMap.get(userId);
    const netPaise = entry.totalPaidPaise - entry.totalOwedPaise;
    netSumPaise += netPaise;
    balancesPaise.push({
      userId,
      user: userInfoMap.get(userId) || { _id: userId },
      isCurrentMember: entry.isCurrentMember,
      totalPaidPaise: entry.totalPaidPaise,
      totalOwedPaise: entry.totalOwedPaise,
      netPaise,
    });
  }

  // Safety invariant: sum of all net balances must be zero
  if (netSumPaise !== 0 && balancesPaise.length > 0) {
    balancesPaise[0].netPaise -= netSumPaise;
    netSumPaise = 0;
  }

  return {
    groupId: group._id.toString(),
    expenseCount: expenses.length,
    memberCount: uniqueMemberIds.length,
    balancesPaise,
    totalsPaise: {
      totalPaidPaise: balancesPaise.reduce((sum, b) => sum + b.totalPaidPaise, 0),
      totalOwedPaise: balancesPaise.reduce((sum, b) => sum + b.totalOwedPaise, 0),
      netSumPaise,
    },
  };
}

async function handleCreateGroup(req, res) {
  const { name, members } = req.body;
  const createdBy = req.user.id;
  if (!name || !Array.isArray(members)) {
    return res.status(400).json({ message: "All fields are required" });
  }
  try {
    const memberIds = [
      ...new Set(members.map((member) => member.user ?? member)),
    ];
    const invalidIds = memberIds.some(
      (id) => !mongoose.isObjectIdOrHexString(id),
    );
    if (invalidIds) {
      return res.status(400).json({
        message: "Invalid member IDs provided",
      });
    }
    const otherMemberIds = memberIds.filter(
      (id) => id.toString() !== createdBy.toString(),
    );
    const users = await User.find({
      _id: { $in: otherMemberIds },
    });
    if (users.length !== otherMemberIds.length) {
      return res.status(400).json({
        message: "One or more members do not exist",
      });
    }
    const groupMembers = [
      {
        user: createdBy,
        role: "admin",
      },
      ...otherMemberIds.map((memberId) => ({
        user: memberId,
        role: "member",
      })),
    ];
    const group = new Group({
      name,
      createdBy,
      members: groupMembers,
    });
    await group.save();
    return res
      .status(201)
      .json({ message: "Group created successfully", group });
  } catch (err) {
    console.error("Error creating group", err);
    return res.status(500).json({ message: "Error creating group" });
  }
}

async function handleGetGroups(req, res) {
  try {
    const groups = await Group.find({ "members.user": req.user.id }).populate(
      "members.user",
      "name email",
    );
    return res.status(200).json(groups);
  } catch (err) {
    console.error("Error fetching groups", err);
    return res.status(500).json({ message: "Error fetching groups" });
  }
}

async function handleGetGroupById(req, res) {
  try {
    const group = await req.group.populate("members.user", "name email");
    return res.status(200).json(group);
  } catch (err) {
    console.error("Error fetching group", err);
    return res.status(500).json({ message: "Error fetching group" });
  }
}

async function handleUpdateGroup(req, res) {
  try {
    const { name } = req.body || {};
    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Group name is required" });
    }
    const trimmedName = name.trim();
    if (trimmedName.length > MAX_GROUP_NAME_LENGTH) {
      return res.status(400).json({
        message: `Group name must be ${MAX_GROUP_NAME_LENGTH} characters or fewer`,
      });
    }

    const group = req.group;
    group.name = trimmedName;
    await group.save();
    await group.populate("members.user", "name email");
    return res
      .status(200)
      .json({ message: "Group updated successfully", group });
  } catch (err) {
    console.error("Error updating group", err);
    return res.status(500).json({ message: "Error updating group" });
  }
}

async function handleAddGroupMembers(req, res) {
  try {
    const group = req.group; // Access the group from the request object set by the verifyGroupMember middleware
    const { members } = req.body || {};
    if (!Array.isArray(members) || members.length === 0) {
      // Validate that members is an array and not empty
      return res.status(400).json({
        message: "Please provide at least one member ID",
      });
    }
    const memberIds = [...new Set(members)]; // Remove duplicates from the provided member IDs
    const invalidIds = memberIds.some(
      (id) => !mongoose.isObjectIdOrHexString(id), // Validate to check if even one of the provided member IDs is invalid using mongoose's built-in method for ObjectId validation
    );
    if (invalidIds) {
      return res.status(400).json({ message: "Invalid member IDs provided" });
    }
    const existingMemberIds = group.members.map((member) =>
      member.user.toString(),
    );
    const newMemberIds = memberIds.filter(
      (id) => !existingMemberIds.includes(id.toString()),
    );
    if (newMemberIds.length === 0) {
      return res
        .status(400)
        .json({ message: "All provided members are already in the group" });
    }
    const users = await User.find({
      _id: { $in: newMemberIds },
    });
    if (users.length !== newMemberIds.length) {
      return res.status(400).json({
        message: "One or more members do not exist",
      });
    }
    const newMembers = newMemberIds.map((memberId) => ({
      user: memberId,
      role: "member",
    }));
    group.members.push(...newMembers);
    await group.save();
    await group.populate("members.user", "name email");
    return res
      .status(200)
      .json({ message: "Members added successfully", group });
  } catch (err) {
    console.error("Error adding members", err);
    return res.status(500).json({ message: "Error adding members" });
  }
}

async function handleGetGroupBalances(req, res) {
  try {
    const summary = await computeGroupBalanceSummary(req.group);

    const balances = summary.balancesPaise.map((b) => ({
      user: b.user,
      isCurrentMember: b.isCurrentMember,
      totalPaid: toINR(b.totalPaidPaise),
      totalOwed: toINR(b.totalOwedPaise),
      netBalance: toINR(b.netPaise),
    }));

    return res.status(200).json({
      groupId: summary.groupId,
      currency: "INR",
      memberCount: summary.memberCount,
      expenseCount: summary.expenseCount,
      balances,
      totals: {
        totalPaid: toINR(summary.totalsPaise.totalPaidPaise),
        totalOwed: toINR(summary.totalsPaise.totalOwedPaise),
        netBalanceSum: toINR(summary.totalsPaise.netSumPaise),
      },
    });
  } catch (err) {
    console.error("Error calculating group balances", err);
    return res.status(500).json({
      message: "Error calculating group balances",
    });
  }
}

function buildSettlements(balancesPaise) {
  // Greedy debt-to-credit matching (integer paise)
  const debtors = balancesPaise
    .filter((b) => b.netPaise < 0)
    .map((b) => ({ ...b, remainingPaise: -b.netPaise })); // amount they owe
  const creditors = balancesPaise
    .filter((b) => b.netPaise > 0)
    .map((b) => ({ ...b, remainingPaise: b.netPaise })); // amount to receive

  // Sort descending by remaining amount; stable tie-breaker by userId for determinism
  debtors.sort((a, b) => b.remainingPaise - a.remainingPaise || a.userId.localeCompare(b.userId));
  creditors.sort((a, b) => b.remainingPaise - a.remainingPaise || a.userId.localeCompare(b.userId));

  const transfers = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amountPaise = Math.min(debtor.remainingPaise, creditor.remainingPaise);

    if (amountPaise > 0) {
      transfers.push({
        from: debtor.user,
        to: creditor.user,
        amountPaise,
      });
      debtor.remainingPaise -= amountPaise;
      creditor.remainingPaise -= amountPaise;
    }

    if (debtor.remainingPaise === 0) i += 1;
    if (creditor.remainingPaise === 0) j += 1;
  }

  return { transfers, debtors, creditors };
}

async function handleGetGroupSettlements(req, res) {
  try {
    const summary = await computeGroupBalanceSummary(req.group);
    const { transfers, debtors, creditors } = buildSettlements(summary.balancesPaise);

    const totalToPayPaise = debtors.reduce((sum, d) => sum + (-d.netPaise), 0);
    const totalToReceivePaise = creditors.reduce((sum, c) => sum + c.netPaise, 0);

    return res.status(200).json({
      groupId: summary.groupId,
      currency: "INR",
      memberCount: summary.memberCount,
      expenseCount: summary.expenseCount,
      settlements: transfers.map((t) => ({
        from: t.from,
        to: t.to,
        amount: toINR(t.amountPaise),
      })),
      totals: {
        totalToPay: toINR(totalToPayPaise),
        totalToReceive: toINR(totalToReceivePaise),
        settlementCount: transfers.length,
      },
    });
  } catch (err) {
    console.error("Error calculating group settlements", err);
    return res.status(500).json({
      message: "Error calculating group settlements",
    });
  }
}

module.exports = {
  handleCreateGroup,
  handleGetGroups,
  handleGetGroupById,
  handleUpdateGroup,
  handleAddGroupMembers,
  handleGetGroupBalances,
  handleGetGroupSettlements,
};
