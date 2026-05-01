/* ============================================================
   EXPENSE TRACKER — script.js
   Pure Vanilla JavaScript — no frameworks, no libraries.
   ============================================================ */

// ─── State ──────────────────────────────────────────────────
/**
 * Main array that holds all transaction objects.
 * Each transaction: { id, description, amount, type }
 */
let transactions = [];

// ─── DOM References ─────────────────────────────────────────
const form            = document.getElementById('transaction-form');
const descInput       = document.getElementById('description');
const amountInput     = document.getElementById('amount');
const typeSelect      = document.getElementById('type');
const txList          = document.getElementById('transaction-list');
const emptyState      = document.getElementById('empty-state');
const balanceEl       = document.getElementById('balance');
const totalIncomeEl   = document.getElementById('total-income');
const totalExpenseEl  = document.getElementById('total-expense');
const clearAllBtn     = document.getElementById('clear-all-btn');
const toast           = document.getElementById('toast');

// ─── LocalStorage Helpers ───────────────────────────────────

/** Save current transactions array to LocalStorage. */
function saveToStorage() {
  localStorage.setItem('expense_tracker_data', JSON.stringify(transactions));
}

/** Load transactions from LocalStorage on page load. */
function loadFromStorage() {
  const stored = localStorage.getItem('expense_tracker_data');
  if (stored) {
    try {
      transactions = JSON.parse(stored);
    } catch {
      transactions = [];
    }
  }
}

// ─── Currency Formatter ─────────────────────────────────────

/**
 * Format a number as Indian Rupee currency.
 * e.g.  1234.5  →  "₹1,234.50"
 */
function formatCurrency(amount) {
  return '₹' + Math.abs(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// ─── Balance Calculator ─────────────────────────────────────

/** Recompute and render balance, total income, total expense. */
function updateBalance() {
  const income  = transactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const expense = transactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const balance = income - expense;

  // Update balance display with a quick "pop" animation
  balanceEl.textContent   = formatCurrency(balance);
  totalIncomeEl.textContent  = formatCurrency(income);
  totalExpenseEl.textContent = formatCurrency(expense);

  // Colour-hint the balance based on positive/negative
  balanceEl.style.color = balance < 0 ? '#e05c4f' : '#fff';

  // Trigger pop animation
  balanceEl.classList.remove('pop');
  void balanceEl.offsetWidth;          // force reflow to restart animation
  balanceEl.classList.add('pop');
  setTimeout(() => balanceEl.classList.remove('pop'), 300);
}

// ─── Render Transaction List ────────────────────────────────

/** Rebuild the full transaction list in the DOM. */
function renderTransactions() {
  // Clear existing list items
  txList.innerHTML = '';

  if (transactions.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');

  // Render newest first
  [...transactions].reverse().forEach(tx => {
    const li = buildTransactionElement(tx);
    txList.appendChild(li);
  });
}

/**
 * Create a single <li> element for a transaction.
 * @param {Object} tx - transaction object
 * @returns {HTMLElement}
 */
function buildTransactionElement(tx) {
  const li = document.createElement('li');
  li.classList.add('transaction-item', tx.type);
  li.dataset.id = tx.id;

  // Sign prefix: + for income, – for expense
  const sign = tx.type === 'income' ? '+' : '−';

  li.innerHTML = `
    <div class="tx-left">
      <span class="tx-dot"></span>
      <span class="tx-desc" title="${escapeHTML(tx.description)}">${escapeHTML(tx.description)}</span>
    </div>
    <div class="tx-right">
      <span class="tx-amount">${sign} ${formatCurrency(tx.amount)}</span>
      <button class="tx-delete" data-id="${tx.id}" aria-label="Delete transaction">✕</button>
    </div>
  `;

  // Wire up the delete button inside this item
  li.querySelector('.tx-delete').addEventListener('click', () => {
    deleteTransaction(tx.id, li);
  });

  return li;
}

/** Escape HTML special chars to prevent XSS from user input. */
function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Add Transaction ────────────────────────────────────────

/**
 * Validate inputs, create a new transaction, and update the UI.
 * Called on form submit.
 */
function addTransaction(e) {
  e.preventDefault();   // prevent page reload

  const description = descInput.value.trim();
  const amount      = parseFloat(amountInput.value);
  const type        = typeSelect.value;

  // --- Validation ---
  if (!description) {
    showToast('Please enter a description.', 'error');
    descInput.focus();
    return;
  }

  if (!amountInput.value || isNaN(amount) || amount <= 0) {
    showToast('Please enter a valid amount greater than 0.', 'error');
    amountInput.focus();
    return;
  }

  // --- Create transaction object ---
  const transaction = {
    id:          Date.now(),   // unique ID from timestamp
    description,
    amount:      parseFloat(amount.toFixed(2)),
    type,
  };

  // Add to the array
  transactions.push(transaction);

  // Persist and refresh UI
  saveToStorage();
  renderTransactions();
  updateBalance();

  // Clear the form inputs
  form.reset();
  descInput.focus();

  showToast(`${type === 'income' ? 'Income' : 'Expense'} added!`, 'success');
}

// ─── Delete Transaction ─────────────────────────────────────

/**
 * Animate then remove a transaction by its ID.
 * @param {number} id - transaction ID
 * @param {HTMLElement} liEl - the list element to animate out
 */
function deleteTransaction(id, liEl) {
  // Play exit animation
  liEl.classList.add('removing');

  // Wait for animation to finish before removing from DOM and data
  liEl.addEventListener('animationend', () => {
    transactions = transactions.filter(t => t.id !== id);
    saveToStorage();
    renderTransactions();
    updateBalance();
    showToast('Transaction deleted.', '');
  }, { once: true });
}

// ─── Clear All Transactions ─────────────────────────────────

/** Remove every transaction after a simple confirmation. */
function clearAllTransactions() {
  if (transactions.length === 0) {
    showToast('Nothing to clear!', 'error');
    return;
  }

  const confirmed = window.confirm('Are you sure you want to delete ALL transactions? This cannot be undone.');
  if (!confirmed) return;

  transactions = [];
  saveToStorage();
  renderTransactions();
  updateBalance();
  showToast('All transactions cleared.', '');
}

// ─── Toast Notifications ─────────────────────────────────────

let toastTimer = null;

/**
 * Show a temporary toast message.
 * @param {string} message
 * @param {'success'|'error'|''} type
 */
function showToast(message, type = '') {
  // Clear any existing timer
  if (toastTimer) clearTimeout(toastTimer);

  toast.textContent = message;
  toast.className   = 'toast show ' + type;   // reset classes, add show

  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2800);
}

// ─── Event Listeners ────────────────────────────────────────

// Form submit → add transaction
form.addEventListener('submit', addTransaction);

// Clear all button
clearAllBtn.addEventListener('click', clearAllTransactions);

// ─── Init ────────────────────────────────────────────────────

/** Boot the app: load data, render list, update totals. */
function init() {
  loadFromStorage();
  renderTransactions();
  updateBalance();
}

// Kick everything off once the DOM is ready
document.addEventListener('DOMContentLoaded', init);
