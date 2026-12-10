const express = require("express");
const Router = express.Router({ mergeParams: true });
const {
  handleGetAllExpenses,
  handleGetExpenseById,
  handleDeleteExpense,
  handleModifyExpense,
  handleUpdateExpense,
  handleCreateExpense
} = require("../controllers/expense.controller");
const { verifyExpensePermission } = require("../middlewares/expense.middleware");

Router.route("/")
.get(handleGetAllExpenses)
.post(handleCreateExpense);

Router.route("/:id")
.get(handleGetExpenseById)
.delete(verifyExpensePermission, handleDeleteExpense)
.patch(verifyExpensePermission, handleModifyExpense)
.put(verifyExpensePermission, handleUpdateExpense);

module.exports = Router;
