import { apiRequest } from "./api.js";

export function getGroupExpenses(groupId) {
  return apiRequest(`/groups/${encodeURIComponent(groupId)}/expenses`);
}
