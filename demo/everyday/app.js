const STORAGE_KEY = "everyday-expense-tracker-DEMO-v1"; // separate key: never touches real data
const CATEGORIES = {
  Food: { icon: "◒", color: "#e9b77e", tint: "#fbf1e6" },
  Transport: { icon: "↗", color: "#87a9c2", tint: "#eaf1f6" },
  Home: { icon: "⌂", color: "#a797c2", tint: "#f0edf5" },
  Shopping: { icon: "◇", color: "#dc9c92", tint: "#f8ecea" },
  Health: { icon: "✳", color: "#78a98a", tint: "#eaf3ec" },
  Leisure: { icon: "✦", color: "#d3aa66", tint: "#f7f1e5" },
  Other: { icon: "○", color: "#9aa39c", tint: "#f0f2f0" },
};

const monthInput = document.querySelector("#month-heading");
const expenseDialog = document.querySelector("#expense-dialog");
const budgetDialog = document.querySelector("#budget-dialog");
const expenseForm = document.querySelector("#expense-form");
const budgetForm = document.querySelector("#budget-form");
const toast = document.querySelector("#toast");
let selectedMonth = currentMonthKey();
let state;
let toastTimer;

try {
  state = loadState();
} catch (error) {
  document.body.innerHTML = `<main style="max-width:640px;margin:12vh auto;padding:24px;font:16px/1.6 sans-serif;color:#24352a">
    <h1>We couldn't open your saved expenses</h1>
    <p>${escapeHtml(error.message)}</p>
  </main>`;
  throw error;
}

function currentMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function currentDateInputValue(date = new Date()) {
  return `${currentMonthKey(date)}-${String(date.getDate()).padStart(2, "0")}`;
}

function createInitialState() {
  // DEMO: invented sample data for the last 6 months, generated deterministically.
  const templates = [
    ["Weekly groceries", "Food", 38, 85, 4], ["Coffee and croissant", "Food", 2.5, 4.5, 6],
    ["Pizza night", "Food", 18, 32, 2], ["Train ticket", "Transport", 4.6, 12, 4],
    ["Fuel", "Transport", 45, 70, 2], ["Electricity bill", "Home", 55, 90, 1],
    ["Internet", "Home", 27.9, 27.9, 1], ["Cleaning supplies", "Home", 8, 22, 1],
    ["New running shoes", "Shopping", 60, 110, 0.4], ["Books", "Shopping", 12, 30, 1],
    ["Pharmacy", "Health", 7, 25, 1], ["Gym membership", "Health", 39, 39, 1],
    ["Cinema", "Leisure", 8, 16, 1.5], ["Concert tickets", "Leisure", 35, 60, 0.3],
    ["Gift for a friend", "Other", 20, 45, 0.5],
  ];
  let seed = 20261;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const expenses = [];
  const budgets = {};
  const today = new Date();
  for (let offset = 5; offset >= 0; offset -= 1) {
    const monthStart = new Date(today.getFullYear(), today.getMonth() - offset, 1);
    const key = currentMonthKey(monthStart);
    const lastDay = offset === 0 ? today.getDate()
      : new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate();
    budgets[key] = 1200;
    templates.forEach(([description, category, min, max, perMonth]) => {
      let count = Math.floor(perMonth) + (rand() < perMonth % 1 ? 1 : 0);
      if (offset === 0) count = Math.round(count * lastDay / 30);
      for (let i = 0; i < count; i += 1) {
        const day = 1 + Math.floor(rand() * lastDay);
        const amount = Math.round((min + rand() * (max - min)) * 100) / 100;
        expenses.push({ id: `demo-${key}-${expenses.length}`, description, amount,
          date: `${key}-${String(day).padStart(2, "0")}`, category });
      }
    });
  }
  return { expenses, budgets };
}

