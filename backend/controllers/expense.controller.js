const Expense = require("../models/expense.model");
const mongoose = require("mongoose");

const isValidObjectId = (value) => mongoose.isObjectIdOrHexString(value);

const roundToCents = (value) => Math.round(value * 100);

const toCents = (value) => roundToCents(Number(value));

const isPositiveAmount = (value) =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

const isValidShare = (value) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

const parseDescription = (description) => {
  if (typeof description !== "string" || !description.trim()) {
    return { error: "Description cannot be empty" };
  }
  return { value: description.trim() };
};

const getGroupMemberIds = (group) =>
  group.members.map((member) => member.user.toString());

const isGroupAdmin = (group, userId) => {
  const member = group.members.find(
    (m) => m.user.toString() === userId.toString()
  );
  return member?.role === "admin";
};

const canManageExpense = (expense, group, userId) => {
  if (isGroupAdmin(group, userId)) return true;
  if (expense.createdBy && expense.createdBy.toString() === userId.toString()) {
    return true;
  }
  return false;
};

const validateSplitParticipants = (splitAmong, groupMemberIds) => {
  if (!Array.isArray(splitAmong) || splitAmong.length === 0) {
    return { error: "At least one split participant is required" };
  }

  for (const item of splitAmong) {
    if (
      !item ||
      !isValidObjectId(item.user) ||
      !isValidShare(item.share)
    ) {
      return {
        error: "Each split must have a valid user ID and non-negative share",
      };
    }
  }

  const splitUserIds = splitAmong.map((item) => item.user.toString());
  const uniqueSplitUserIds = new Set(splitUserIds);
  if (uniqueSplitUserIds.size !== splitUserIds.length) {
    return { error: "Duplicate split participants are not allowed" };
  }

  const allParticipantsAreMembers = splitUserIds.every((userId) =>
    groupMemberIds.includes(userId)
  );
  if (!allParticipantsAreMembers) {
    return { error: "All split participants must belong to this group" };
  }

  return { value: splitUserIds };
};

const getExpectedEqualShares = (amount, count) => {
  const totalPaise = toCents(amount);
  const baseShare = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;
  // returns counts of baseShare/100 and (baseShare+1)/100
  const low = baseShare / 100;
  const high = (baseShare + 1) / 100;
  return { low, high, lowCount: count - remainder, highCount: remainder };
};

const validateEqualShares = (splitAmong, amount) => {
  const totalShareCents = splitAmong.reduce(
    (sum, item) => sum + toCents(item.share),
    0
  );
  if (totalShareCents !== toCents(amount)) {
    return {
      error: "Shares must be equal and add up to the expense amount",
    };
  }

  const { low, high, lowCount, highCount } = getExpectedEqualShares(
    amount,
    splitAmong.length
  );

  let seenLow = 0;
  let seenHigh = 0;
  for (const item of splitAmong) {
    const shareCents = toCents(item.share);
    const lowCents = toCents(low);
    const highCents = toCents(high);
    if (shareCents === highCents) {
      seenHigh += 1;
    } else if (shareCents === lowCents) {
      seenLow += 1;
    } else {
      return {
        error: "Shares must be equal and add up to the expense amount",
      };
    }
  }

  if (seenLow !== lowCount || seenHigh !== highCount) {
    return {
      error: "Shares must be equal and add up to the expense amount",
    };
  }

  return { ok: true };
};

const buildEqualSplitAmong = (splitAmong, amount) => {
  const totalPaise = toCents(amount);
  const baseShare = Math.floor(totalPaise / splitAmong.length);
  const remainder = totalPaise % splitAmong.length;
  return splitAmong.map((item, index) => ({
    user: item.user,
    share: (baseShare + (index < remainder ? 1 : 0)) / 100,
  }));
};

const validateUnequalShares = (splitAmong, amount) => {
  const totalShareCents = splitAmong.reduce(
    (sum, item) => sum + toCents(item.share),
    0
  );
  if (totalShareCents !== toCents(amount)) {
    return { error: "Total split shares must equal the expense amount" };
  }
  return { ok: true };
};

const sendServerError = (res, message, error) => {
  return res.status(500).json({
    message,
    error: error.message,
  });
};

async function handleGetAllExpenses(req, res) {
  try {
    const expenses = await Expense.find({
      group: req.group._id,
    });
    res.setHeader("X-Total-Expenses", expenses.length);
    return res.json(expenses);
  } catch (error) {
    return sendServerError(res, "Error fetching group expenses", error);
  }
}

async function handleGetExpenseById(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid expense ID" });
    }

    const expense = await Expense.findOne({
      _id: id,
      group: req.group._id,
    });
    if (!expense) {
      return res.status(404).json({ error: "Expense not found" });
    }
    return res.status(200).json(expense);
  } catch (error) {
    return sendServerError(res, "Error fetching expense", error);
  }
}

