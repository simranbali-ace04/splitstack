import { apiRequest } from "./api.js";

function groupExpensesPath(groupId) {
  return `/groups/${encodeURIComponent(groupId)}/expenses`;
}

export function getGroupExpenses(groupId) {
  return apiRequest(groupExpensesPath(groupId));
}

export function createExpense(groupId, expense) {
  return apiRequest(groupExpensesPath(groupId), {
    method: "POST",
    body: expense,
  });
}

export function updateExpense(groupId, expenseId, expense) {
  return apiRequest(
    `${groupExpensesPath(groupId)}/${encodeURIComponent(expenseId)}`,
    {
      method: "PATCH",
      body: expense,
    },
  );
}

export function deleteExpense(groupId, expenseId) {
  return apiRequest(
    `${groupExpensesPath(groupId)}/${encodeURIComponent(expenseId)}`,
    {
      method: "DELETE",
    },
  );
}