function loadState() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return createInitialState();

  let parsed;
  try {
    parsed = JSON.parse(stored);
  } catch {
    throw new Error("Saved expense data could not be read. Please keep this browser storage intact and contact support before clearing it.");
  }
  if (!parsed || !Array.isArray(parsed.expenses) || !parsed.budgets || typeof parsed.budgets !== "object") {
    throw new Error("Saved expense data has an unexpected format and was not changed.");
  }
  return parsed;
}

function persist(nextState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  state = nextState;
}

function money(amount) {
  return new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(amount);
}

function monthDate(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, month - 1, 1);
}

function monthLabel(monthKey, options = { month: "long", year: "numeric" }) {
  return new Intl.DateTimeFormat(undefined, options).format(monthDate(monthKey));
}

function dateLabel(dateString) {
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" })
    .format(new Date(`${dateString}T12:00:00`));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function expensesForMonth(monthKey) {
  return state.expenses.filter((expense) => expense.date.startsWith(monthKey));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 3200);
}

function saveAndRender(nextState, successMessage) {
  try {
    persist(nextState);
  } catch (error) {
    showToast(`Could not save your changes: ${error.message}`);
    return;
  }
  render();
  if (successMessage) showToast(successMessage);
}

function populateCategoryOptions() {
  const options = Object.keys(CATEGORIES).map((category) =>
    `<option value="${category}">${category}</option>`).join("");
  document.querySelector("#expense-category").innerHTML = options;
  document.querySelector("#category-filter").insertAdjacentHTML("beforeend", options);
}

function renderSummary(monthExpenses) {
  const total = monthExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const budget = Number(state.budgets[selectedMonth]) || 0;
  const elapsedDays = selectedMonth === currentMonthKey()
    ? new Date().getDate()
    : new Date(monthDate(selectedMonth).getFullYear(), monthDate(selectedMonth).getMonth() + 1, 0).getDate();
  const dailyAverage = elapsedDays ? total / elapsedDays : 0;
  const remaining = budget - total;
  const progress = budget ? Math.min((total / budget) * 100, 100) : 0;

  document.querySelector("#spent-total").textContent = money(total);
  document.querySelector("#expense-count").textContent =
    `${monthExpenses.length} ${monthExpenses.length === 1 ? "expense" : "expenses"} recorded`;
  document.querySelector("#budget-total").textContent = budget ? money(budget) : "Not set";
  document.querySelector("#budget-footnote").textContent = budget ? "Your monthly spending limit" : "Set a limit that feels right";
  document.querySelector("#remaining-total").textContent = budget ? money(remaining) : "—";
  document.querySelector("#remaining-total").style.color = remaining < 0 ? "#c46350" : "";
  document.querySelector("#budget-progress").style.width = `${progress}%`;
  document.querySelector("#progress-footnote").textContent = budget
    ? `${Math.round((total / budget) * 100)}% of your budget used`
    : "Set a budget to track your progress";
  document.querySelector("#daily-average").textContent = money(dailyAverage);
}

function renderSpendingChart() {
  const [year, month] = selectedMonth.split("-").map(Number);
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(year, month - 6 + index, 1);
    return { key: currentMonthKey(date), label: new Intl.DateTimeFormat(undefined, { month: "short" }).format(date) };
  });
  const totals = months.map(({ key }) =>
    expensesForMonth(key).reduce((sum, expense) => sum + expense.amount, 0));
  const maxTotal = Math.max(...totals, 1);

  document.querySelector("#spending-chart").innerHTML = months.map((item, index) => {
    const height = totals[index] ? Math.max((totals[index] / maxTotal) * 96, 5) : 3;
    const value = totals[index] ? money(totals[index]) : "—";
    return `<div class="chart-column${item.key === selectedMonth ? " current" : ""}">
      <span class="chart-value">${value}</span>
      <div class="chart-bar-wrap"><span class="chart-bar" style="height:${height}px"></span></div>
      <span class="chart-month">${item.label}</span>
    </div>`;
  }).join("");
}