async function handleDeleteExpense(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid expense ID" });
    }

    const expense = await Expense.findOne({
      _id: id,
      group: req.group._id,
    });
    if (!expense) {
      return res.status(404).json({
        message: "Expense not found",
      });
    }

    if (!canManageExpense(expense, req.group, req.user.id)) {
      return res.status(403).json({
        message: "You are not authorized to delete this expense",
      });
    }

    await Expense.deleteOne({ _id: expense._id });
    return res.status(200).json({
      message: "Expense deleted successfully",
    });
  } catch (error) {
    return sendServerError(res, "Error deleting expense", error);
  }
}

async function handleModifyExpense(req, res) {
  try {
    const { id } = req.params;
    const body = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid expense ID",
      });
    }

    const allowedFields = [
      "description",
      "amount",
      "paidBy",
      "splitAmong",
      "splitType",
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updates[field] = body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No valid fields provided for update",
      });
    }

    const expense = await Expense.findOne({
      _id: id,
      group: req.group._id,
    });

    if (!expense) {
      return res.status(404).json({
        message: "Expense not found",
      });
    }

    if (!canManageExpense(expense, req.group, req.user.id)) {
      return res.status(403).json({
        message: "You are not authorized to update this expense",
      });
    }

    if (updates.description !== undefined) {
      const parsed = parseDescription(updates.description);
      if (parsed.error) {
        return res.status(400).json({ message: parsed.error });
      }
      updates.description = parsed.value;
    }

    const finalAmount =
      updates.amount !== undefined ? updates.amount : expense.amount;
    const finalSplitType =
      updates.splitType !== undefined ? updates.splitType : expense.splitType;
    const finalSplitAmong =
      updates.splitAmong !== undefined ? updates.splitAmong : expense.splitAmong;
    const finalPaidBy =
      updates.paidBy !== undefined ? updates.paidBy : expense.paidBy;

    if (!isPositiveAmount(finalAmount)) {
      return res.status(400).json({
        message: "Amount must be a valid positive number",
      });
    }

    if (!["equal", "unequal"].includes(finalSplitType)) {
      return res.status(400).json({
        message: "Split type must be equal or unequal",
      });
    }

    const groupMemberIds = getGroupMemberIds(req.group);

    if (!isValidObjectId(finalPaidBy)) {
      return res.status(400).json({
        message: "Invalid payer ID",
      });
    }

    if (!groupMemberIds.includes(finalPaidBy.toString())) {
      return res.status(400).json({
        message: "Payer must be a member of this group",
      });
    }

    const participantValidation = validateSplitParticipants(
      finalSplitAmong,
      groupMemberIds
    );
    if (participantValidation.error) {
      return res.status(400).json({ message: participantValidation.error });
    }

    if (finalSplitType === "equal") {
      const shouldRecalculate =
        updates.amount !== undefined ||
        updates.splitAmong !== undefined ||
        updates.splitType !== undefined;

      if (updates.amount !== undefined && updates.splitAmong === undefined) {
        // Amount changed but participants stayed the same: recalculate equal shares.
        updates.splitAmong = buildEqualSplitAmong(finalSplitAmong, finalAmount);
      } else if (shouldRecalculate) {
        // Split participants/type changed or full equal payload provided: validate equality.
        const equalValidation = validateEqualShares(finalSplitAmong, finalAmount);
        if (equalValidation.error) {
          return res.status(400).json({ message: equalValidation.error });
        }
        updates.splitAmong = finalSplitAmong.map((item) => ({
          user: item.user,
          share: item.share,
        }));
      }
    } else {
      const unequalValidation = validateUnequalShares(finalSplitAmong, finalAmount);
      if (unequalValidation.error) {
        return res.status(400).json({ message: unequalValidation.error });
      }
      if (updates.splitAmong !== undefined) {
        updates.splitAmong = finalSplitAmong.map((item) => ({
          user: item.user,
          share: item.share,
        }));
      }
    }

    if (updates.paidBy !== undefined) {
      updates.paidBy = finalPaidBy;
    }

    if (updates.amount !== undefined) {
      updates.amount = finalAmount;
    }

    if (updates.splitType !== undefined) {
      updates.splitType = finalSplitType;
    }

    Object.assign(expense, updates);
    await expense.save();

    return res.status(200).json({
      message: "Expense updated successfully",
      expense,
    });
  } catch (error) {
    console.error("Error modifying expense:", error);
    return sendServerError(res, "Error updating expense", error);
  }
}

