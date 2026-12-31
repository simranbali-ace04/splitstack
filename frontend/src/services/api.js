const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api";
const API_BASE_URL = configuredBaseUrl.replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, { status = 0, data = null, cause } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    if (cause) this.cause = cause;
  }
}

function defaultMessageForStatus(status) {
  if (status === 400) return "The request could not be processed.";
  if (status === 401) return "Your session has expired. Please log in again.";
  if (status === 403) return "You do not have permission to do that.";
  if (status === 404) return "The requested resource was not found.";
  if (status === 409) return "That resource already exists.";
  if (status === 429) return "Too many requests. Please try again later.";
  if (status >= 500) return "Something went wrong on the server.";
  return "Request failed. Please try again.";
}

function getErrorMessage(data, status) {
  if (data && typeof data === "object") {
    if (typeof data.message === "string" && data.message.trim()) {
      return data.message.trim();
    }
    if (typeof data.error === "string" && data.error.trim()) {
      return data.error.trim();
    }
  }
  return defaultMessageForStatus(status);
}

async function parseResponseBody(response) {
  if (response.status === 204 || response.status === 205) return null;

  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function apiRequest(
  path,
  { method = "GET", body, headers, signal } = {},
) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const requestHeaders = {
    Accept: "application/json",
    ...headers,
  };

  let requestBody;
  if (body !== undefined && body !== null) {
    const isRawBody =
      typeof body === "string" ||
      body instanceof FormData ||
      body instanceof Blob ||
      body instanceof URLSearchParams;

    if (isRawBody) {
      requestBody = body;
    } else {
      requestHeaders["Content-Type"] =
        requestHeaders["Content-Type"] || "application/json";
      requestBody = JSON.stringify(body);
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      method,
      credentials: "include",
      cache: "no-store",
      headers: requestHeaders,
      body: requestBody,
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new ApiError(
      "Unable to reach the server. Please check your connection and try again.",
      { status: 0, cause: error },
    );
  }

  const data = await parseResponseBody(response);

  if (!response.ok) {
    throw new ApiError(getErrorMessage(data, response.status), {
      status: response.status,
      data,
    });
  }

  return data;
}

export function isUnauthorizedError(error) {
  return error instanceof ApiError && error.status === 401;
}