function renderCategories(monthExpenses) {
  const totals = Object.fromEntries(Object.keys(CATEGORIES).map((category) => [category, 0]));
  monthExpenses.forEach((expense) => { totals[expense.category] += expense.amount; });
  const active = Object.entries(totals).filter(([, total]) => total > 0).sort((a, b) => b[1] - a[1]);
  const total = active.reduce((sum, [, amount]) => sum + amount, 0);
  const content = document.querySelector("#category-content");

  if (!total) {
    content.innerHTML = '<p class="category-empty">Your spending categories will appear here once you add an expense.</p>';
    return;
  }

  let position = 0;
  const stops = active.map(([category, amount]) => {
    const start = position;
    position += (amount / total) * 100;
    return `${CATEGORIES[category].color} ${start}% ${position}%`;
  }).join(", ");

  content.innerHTML = `
    <div class="donut" style="background:conic-gradient(${stops})" role="img" aria-label="Spending by category">
      <div class="donut-center"><strong>${money(total)}</strong><span>this month</span></div>
    </div>
    <div class="category-legend">${active.slice(0, 4).map(([category, amount]) => `
      <div class="legend-row">
        <span class="legend-dot" style="background:${CATEGORIES[category].color}"></span>
        <span>${category}</span><strong>${Math.round(amount / total * 100)}%</strong>
      </div>`).join("")}</div>`;
}

function renderTransactions(monthExpenses) {
  const query = document.querySelector("#search-input").value.trim().toLowerCase();
  const category = document.querySelector("#category-filter").value;
  const visible = monthExpenses
    .filter((expense) => (!category || expense.category === category)
      && (!query || expense.description.toLowerCase().includes(query)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const list = document.querySelector("#transaction-list");
  const emptyState = document.querySelector("#empty-state");

  if (!visible.length) {
    list.innerHTML = "";
    emptyState.hidden = false;
    emptyState.querySelector("h3").textContent = monthExpenses.length ? "No matching expenses" : "A fresh start";
    emptyState.querySelector("p").textContent = monthExpenses.length
      ? "Try another search or category filter."
      : "Add your first expense and your story will start to take shape.";
    emptyState.querySelector("button").hidden = Boolean(monthExpenses.length);
    return;
  }

  emptyState.hidden = true;
  list.innerHTML = visible.map((expense) => {
    const categoryStyle = CATEGORIES[expense.category];
    return `<tr>
      <td><div class="expense-name"><span class="expense-icon" style="color:${categoryStyle.color};background:${categoryStyle.tint}">${categoryStyle.icon}</span><span>${escapeHtml(expense.description)}</span></div></td>
      <td><span class="category-pill">${expense.category}</span></td>
      <td>${dateLabel(expense.date)}</td>
      <td class="amount-cell">${money(expense.amount)}</td>
      <td class="actions-cell">
        <button class="row-action" type="button" data-action="edit" data-id="${escapeHtml(expense.id)}">Edit</button>
        <button class="row-action delete-action" type="button" data-action="delete" data-id="${escapeHtml(expense.id)}" aria-label="Delete ${escapeHtml(expense.description)}">×</button>
      </td>
    </tr>`;
  }).join("");
}

function render() {
  const monthExpenses = expensesForMonth(selectedMonth);
  document.querySelector("#today-label").textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long", day: "numeric", month: "long",
  }).format(new Date()).toUpperCase();
  monthInput.textContent = monthLabel(selectedMonth);
  document.querySelector("#budget-month-label").textContent = monthLabel(selectedMonth);
  renderSummary(monthExpenses);
  renderSpendingChart();
  renderCategories(monthExpenses);
  renderTransactions(monthExpenses);
}

function openExpenseDialog(expense) {
  expenseForm.reset();
  document.querySelector("#expense-id").value = expense?.id || "";
  document.querySelector("#expense-description").value = expense?.description || "";
  document.querySelector("#expense-amount").value = expense?.amount ?? "";
  document.querySelector("#expense-date").value = expense?.date || currentDateInputValue();
  document.querySelector("#expense-category").value = expense?.category || "Food";
  document.querySelector("#expense-dialog-title").textContent = expense ? "Edit expense" : "Add an expense";
  document.querySelector("#save-expense-button").textContent = expense ? "Save changes" : "Save expense";
  expenseDialog.showModal();
  document.querySelector("#expense-description").focus();
}

