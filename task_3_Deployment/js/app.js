// app.js — wires the API layer to the DOM. This is the only file that
// touches the DOM directly.

import { TodosAPI } from "./api.js";
import { formatDate, escapeHtml, debounce, showMessage } from "./utils.js";

// -----------------------------------------------------------------------
// STATE
// -----------------------------------------------------------------------
let todos = [];
let editingId = null; // id of the todo currently in "edit" mode, or null

// -----------------------------------------------------------------------
// DOM REFERENCES
// -----------------------------------------------------------------------
const listEl = document.getElementById("todo-list");
const summaryEl = document.getElementById("task-summary");
const searchInput = document.getElementById("search-input");

const openPanelBtn = document.getElementById("open-add-panel-btn");
const closePanelBtn = document.getElementById("close-panel-btn");
const cancelAddBtn = document.getElementById("cancel-add-btn");
const panel = document.getElementById("add-panel");
const backdrop = document.getElementById("panel-backdrop");

const addForm = document.getElementById("add-task-form");
const newTitleInput = document.getElementById("new-title");
const newDescInput = document.getElementById("new-description");
const addBtn = document.getElementById("add-task-btn");

// -----------------------------------------------------------------------
// DATA LOADING
// -----------------------------------------------------------------------
async function loadTodos(titleFilter = "") {
  listEl.innerHTML = `<p class="empty-state">Loading tasks…</p>`;
  try {
    todos = await TodosAPI.getAll(titleFilter);
    renderTodos();
  } catch (err) {
    listEl.innerHTML = `<p class="error-state">Failed to load tasks: ${escapeHtml(
      err.message
    )}</p>`;
    showMessage(err.message, "error");
  }
}

// -----------------------------------------------------------------------
// RENDERING
// -----------------------------------------------------------------------
function renderTodos() {
  const total = todos.length;
  const completed = todos.filter((t) => t.completed).length;
  summaryEl.textContent = `${total} total • ${completed} completed`;

  if (total === 0) {
    listEl.innerHTML = `<p class="empty-state">The quest log is empty. Your adventure awaits!</p>`;
    return;
  }

  listEl.innerHTML = todos.map(renderTodoCard).join("");
}

function renderTodoCard(todo) {
  if (editingId === todo.id) {
    return renderEditForm(todo);
  }

  return `
    <div class="todo-card ${todo.completed ? "completed" : ""}" data-id="${todo.id}">
      <div class="todo-card-top">
        <p class="todo-title">${escapeHtml(todo.title)}</p>
        <button
          class="check-btn"
          type="button"
          aria-label="Mark task complete"
          title="Mark complete"
        ></button>
      </div>
      <div class="todo-title-divider"></div>
      ${
        todo.description
          ? `<p class="todo-description">${escapeHtml(todo.description)}</p>`
          : ""
      }
      <span class="todo-date">${formatDate(todo.createdAt)}</span>
      <div class="todo-actions">
        <button class="edit-btn" type="button">✎ Edit</button>
        <button class="delete-btn" type="button">🗑 Delete</button>
      </div>
    </div>
  `;
}

function renderEditForm(todo) {
  return `
    <div class="todo-card" data-id="${todo.id}">
      <form class="edit-form">
        <input
          type="text"
          class="edit-title"
          value="${escapeHtml(todo.title)}"
          maxlength="200"
          required
        />
        <textarea class="edit-description" rows="2">${escapeHtml(
          todo.description || ""
        )}</textarea>
        <div class="edit-form-actions">
          <button type="button" class="cancel-btn">Cancel</button>
          <button type="submit" class="save-btn">Save</button>
        </div>
      </form>
    </div>
  `;
}

// -----------------------------------------------------------------------
// ADD-TASK PANEL (open/close)
// -----------------------------------------------------------------------
function openPanel() {
  panel.classList.add("open");
  panel.setAttribute("aria-hidden", "false");
  backdrop.classList.add("show");
  newTitleInput.focus();
}

function closePanel() {
  panel.classList.remove("open");
  panel.setAttribute("aria-hidden", "true");
  backdrop.classList.remove("show");
  addForm.reset();
}

openPanelBtn.addEventListener("click", openPanel);
closePanelBtn.addEventListener("click", closePanel);
cancelAddBtn.addEventListener("click", closePanel);
backdrop.addEventListener("click", closePanel);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && panel.classList.contains("open")) closePanel();
});

// -----------------------------------------------------------------------
// EVENT HANDLERS
// -----------------------------------------------------------------------

// Create a new task
addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = newTitleInput.value.trim();
  const description = newDescInput.value.trim();

  if (!title) {
    showMessage("Title is required.", "error");
    return;
  }

  addBtn.disabled = true;
  addBtn.textContent = "Inscribing…";
  try {
    const created = await TodosAPI.create({ title, description });
    todos.unshift(created);
    renderTodos();
    closePanel();
    showMessage("Quest accepted!", "success");
  } catch (err) {
    showMessage(err.message, "error");
  } finally {
    addBtn.disabled = false;
    addBtn.textContent = "Accept Quest";
  }
});

// Live search — debounced so we don't spam the API on every keystroke
searchInput.addEventListener(
  "input",
  debounce((e) => {
    loadTodos(e.target.value.trim());
  }, 350)
);

// Delegated click handling for dynamically rendered cards
listEl.addEventListener("click", async (e) => {
  const card = e.target.closest(".todo-card");
  if (!card) return;
  const id = Number(card.dataset.id);

  // Toggle completed
  if (e.target.classList.contains("check-btn")) {
    const todo = todos.find((t) => t.id === id);
    const newCompleted = !todo.completed;
    try {
      const updated = await TodosAPI.update(id, { completed: newCompleted });
      Object.assign(todo, updated || { completed: newCompleted });
      renderTodos();
    } catch (err) {
      showMessage(err.message, "error");
    }
    return;
  }

  // Enter edit mode
  if (e.target.classList.contains("edit-btn")) {
    editingId = id;
    renderTodos();
    return;
  }

  // Cancel edit mode
  if (e.target.classList.contains("cancel-btn")) {
    editingId = null;
    renderTodos();
    return;
  }

  // Delete
  if (e.target.classList.contains("delete-btn")) {
    const confirmed = confirm("Delete this task? This cannot be undone.");
    if (!confirmed) return;
    try {
      await TodosAPI.remove(id);
      todos = todos.filter((t) => t.id !== id);
      renderTodos();
      showMessage("Quest abandoned.", "success");
    } catch (err) {
      showMessage(err.message, "error");
    }
    return;
  }
});

// Save an edit (separate listener because it's a form "submit", not "click")
listEl.addEventListener("submit", async (e) => {
  if (!e.target.classList.contains("edit-form")) return;
  e.preventDefault();

  const card = e.target.closest(".todo-card");
  const id = Number(card.dataset.id);
  const title = card.querySelector(".edit-title").value.trim();
  const description = card.querySelector(".edit-description").value.trim();

  if (!title) {
    showMessage("Title is required.", "error");
    return;
  }

  const saveBtn = card.querySelector(".save-btn");
  saveBtn.disabled = true;
  saveBtn.textContent = "Saving…";

  try {
    const updated = await TodosAPI.update(id, { title, description });
    const todo = todos.find((t) => t.id === id);
    Object.assign(todo, updated || { title, description });
    editingId = null;
    renderTodos();
    showMessage("Quest updated.", "success");
  } catch (err) {
    showMessage(err.message, "error");
    saveBtn.disabled = false;
    saveBtn.textContent = "Save";
  }
});

// -----------------------------------------------------------------------
// INIT
// -----------------------------------------------------------------------
loadTodos();
