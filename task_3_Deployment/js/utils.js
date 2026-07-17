// utils.js — small reusable helpers, no API or DOM-heavy logic here.

/**
 * Format an ISO date string into a short human-readable date.
 * Falls back to the raw string if parsing fails.
 */
export function formatDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Escape HTML special characters so user-entered text can never
 * break out of our markup (basic XSS protection when using innerHTML).
 */
export function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Debounce: delays calling `fn` until `delay` ms have passed
 * since the last call. Used on the search input so we don't
 * fire an API request on every keystroke.
 */
export function debounce(fn, delay = 300) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Show a small toast message at the top of the screen.
 * type: "success" | "error" | "" (neutral)
 */
export function showMessage(text, type = "") {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = text;
  toast.className = "toast show" + (type ? ` ${type}` : "");
  clearTimeout(showMessage._timer);
  showMessage._timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}
