// api.js — everything related to talking to the Todo REST API.
// Reference: Swagger doc for "Seminar Express — Todo API" (OAS 3.0)
// Base server path in the spec is "/api", hosted at htc.klaro.rodentskie.com.

// -----------------------------------------------------------------------
// CONFIG
// -----------------------------------------------------------------------
// If your frontend and API ever end up on the SAME domain (e.g. you proxy
// /api/* through vercel.json rewrites), change this to just "/api".
// As deployed separately, we call the API's full origin directly.
const API_BASE_URL = "https://htc.klaro.rodentskie.com/api";

// -----------------------------------------------------------------------
// LOW-LEVEL REQUEST WRAPPER
// -----------------------------------------------------------------------
/**
 * Wraps fetch() with:
 *  - JSON headers by default
 *  - JSON body parsing (safe even when the body is empty, e.g. 204s)
 *  - Consistent error objects thrown on non-2xx responses
 */
async function apiRequest(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;

  const config = {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(options.headers || {}),
    },
  };

  let response;
  try {
    response = await fetch(url, config);
  } catch (networkError) {
    // fetch() itself throws only on network-level failures (offline, CORS
    // block, DNS failure, etc.) — not on 4xx/5xx status codes.
    throw new Error(
      "Could not reach the Todo API. Check your internet connection or try again shortly."
    );
  }

  // DELETE returns 204 No Content — nothing to parse.
  if (response.status === 204) {
    return null;
  }

  const rawText = await response.text();
  let data = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch (parseError) {
      // Response wasn't valid JSON — leave data as null, handled below.
    }
  }

  if (!response.ok) {
    const message =
      (data &&
        data.error &&
        (typeof data.error === "string"
          ? data.error
          : JSON.stringify(data.error))) ||
      `Request failed (HTTP ${response.status})`;
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  return data;
}

// -----------------------------------------------------------------------
// TODOS API — matches the endpoints defined in the Swagger doc exactly
// -----------------------------------------------------------------------
export const TodosAPI = {
  /**
   * GET /todos?title=...
   * List all todos, optionally filtered by a case-insensitive title match.
   */
  getAll(titleFilter = "") {
    const query = titleFilter
      ? `?title=${encodeURIComponent(titleFilter)}`
      : "";
    return apiRequest(`/todos${query}`, { method: "GET" });
  },

  /**
   * POST /todos
   * Create a new todo. `title` is required by the API (400 if missing).
   */
  create({ title, description }) {
    return apiRequest("/todos", {
      method: "POST",
      body: JSON.stringify({ title, description }),
    });
  },

  /**
   * PATCH /todos/:id
   * Partially update a todo — send only the fields that changed.
   * Used both for toggling `completed` and for editing title/description.
   */
  update(id, changes) {
    return apiRequest(`/todos/${id}`, {
      method: "PATCH",
      body: JSON.stringify(changes),
    });
  },

  /**
   * DELETE /todos/:id
   * Soft-deletes a todo. Returns 204 with no body on success,
   * or 404 with { error } if the todo doesn't exist.
   */
  remove(id) {
    return apiRequest(`/todos/${id}`, { method: "DELETE" });
  },
};
