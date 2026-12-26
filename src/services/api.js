export const API_BASE = (import.meta.env.VITE_API_BASE_URL || "")
  .replace(/\/+$/, "");

export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || window.location.origin;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiRequest(path, { token, ...options } = {}) {
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError(
      "Cannot connect to backend. Check the server and Vite proxy.",
      0
    );
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      payload.error || payload.message || "The request could not be completed.",
      response.status
    );
  }

  return payload;
}

export function imageUrl(value) {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;

  return `${API_BASE}${value.startsWith("/") ? "" : "/"}${value}`;
}
