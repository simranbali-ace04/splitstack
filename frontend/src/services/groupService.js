import { apiRequest } from "./api.js";

export function getGroups() {
  return apiRequest("/groups");
}

export function getGroupById(groupId) {
  return apiRequest(`/groups/${encodeURIComponent(groupId)}`);
}

export function createGroup({ name, members }) {
  return apiRequest("/groups", {
    method: "POST",
    body: { name, members },
  });
}

export function updateGroupName(groupId, { name }) {
  return apiRequest(`/groups/${encodeURIComponent(groupId)}`, {
    method: "PATCH",
    body: { name },
  });
}

export function addGroupMembers(groupId, members) {
  return apiRequest(`/groups/${encodeURIComponent(groupId)}/members`, {
    method: "PATCH",
    body: { members },
  });
}

export function getGroupBalances(groupId) {
  return apiRequest(`/groups/${encodeURIComponent(groupId)}/balances`);
}

export function getGroupSettlements(groupId) {
  return apiRequest(`/groups/${encodeURIComponent(groupId)}/settlements`);
}
