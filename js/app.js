/* js/app.js — Expenses & Budget Visualizer */

(function () {
  'use strict';

  /* ─── Module state ─────────────────────────────────────────────────────── */

  /** Chart.js instance, created by init() (task 8.1) and reused here. */
  var chart = null;

  /* ─── Constants ─────────────────────────────────────────────────────────── */

  var STORAGE_KEY = 'expenses_transactions';
  var THEME_KEY   = 'expenses_theme';
  var SORT_KEY    = 'expenses_sort_order';

  var SORT_MODES = ['createdAt-desc', 'amount-desc', 'amount-asc', 'category-asc'];
  var DEFAULT_SORT = 'createdAt-desc';

  var CATEGORIES = ['Food', 'Transport', 'Fun'];

  var CATEGORY_COLORS = {
    Food:      '#FF6384',
    Transport: '#36A2EB',
    Fun:       '#FFCE56',
  };

  /* ─── Storage module ─────────────────────────────────────────────────────── */

  /**
   * Read the transactions array from localStorage.
   * Returns [] when the key is absent or the stored value cannot be parsed.
   * @returns {Array} transactions
   */
  function getTransactions() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) return [];
      return JSON.parse(raw);
    } catch (e) {
      console.warn('getTransactions: failed to read from localStorage', e);
      return [];
    }
  }

  /**
   * Persist the full transactions array to localStorage.
   * @param {Array} txs
   */
  function saveTransactions(txs) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(txs));
  }

  /**
   * Append a new transaction object to the stored array.
   * @param {{ id: string, name: string, amount: number, category: string, createdAt: number }} tx
   */
  function addTransaction(tx) {
    var txs = getTransactions();
    txs.push(tx);
    saveTransactions(txs);
  }

  /**
   * Remove the transaction with the given id from the stored array.
   * If the id does not exist the array is left unchanged.
   * @param {string} id
   */
  function deleteTransaction(id) {
    var txs = getTransactions().filter(function (tx) {
      return tx.id !== id;
    });
    saveTransactions(txs);
  }

  /* ─── Theme module ──────────────────────────────────────────────────────── */

  /**
   * Read the persisted theme from localStorage.
   * Returns 'dark' only when the stored value is exactly 'dark';
   * returns 'light' when the key is absent, the value is unrecognized,
   * or localStorage access throws (e.g. SecurityError in private mode).
   * @returns {'light'|'dark'}
   */
  function getSavedTheme() {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch (e) {
      // localStorage unavailable — fall back to the light theme default
      return 'light';
    }
  }

  /**
   * Persist the given theme string to localStorage under THEME_KEY.
   * Silently swallows any storage errors (e.g. SecurityError in private mode).
   * Satisfies Requirements 3.1 and 3.4.
   * @param {'light'|'dark'} theme
   */
  function saveTheme(theme) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {
      console.warn('saveTheme: failed to write to localStorage', e);
    }
  }

  /**
   * Apply the given theme to the document and keep the toggle button in sync.
   *
   * - When theme === 'dark': sets data-theme="dark" on <html>.
   * - Otherwise (including 'light'): removes the data-theme attribute from <html>.
   * - Updates the toggle button's aria-label and aria-pressed to reflect the
   *   active state. The button label describes the action (switch to the opposite
   *   theme), so when dark is active the label reads "Switch to Light Mode".
   * - Uses a null-guard on the button so this function is safe to call in unit
   *   tests that run without a full DOM (e.g. jsdom without the toggle element).
   *
   * Satisfies Requirements 1.5, 1.6, 2.1, 2.2, 2.3.
   * @param {'light'|'dark'} theme
   */
  function applyTheme(theme) {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }

    var btn = document.getElementById('theme-toggle');
    if (btn) {
      if (theme === 'dark') {
        btn.setAttribute('aria-label', 'Switch to Light Mode');
        btn.setAttribute('aria-pressed', 'true');
      } else {
        btn.setAttribute('aria-label', 'Switch to Dark Mode');
        btn.setAttribute('aria-pressed', 'false');
      }
    }
  }

  /**
   * Flip the active theme between 'light' and 'dark'.
   *
   * Reads the current theme from the data-theme attribute on <html> (the DOM
   * is the single source of truth). Falls back to 'light' when the attribute
   * is absent or null. Derives the opposite theme, persists it via saveTheme()
   * first (so the preference is durable even if applyTheme throws), then
   * applies it via applyTheme().
   *
   * Satisfies Requirements 1.3, 3.1.
   */
  function toggleTheme() {
    var current = document.documentElement.getAttribute('data-theme') || 'light';
    var next = current === 'dark' ? 'light' : 'dark';
    saveTheme(next);
    applyTheme(next);
  }

  /* ─── Sort preference module ───────────────────────────────────────────── */

  /**
   * Read the persisted sort order from localStorage.
   * Returns the stored value when it is one of the four valid SORT_MODES;
   * returns DEFAULT_SORT ('createdAt-desc') when the key is absent, the
   * stored value is unrecognized, or localStorage access throws (e.g.
   * SecurityError in private/incognito mode). No corrective value is ever
   * written on fallback — the stored value is simply ignored until the user
   * picks a valid option.
   * Satisfies Requirements 3.2, 3.3, 3.4.
   * @returns {'createdAt-desc'|'amount-desc'|'amount-asc'|'category-asc'}
   */
  function getSavedSortOrder() {
    try {
      var stored = localStorage.getItem(SORT_KEY);
      return SORT_MODES.indexOf(stored) !== -1 ? stored : DEFAULT_SORT;
    } catch (e) {
      // localStorage unavailable — fall back to the default sort order
      return DEFAULT_SORT;
    }
  }

  /**
   * Persist the given sort mode string to localStorage under SORT_KEY.
   * Silently swallows any storage errors (e.g. SecurityError in private mode),
   * matching the pattern used by saveTheme.
   * Satisfies Requirements 3.1, 3.4.
   * @param {'createdAt-desc'|'amount-desc'|'amount-asc'|'category-asc'} mode
   */
  function saveSortOrder(mode) {
    try {
      localStorage.setItem(SORT_KEY, mode);
    } catch (e) {
      console.warn('saveSortOrder: failed to write to localStorage', e);
    }
  }

  /**
   * Return a sorted shallow copy of txs according to mode.
   * The input array is never mutated (uses slice() before sort()).
   * Falls back to createdAt-desc for any mode not in SORT_MODES.
   * Satisfies Requirements 2.2, 2.3, 2.4, 2.5, 4.2.
   * @param {Array<{ id: string, name: string, amount: number, category: string, createdAt: number }>} txs
   * @param {'createdAt-desc'|'amount-desc'|'amount-asc'|'category-asc'} mode
   * @returns {Array}
   */
  function sortTransactions(txs, mode) {
    return txs.slice().sort(function (a, b) {
      switch (mode) {
        case 'amount-desc':
          // Primary: amount descending; tie-breaker: createdAt descending
          if (b.amount !== a.amount) return b.amount - a.amount;
          return b.createdAt - a.createdAt;

        case 'amount-asc':
          // Primary: amount ascending; tie-breaker: createdAt descending
          if (a.amount !== b.amount) return a.amount - b.amount;
          return b.createdAt - a.createdAt;

        case 'category-asc':
          // Primary: category ascending (locale-aware); tie-breaker: createdAt descending
          var cmp = a.category.localeCompare(b.category);
          if (cmp !== 0) return cmp;
          return b.createdAt - a.createdAt;

        case 'createdAt-desc':
        default:
          // Primary: createdAt descending (most recent first)
          return b.createdAt - a.createdAt;
      }
    });
  }

  /* ─── Formatters ─────────────────────────────────────────────────────────── */

  var currencyFormatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  /**
   * Format a number as a USD currency string with two decimals (e.g. $1,234.56).
   * @param {number} value
   * @returns {string}
   */
  function formatCurrency(value) {
    return currencyFormatter.format(value);
  }

  /**
   * Escape untrusted text for safe interpolation into innerHTML.
   * @param {string} text
   * @returns {string}
   */
  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ─── Validator ──────────────────────────────────────────────────────────── */

  /**
   * Validate the expense form fields before creating a transaction.
   * @param {{ name: string, amount: string|number, category: string }} fields
   * @returns {{ valid: boolean, errors: string[] }}
   */
  function validateForm(fields) {
    var errors = [];

    // name must be non-empty after trimming
    if (!fields.name || fields.name.trim().length === 0) {
      errors.push('Item name is required.');
    }

    // amount must be a positive finite number
    var parsedAmount = parseFloat(fields.amount);
    if (!(parsedAmount > 0 && isFinite(fields.amount))) {
      errors.push('Amount must be a positive number.');
    }

    // category must be one of the predefined CATEGORIES
    if (CATEGORIES.indexOf(fields.category) === -1) {
      errors.push('Please select a valid category.');
    }

    return { valid: errors.length === 0, errors: errors };
  }

  /* ─── Renderers ──────────────────────────────────────────────────────────── */

  /**
   * Compute the total of all transaction amounts and display it in #balance-display.
   * Shows "$0.00" when txs is empty.
   * @param {Array<{ amount: number }>} txs
   */
  function renderBalance(txs) {
    var total = txs.reduce(function (sum, tx) {
      return sum + tx.amount;
    }, 0);

    var formatted = formatCurrency(total);

    var el = document.getElementById('balance-display');
    if (el) {
      el.textContent = formatted;
    }
  }

  /**
   * Render the transaction list into #transaction-list.
   * Transactions are sorted by createdAt descending (most recent first).
   * Shows the #empty-message when txs is empty, hides it otherwise.
   * @param {Array<{ id: string, name: string, amount: number, category: string, createdAt: number }>} txs
   */
  function renderList(txs) {
    var list = document.getElementById('transaction-list');
    var emptyMsg = document.getElementById('empty-message');

    if (!list) return;

    // Sort a copy so the original array is not mutated
    var sorted = txs.slice().sort(function (a, b) {
      return b.createdAt - a.createdAt;
    });

    if (sorted.length === 0) {
      // Clear any existing rows and show the empty-state message
      list.innerHTML = '';
      if (emptyMsg) {
        emptyMsg.hidden = false;
        list.appendChild(emptyMsg);
      }
      return;
    }

    // Hide the empty-state message while we have transactions
    if (emptyMsg) {
      emptyMsg.hidden = true;
    }

    var html = sorted.map(function (tx) {
      return (
        '<li class="transaction-item">' +
          '<span class="tx-name">'     + escapeHtml(tx.name)              + '</span>' +
          '<span class="tx-amount">'   + escapeHtml(formatCurrency(tx.amount)) + '</span>' +
          '<span class="tx-category">' + escapeHtml(tx.category)          + '</span>' +
          '<button class="tx-delete" data-id="' + escapeHtml(tx.id) + '" aria-label="Delete ' + escapeHtml(tx.name) + '">' +
            'Delete' +
          '</button>' +
        '</li>'
      );
    }).join('');

    list.innerHTML = html;
  }

  /**
   * Update the Chart.js pie chart with per-category spending totals.
   * When txs is empty (or all amounts are zero), hides the canvas and shows a
   * placeholder message instead. Never destroys/recreates the chart instance.
   * @param {Array<{ amount: number, category: string }>} txs
   */
  function renderChart(txs) {
    var container = document.getElementById('spending-chart');
    if (!container) return;

    // Find or create the placeholder sibling element
    var placeholder = document.getElementById('chart-placeholder');
    if (!placeholder) {
      placeholder = document.createElement('p');
      placeholder.id = 'chart-placeholder';
      placeholder.textContent = 'No spending data yet.';
      placeholder.style.textAlign = 'center';
      placeholder.style.color = '#888';
      placeholder.style.margin = '1rem 0';
      container.parentNode.insertBefore(placeholder, container.nextSibling);
    }

    // Aggregate amounts by category, preserving CATEGORIES order
    var totals = CATEGORIES.map(function (cat) {
      return txs.reduce(function (sum, tx) {
        return tx.category === cat ? sum + tx.amount : sum;
      }, 0);
    });

    var isEmpty = txs.length === 0 || (totals[0] + totals[1] + totals[2]) === 0;

    // Toggle canvas vs placeholder
    container.hidden = isEmpty;
    placeholder.hidden = !isEmpty;

    // Update the chart if it exists and there is data to show
    if (!isEmpty && chart) {
      chart.data.datasets[0].data = totals;
      chart.update();
    }
  }

  /**
   * Full re-render: reads localStorage and refreshes every output surface.
   * Call this after every mutation (add or delete).
   * renderBalance and renderChart receive the raw unsorted array (sort order
   * is irrelevant to totals/chart). renderList receives a sorted shallow copy
   * so the displayed list respects the active sort preference (Req 2.1, 2.6, 2.7, 4.2).
   */
  function renderAll() {
    var txs = getTransactions();
    var mode = getSavedSortOrder();
    renderBalance(txs);
    renderList(sortTransactions(txs, mode));
    renderChart(txs);
  }

  /* ─── Event handlers ─────────────────────────────────────────────────────── */

  /**
   * Handle the expense form submit event.
   * Validates fields, creates and stores a new transaction on success,
   * or displays inline error messages on failure.
   * @param {Event} e
   */
  function onFormSubmit(e) {
    e.preventDefault();

    var form     = e.currentTarget;
    var nameVal  = form.elements['name'].value;
    var amountVal = form.elements['amount'].value;
    var categoryVal = form.elements['category'].value;

    var errorEl = document.getElementById('form-error');

    var result = validateForm({ name: nameVal, amount: amountVal, category: categoryVal });

    if (!result.valid) {
      if (errorEl) {
        errorEl.textContent = result.errors.join(' ');
      }
      return;
    }

    // Clear any previous error
    if (errorEl) {
      errorEl.textContent = '';
    }

    var tx = {
      id:        Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      name:      nameVal.trim(),
      amount:    parseFloat(amountVal),
      category:  categoryVal,
      createdAt: Date.now(),
    };

    addTransaction(tx);
    renderAll();
    form.reset();
  }

  /**
   * Handle click events on the transaction list via event delegation.
   * Finds the closest ancestor (or self) with a [data-id] attribute,
   * deletes that transaction from localStorage, and re-renders all surfaces.
   * @param {Event} e
   */
  function onDeleteClick(e) {
    var target = e.target.closest('[data-id]');
    if (!target) return;

    var id = target.getAttribute('data-id');
    deleteTransaction(id);
    renderAll();
  }

  /* ─── Init ───────────────────────────────────────────────────────────────── */

  /**
   * Bootstrap the application:
   *   1. Attach event listeners.
   *   2. Initialize the Chart.js pie chart instance (or show a fallback).
   *   3. Perform the initial render from whatever is already in localStorage.
   *
   * Wrapped in a try/catch so a localStorage error (e.g. private/incognito
   * mode, quota exceeded) is surfaced via the #storage-warning banner instead
   * of crashing the whole app.
   */
  function init() {
    // ── Attach event listeners ──────────────────────────────────────────────
    var form = document.getElementById('expense-form');
    if (form) {
      form.addEventListener('submit', onFormSubmit);
    }

    var list = document.getElementById('transaction-list');
    if (list) {
      list.addEventListener('click', onDeleteClick);
    }

    // ── Theme_Manager setup (Requirements 1.3, 3.2, 6.5) ───────────────────
    // Read the persisted theme and apply it to the DOM (the inline head script
    // already applied it pre-paint; this re-applies it and syncs the toggle
    // button's ARIA attributes), then attach the click listener to the toggle.
    applyTheme(getSavedTheme());

    var themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', toggleTheme);
    }

    // ── Initialize Chart.js pie chart (Requirement 4.1, 4.4, 4.5, 4.6) ─────
    var canvas = document.getElementById('spending-chart');

    if (!window.Chart) {
      // CDN failed to load — replace the canvas container with a plain message
      if (canvas && canvas.parentNode) {
        canvas.parentNode.innerHTML = '<p>Chart unavailable — unable to load charting library.</p>';
      }
    } else {
      // Create the chart instance and store it at module level for renderChart()
      chart = new Chart(canvas, {
        type: 'pie',
        data: {
          labels: CATEGORIES,
          datasets: [{
            data: [0, 0, 0],
            backgroundColor: [
              CATEGORY_COLORS['Food'],
              CATEGORY_COLORS['Transport'],
              CATEGORY_COLORS['Fun'],
            ],
          }],
        },
        options: {
          plugins: {
            legend: { display: true, position: 'bottom' },
          },
        },
      });
    }

    // ── Initial render (Requirements 5.3, 5.4, 7.1) ─────────────────────────
    // getTransactions() has an internal try/catch that silently returns [] on
    // JSON parse errors, but it does NOT catch a SecurityError thrown when
    // localStorage is completely unavailable (e.g. private mode on Safari, or
    // iframe with storage access blocked). By calling getTransactions() inside
    // our own try/catch here we can distinguish that failure and show the
    // persistent #storage-warning banner, then fall back to an empty array so
    // the rest of the UI still renders in memory-only mode.
    var initialTxs;
    try {
      initialTxs = getTransactions();
    } catch (e) {
      initialTxs = [];
      var warning = document.getElementById('storage-warning');
      if (warning) {
        warning.hidden = false;
      }
      console.warn('init: localStorage unavailable', e);
    }

    // Render every surface from the initial data (or the empty fallback)
    renderBalance(initialTxs);
    renderList(initialTxs);
    renderChart(initialTxs);
  }

  // Kick everything off once the DOM is ready
  document.addEventListener('DOMContentLoaded', init);

})();
