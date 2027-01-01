const fs = require("fs");
const mongoose = require("mongoose");
const Expense = require("../models/expense.model");

function logResReq(filename) {
  return (req, res, next) => {
    const log = `${new Date().toISOString()} ${req.method} ${req.url}\n`;
    fs.appendFile(filename, log, (err) => {
      if (err) {
        console.log("Error while logging");
      }
      next();
    });
  };
}

async function verifyExpensePermission(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: "Invalid expense ID" });
    }

    const expense = await Expense.findOne({
      _id: id,
      group: req.group._id,
    });

    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    const isCreator =
      expense.createdBy &&
      expense.createdBy.toString() === req.user.id.toString();

    const currentMember = req.group.members.find(
      (member) => member.user.toString() === req.user.id.toString()
    );
    const isGroupCreator =
      req.group.createdBy &&
      req.group.createdBy.toString() === req.user.id.toString();
    const isAdmin = currentMember?.role === "admin" || isGroupCreator;

    if (!isCreator && !isAdmin) {
      return res.status(403).json({
        message: "You are not authorized to modify this expense",
      });
    }

    req.expense = expense;
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = {
  logResReq,
  verifyExpensePermission,
};
