import { apiRequest } from "./api.js";

export function searchUsers(query, { signal } = {}) {
  return apiRequest(`/users/search?q=${encodeURIComponent(query)}`, {
    signal,
  });
}