function changeMonth(offset) {
  const [year, month] = selectedMonth.split("-").map(Number);
  selectedMonth = currentMonthKey(new Date(year, month - 1 + offset, 1));
  render();
}

document.querySelector("#add-expense-button").addEventListener("click", () => openExpenseDialog());
document.querySelector("#empty-add-button").addEventListener("click", () => openExpenseDialog());
document.querySelector("#previous-month").addEventListener("click", () => changeMonth(-1));
document.querySelector("#next-month").addEventListener("click", () => changeMonth(1));
document.querySelector("#search-input").addEventListener("input", () => renderTransactions(expensesForMonth(selectedMonth)));
document.querySelector("#category-filter").addEventListener("change", () => renderTransactions(expensesForMonth(selectedMonth)));

document.querySelector("#set-budget-button").addEventListener("click", () => {
  document.querySelector("#budget-amount").value = state.budgets[selectedMonth] || "";
  budgetDialog.showModal();
});

document.querySelectorAll(".close-dialog, .cancel-dialog").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});

expenseForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(expenseForm);
  const id = String(formData.get("id") || document.querySelector("#expense-id").value || crypto.randomUUID());
  const amount = Number(formData.get("amount"));
  const description = String(formData.get("description")).trim();
  const date = String(formData.get("date"));
  const category = String(formData.get("category"));
  if (!description || !Number.isFinite(amount) || amount <= 0 || !CATEGORIES[category] || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    showToast("Enter a description, valid amount, date, and category.");
    return;
  }

  const existingIndex = state.expenses.findIndex((expense) => expense.id === id);
  const expense = { id, description, amount: Math.round(amount * 100) / 100, date, category };
  const expenses = [...state.expenses];
  if (existingIndex === -1) expenses.push(expense);
  else expenses[existingIndex] = expense;
  saveAndRender({ ...state, expenses }, existingIndex === -1 ? "Expense added." : "Expense updated.");
  expenseDialog.close();
});

budgetForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const amount = Number(document.querySelector("#budget-amount").value);
  if (!Number.isFinite(amount) || amount <= 0) {
    showToast("Enter a budget greater than zero.");
    return;
  }
  saveAndRender({
    ...state,
    budgets: { ...state.budgets, [selectedMonth]: Math.round(amount * 100) / 100 },
  }, "Monthly budget saved.");
  budgetDialog.close();
});

document.querySelector("#transaction-list").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const expense = state.expenses.find((item) => item.id === button.dataset.id);
  if (!expense) return;

  if (button.dataset.action === "edit") {
    openExpenseDialog(expense);
    return;
  }
  if (button.dataset.action === "delete" && window.confirm(`Delete "${expense.description}"?`)) {
    const expenses = state.expenses.filter((item) => item.id !== expense.id);
    saveAndRender({ ...state, expenses }, "Expense deleted.");
  }
});

document.querySelector("#export-button").addEventListener("click", () => {
  const monthExpenses = expensesForMonth(selectedMonth);
  if (!monthExpenses.length) {
    showToast("There are no expenses to export for this month.");
    return;
  }
  const csvCell = (value) => `"${String(value).replace(/"/g, '""')}"`;
  const rows = [
    ["Description", "Category", "Date", "Amount (EUR)"],
    ...monthExpenses.map(({ description, category, date, amount }) => [description, category, date, amount.toFixed(2)]),
  ];
  const blob = new Blob([rows.map((row) => row.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `expenses-${selectedMonth}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("Your CSV export is ready.");
});

document.querySelector("#reset-demo-button").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  saveAndRender(createInitialState(), "Demo data restored.");
});

populateCategoryOptions();
render();

if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("./service-worker.js", { scope: "./" })
    .catch((error) => console.error("The app could not enable offline support.", error));
}
