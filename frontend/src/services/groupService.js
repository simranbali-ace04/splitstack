import { apiRequest } from "./api.js";

export function getGroups() {
  return apiRequest("/groups");
}

export function getGroupBalances(groupId) {
  return apiRequest(`/groups/${encodeURIComponent(groupId)}/balances`);
}

export function getGroupSettlements(groupId) {
  return apiRequest(`/groups/${encodeURIComponent(groupId)}/settlements`);
}