async function handleUpdateExpense(req, res) {
  try {
    const { id } = req.params;
    const { description, amount, paidBy, splitAmong, splitType } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid expense ID",
      });
    }

    if (
      description === undefined ||
      amount === undefined ||
      paidBy === undefined ||
      splitAmong === undefined ||
      splitType === undefined
    ) {
      return res.status(400).json({
        message:
          "PUT requires description, amount, paidBy, splitAmong and splitType",
      });
    }

    const parsedDescription = parseDescription(description);
    if (parsedDescription.error) {
      return res.status(400).json({ message: parsedDescription.error });
    }

    if (!isPositiveAmount(amount)) {
      return res.status(400).json({
        message: "Amount must be a valid positive number",
      });
    }

    if (!["equal", "unequal"].includes(splitType)) {
      return res.status(400).json({
        message: "Split type must be equal or unequal",
      });
    }

    const expense = await Expense.findOne({
      _id: id,
      group: req.group._id,
    });

    if (!expense) {
      return res.status(404).json({
        message: "Expense not found",
      });
    }

    if (!canManageExpense(expense, req.group, req.user.id)) {
      return res.status(403).json({
        message: "You are not authorized to update this expense",
      });
    }

    const groupMemberIds = getGroupMemberIds(req.group);

    if (!isValidObjectId(paidBy)) {
      return res.status(400).json({
        message: "Invalid payer ID",
      });
    }

    if (!groupMemberIds.includes(paidBy.toString())) {
      return res.status(400).json({
        message: "Payer must be a member of this group",
      });
    }

    const participantValidation = validateSplitParticipants(
      splitAmong,
      groupMemberIds
    );
    if (participantValidation.error) {
      return res.status(400).json({ message: participantValidation.error });
    }

    if (splitType === "equal") {
      const equalValidation = validateEqualShares(splitAmong, amount);
      if (equalValidation.error) {
        return res.status(400).json({ message: equalValidation.error });
      }
    } else {
      const unequalValidation = validateUnequalShares(splitAmong, amount);
      if (unequalValidation.error) {
        return res.status(400).json({ message: unequalValidation.error });
      }
    }

    expense.description = parsedDescription.value;
    expense.amount = amount;
    expense.paidBy = paidBy;
    expense.splitAmong = splitAmong.map((item) => ({
      user: item.user,
      share: item.share,
    }));
    expense.splitType = splitType;

    await expense.save();

    return res.status(200).json({
      message: "Expense replaced successfully",
      expense,
    });
  } catch (error) {
    console.error("Error replacing expense:", error);
    return sendServerError(res, "Error replacing expense", error);
  }
}

async function handleCreateExpense(req, res) {
  try {
    const group = req.group;
    const { description, amount, paidBy, splitAmong, splitType } = req.body;

    if (
      description === undefined ||
      amount === undefined ||
      paidBy === undefined ||
      splitAmong === undefined
    ) {
      return res.status(400).json({
        message: "Please provide all required expense details",
      });
    }

    const parsedDescription = parseDescription(description);
    if (parsedDescription.error) {
      return res.status(400).json({ message: parsedDescription.error });
    }

    if (!isPositiveAmount(amount)) {
      return res.status(400).json({
        message: "Amount must be a valid positive number",
      });
    }

    const finalSplitType = splitType === undefined ? "equal" : splitType;
    if (!["equal", "unequal"].includes(finalSplitType)) {
      return res.status(400).json({
        message: "Split type must be equal or unequal",
      });
    }

    if (!isValidObjectId(paidBy)) {
      return res.status(400).json({ message: "Invalid payer ID" });
    }

    const groupMemberIds = getGroupMemberIds(group);
    if (!groupMemberIds.includes(paidBy.toString())) {
      return res.status(400).json({
        message: "Payer must be a member of this group",
      });
    }

    const participantValidation = validateSplitParticipants(
      splitAmong,
      groupMemberIds
    );
    if (participantValidation.error) {
      return res.status(400).json({ message: participantValidation.error });
    }

    let normalizedSplitAmong = splitAmong.map((item) => ({
      user: item.user,
      share: item.share,
    }));

    if (finalSplitType === "equal") {
      const equalValidation = validateEqualShares(splitAmong, amount);
      if (equalValidation.error) {
        return res.status(400).json({ message: equalValidation.error });
      }
    } else {
      const unequalValidation = validateUnequalShares(splitAmong, amount);
      if (unequalValidation.error) {
        return res.status(400).json({ message: unequalValidation.error });
      }
    }

    const newExpense = await Expense.create({
      description: parsedDescription.value,
      amount,
      group: group._id,
      paidBy,
      splitAmong: normalizedSplitAmong,
      splitType: finalSplitType,
      createdBy: req.user.id,
    });

    return res.status(201).json({
      message: "Expense created successfully",
      expense: newExpense,
    });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
      return res.status(400).json({ message: error.message });
    }
    return sendServerError(res, "Error creating expense", error);
  }
}

module.exports = {
  handleGetAllExpenses,
  handleGetExpenseById,
  handleDeleteExpense,
  handleModifyExpense,
  handleUpdateExpense,
  handleCreateExpense,
};
