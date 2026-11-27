# Design Document

## Overview

The Highlight Spending Over Limit feature adds an opt-in budget-awareness layer to the existing Expenses & Budget Visualizer single-page app. A user can type a positive numeric limit into a new Limit_Input control placed directly beneath the balance display, then click **Set Limit** to activate warnings or **Clear** to deactivate them. When active, the balance display is highlighted if the running total exceeds the limit, and every individual transaction row is highlighted if that transaction's own amount exceeds the limit. All state is persisted in `localStorage` under the key `"expenses_budget_limit"` so the limit survives page reloads.

The feature is implemented entirely within the three existing files (`index.html`, `css/style.css`, `js/app.js`). No new files, libraries, or build steps are introduced. The existing event-driven re-render cycle (`renderAll()`) is extended to call the new `applyHighlights()` function so highlights are always up-to-date after every mutation.

## Architecture

The feature slots into the existing architecture as a thin additional layer:

```mermaid
graph TD
    User["User (Browser)"]

    subgraph "Single HTML Page"
        HTML["index.html\n(+ Limit_Input controls)"]
        CSS["css/style.css\n(+ .over-limit styles)"]
        JS["js/app.js\n(+ Limit_Manager module)"]
    end

    LS["localStorage\n(expenses_transactions\n+ expenses_budget_limit)"]

    User -->|"interact"| HTML
    HTML -->|"link"| CSS
    HTML -->|"script src"| JS
    JS -->|"read / write limit"| LS
    JS -->|"read / write txs"| LS

    subgraph "JS render cycle (modified)"
        renderAll["renderAll()"]
        renderBalance["renderBalance(txs)"]
        renderList["renderList(txs)"]
        renderChart["renderChart(txs)"]
        applyHighlights["applyHighlights(txs, limit)"]
    end

    renderAll --> renderBalance
    renderAll --> renderList
    renderAll --> renderChart
    renderAll --> applyHighlights
```

### Key design decisions

**Single-pass highlighting via `applyHighlights`** — Rather than weaving highlight logic into `renderBalance` and `renderList` individually, all class mutations are centralised in one `applyHighlights(txs, limit)` function. `renderAll()` calls it last, after the DOM is fully rebuilt, so it always has fresh elements to query. This keeps the existing render functions unchanged in responsibility.

**CSS class toggling instead of inline styles** — Applying/removing the CSS class `"over-limit"` lets the stylesheet (and CSS custom properties) own the visual treatment. This means the highlight automatically adapts to both light and dark themes without any JavaScript-side color logic.

**`limit === null` as the "no limit" sentinel** — `getSavedLimit()` returns `null` when the key is absent or the stored value fails validation (not a finite positive number). `applyHighlights` short-circuits immediately on `null`, guaranteeing no highlighting occurs without an active limit.

**Validation at the boundary** — `validateLimit(value)` runs in the UI event handler before `saveLimit` is called. Invalid input shows an inline error in `#limit-error` and leaves the previously stored limit untouched.

## Components and Interfaces

### HTML additions (`index.html`)

A new subsection is inserted inside `<header>`, immediately after `#balance-display`:

```html
<div class="limit-control" id="limit-control">
  <label for="budget-limit-input">Spending Limit</label>
  <input
    type="number"
    id="budget-limit-input"
    min="0.01"
    step="any"
    placeholder="e.g. 500.00"
    aria-describedby="limit-error"
  >
  <button type="button" id="set-limit-btn">Set Limit</button>
  <button type="button" id="clear-limit-btn">Clear</button>
  <span id="limit-error" role="alert" aria-live="polite"></span>
</div>
```

| Element ID | Purpose |
|---|---|
| `#budget-limit-input` | Numeric input; accepts positive decimals |
| `#set-limit-btn` | Applies the entered value as the new limit |
| `#clear-limit-btn` | Removes the limit and all highlighting |
| `#limit-error` | Inline error message for invalid input |

### JS additions (`js/app.js`)

All new code lives inside the existing IIFE, alongside the existing Storage and Theme modules.

#### Limit_Manager module

```
getSavedLimit()   → number | null
saveLimit(value)  → void
clearLimit()      → void
validateLimit(value) → { valid: boolean, error: string }
applyHighlights(txs, limit) → void
```

**`getSavedLimit()`**
Reads `localStorage.getItem('expenses_budget_limit')`, parses it as a float, and returns the number only if it is a finite positive value. Returns `null` in all other cases (key absent, non-numeric, zero, negative, `NaN`, `Infinity`, `localStorage` throws).

```js
function getSavedLimit() {
  try {
    var raw = localStorage.getItem(LIMIT_KEY);
    if (raw === null) return null;
    var n = parseFloat(raw);
    return (isFinite(n) && n > 0) ? n : null;
  } catch (e) {
    return null;
  }
}
```

**`saveLimit(value)`**
Writes the number to `localStorage` as a string. Silently swallows `SecurityError` / quota errors (consistent with existing `saveTheme` behaviour) — in that case the limit is kept in a module-level variable for the session.

**`clearLimit()`**
Calls `localStorage.removeItem(LIMIT_KEY)` and clears the module-level in-memory fallback variable.

**`validateLimit(value)`**
Checks that the raw string from the input is a finite positive number. Returns `{ valid: true, error: '' }` on success; `{ valid: false, error: '<message>' }` otherwise. Does **not** write to storage.

```js
function validateLimit(value) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return { valid: false, error: 'Please enter a spending limit.' };
  }
  var n = parseFloat(value);
  if (!isFinite(n) || n <= 0) {
    return { valid: false, error: 'Limit must be a positive number.' };
  }
  return { valid: true, error: '' };
}
```

**`applyHighlights(txs, limit)`**
Compares totals and individual amounts against `limit` and toggles the `"over-limit"` CSS class:

```js
function applyHighlights(txs, limit) {
  var balanceEl = document.getElementById('balance-display');
  var listEl    = document.getElementById('transaction-list');

  // No limit set — ensure everything is in the default state and return early
  if (limit === null) {
    if (balanceEl) balanceEl.classList.remove('over-limit');
    if (listEl) {
      listEl.querySelectorAll('.transaction-item').forEach(function (row) {
        row.classList.remove('over-limit');
      });
    }
    return;
  }

  // Balance highlighting
  var total = txs.reduce(function (sum, tx) { return sum + tx.amount; }, 0);
  if (balanceEl) {
    balanceEl.classList.toggle('over-limit', total > limit);
  }

  // Per-row highlighting
  if (listEl) {
    listEl.querySelectorAll('.transaction-item').forEach(function (row) {
      var id    = row.querySelector('[data-id]');
      var rowId = id ? id.getAttribute('data-id') : null;
      var tx    = txs.find(function (t) { return t.id === rowId; });
      if (tx) {
        row.classList.toggle('over-limit', tx.amount > limit);
      }
    });
  }
}
```

#### Modified `renderAll()`

```js
function renderAll() {
  var txs   = getTransactions();
  var limit = getSavedLimit();
  renderBalance(txs);
  renderList(txs);
  renderChart(txs);
  applyHighlights(txs, limit);   // ← new call
}
```

#### New event handlers

**`onSetLimit()`** — fires on `#set-limit-btn` click:
1. Read `#budget-limit-input` value.
2. Call `validateLimit(value)`.
3. On failure: set `#limit-error` text, return.
4. On success: clear `#limit-error`, call `saveLimit(parseFloat(value))`, call `renderAll()`.

**`onClearLimit()`** — fires on `#clear-limit-btn` click:
1. Call `clearLimit()`.
2. Clear `#budget-limit-input` value and `#limit-error` text.
3. Call `renderAll()` (which will pass `limit = null` to `applyHighlights`).

#### `init()` additions

After the existing init steps, the following are added:
1. Read `getSavedLimit()` and pre-populate `#budget-limit-input` with its formatted value (or leave blank if `null`).
2. Attach `click` listeners to `#set-limit-btn` and `#clear-limit-btn`.
3. The initial `renderBalance` / `renderList` / `renderChart` calls are replaced by a single `renderAll()` call (which now also invokes `applyHighlights`).

### Function-responsibility table (additions only)

| Function | Responsibility |
|---|---|
| `getSavedLimit()` | Read and validate the limit from `localStorage`; return `null` if absent/invalid |
| `saveLimit(value)` | Persist a validated positive number to `localStorage` under `LIMIT_KEY`; fall back to memory on `SecurityError` |
| `clearLimit()` | Remove the limit from `localStorage` and clear the in-memory fallback |
| `validateLimit(value)` | Pure validation; returns `{valid, error}` without touching storage |
| `applyHighlights(txs, limit)` | Toggle `.over-limit` on `#balance-display` and each `.transaction-item` based on totals/amounts vs limit |
| `onSetLimit()` | UI handler for Set Limit click |
| `onClearLimit()` | UI handler for Clear click |

## Data Models

### New `localStorage` key

| Key | Value type | Description |
|---|---|---|
| `"expenses_budget_limit"` | Stringified number or absent | Positive finite number stored with `localStorage.setItem(LIMIT_KEY, String(value))`. When no limit is set the key is absent (removed via `removeItem`). The value `"null"` is never written; absence means no limit. |

`getSavedLimit()` reads this key and returns either a `number > 0` or `null`:

```
localStorage.getItem("expenses_budget_limit")
  → null (key absent) → return null
  → "500"             → parseFloat → 500   → return 500
  → "0"               → parseFloat → 0     → not > 0  → return null
  → "-42"             → parseFloat → -42   → not > 0  → return null
  → "abc"             → parseFloat → NaN   → !isFinite → return null
  → ""                → parseFloat → NaN   → !isFinite → return null
```

### Module-level in-memory fallback

```js
var _limitMemory = null; // used only when localStorage is unavailable
```

`saveLimit` writes here when `localStorage.setItem` throws; `getSavedLimit` reads from memory when `localStorage.getItem` throws. This mirrors the existing pattern used for transactions.

### CSS class

| Class | Applied to | Meaning |
|---|---|---|
| `over-limit` | `#balance-display` | Total spending exceeds the active limit |
| `over-limit` | `.transaction-item` list row | That transaction's amount exceeds the active limit |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Limit persistence round-trip

*For any* valid positive finite number `v`, calling `saveLimit(v)` and then `getSavedLimit()` must return a value equal to `v`. Additionally, after `init()` runs with `v` pre-stored in `localStorage`, the `#budget-limit-input` element's value must reflect `v`.

**Validates: Requirements 1.2, 1.5, 4.1**

### Property 2: Balance highlight biconditional

*For any* array of transaction objects and any positive limit `L`, after `applyHighlights(txs, L)` is called, the `#balance-display` element has the CSS class `"over-limit"` if and only if the arithmetic sum of all transaction amounts is strictly greater than `L`.

**Validates: Requirements 2.1, 2.2, 2.4**

### Property 3: Row highlight biconditional (independent of total)

*For any* array of transaction objects and any positive limit `L`, after `applyHighlights(txs, L)` is called, each `.transaction-item` row has the CSS class `"over-limit"` if and only if its corresponding transaction's `amount` is strictly greater than `L` — regardless of the total balance.

**Validates: Requirements 3.1, 3.2, 3.4, 3.5**

### Property 4: Null limit produces no highlighting

*For any* array of transaction objects, calling `applyHighlights(txs, null)` must result in neither `#balance-display` nor any `.transaction-item` row carrying the CSS class `"over-limit"` — regardless of individual amounts or the total balance.

**Validates: Requirements 1.4, 2.3, 3.3, 4.2**

### Property 5: Clear limit removes all highlighting

*For any* previously saved limit and any transaction array (including arrays where amounts exceed the limit), calling `clearLimit()` followed by `applyHighlights(txs, getSavedLimit())` must result in `getSavedLimit()` returning `null` and no element carrying the class `"over-limit"`.

**Validates: Requirements 1.4, 4.4**

### Property 6: Invalid limit input leaves stored limit unchanged

*For any* invalid limit value (non-numeric string, zero, negative number, `NaN`, `Infinity`, empty string) passed to `validateLimit`, the function must return `{ valid: false }` with a non-empty error message, and calling `saveLimit` must not be invoked — leaving any previously stored limit unmodified.

**Validates: Requirements 1.3, 4.2**

## Error Handling

### Invalid user input

`validateLimit(value)` runs synchronously in the Set Limit handler before any storage write. On failure it populates `#limit-error` with a human-readable message and returns without modifying storage. The previously stored limit remains active.

Validation rules:
- Value is non-empty after trimming.
- `parseFloat(value)` is a finite number greater than zero.

### Corrupt stored value

`getSavedLimit()` applies the same positive-finite check to whatever string is in `localStorage`. Any value that fails (including `"0"`, `"-5"`, `"NaN"`, `"abc"`, `"{}"`, `"null"`) causes `getSavedLimit()` to return `null`, which is treated as "no limit set." The corrupt key is left in place (not auto-cleaned) so the user can see the stored value via DevTools if needed.

### localStorage unavailability

Mirrors the existing pattern:

1. `getSavedLimit()` and `saveLimit()` wrap all `localStorage` calls in `try/catch`.
2. On `SecurityError` or quota failure, `saveLimit` stores the value in the module-level `_limitMemory` variable and `getSavedLimit` reads from it.
3. The existing `#storage-warning` banner (shown by `init()`) already notifies the user that storage is unavailable; no additional banner is needed.
4. In-memory limits are lost on page reload, consistent with how transactions behave under the same constraint.

### No highlight on missing DOM elements

`applyHighlights` performs null-checks on `#balance-display` and `#transaction-list` before attempting class mutations. This makes the function safe to call in environments where the DOM is partially constructed (e.g., unit tests that only mount a subset of the page).

### Performance

`applyHighlights` is a linear pass over the transaction list (`O(n)` DOM queries). With the realistic maximum of a few hundred transactions the synchronous pass completes well within the 100 ms budget (Requirement 5.3). No debouncing is needed; the function is only called from within `renderAll()` which is already triggered by user actions.

## Testing Strategy

### Unit tests (example-based)

Use Vitest with jsdom (or Jest). Mock `localStorage` with an in-memory stub.

| Area | Test cases |
|---|---|
| `validateLimit` | Valid positive integer passes; valid decimal passes; zero fails; negative fails; `NaN` fails; `Infinity` fails; empty string fails; non-numeric string fails |
| `getSavedLimit` | Valid stored number returns that number; stored `"0"` returns `null`; stored `"-5"` returns `null`; stored `"abc"` returns `null`; absent key returns `null` |
| `saveLimit` / `getSavedLimit` | Round-trip: save a number, read it back — equal |
| `clearLimit` | After `clearLimit()`, `getSavedLimit()` returns `null` |
| `applyHighlights` | Balance gets class when total > limit; balance loses class when total ≤ limit; each row gets class when amount > limit; each row loses class when amount ≤ limit; limit `null` leaves everything class-free |
| `init` | Pre-populates `#budget-limit-input` from stored limit; leaves input blank when no limit is stored |
| `onSetLimit` | Valid input saves limit and triggers re-render; invalid input shows `#limit-error` and does not change stored limit |
| `onClearLimit` | Clears storage, empties input, removes all over-limit classes |

### Property-based tests

Use [fast-check](https://github.com/dubzzz/fast-check) via Vitest.

Each property test must run a minimum of **100 iterations** and include a tag comment referencing the property:

```js
// Feature: spending-limit-highlight, Property 1: Limit persistence round-trip
// Feature: spending-limit-highlight, Property 2: Balance highlight biconditional
// Feature: spending-limit-highlight, Property 3: Row highlight biconditional
// Feature: spending-limit-highlight, Property 4: Null limit produces no highlighting
// Feature: spending-limit-highlight, Property 5: Clear limit removes all highlighting
// Feature: spending-limit-highlight, Property 6: Invalid limit input leaves stored limit unchanged
```

Generators needed:

| Generator | Description |
|---|---|
| `arbPositiveFinite` | `fc.float({ min: 0.01, max: 1_000_000, noNaN: true })` |
| `arbInvalidLimitValue` | Union of: `fc.constant(0)`, `fc.double({ max: -0.01 })`, `fc.string().filter(s => isNaN(parseFloat(s)))`, `fc.constant('')`, `fc.constant(Infinity)`, `fc.constant(-Infinity)` |
| `arbTransaction` | `fc.record({ id: fc.string(), name: fc.string({ minLength: 1 }), amount: fc.float({ min: 0.01, max: 100_000, noNaN: true }), category: fc.constantFrom('Food', 'Transport', 'Fun'), createdAt: fc.integer({ min: 0 }) })` |
| `arbTransactionArray` | `fc.array(arbTransaction, { minLength: 0, maxLength: 50 })` |

### Smoke and integration tests

Manual or Playwright end-to-end:

1. Enter a valid limit → click Set Limit → verify `#balance-display` class toggles correctly as transactions are added/deleted.
2. Enter an invalid limit (e.g. `"-10"`) → verify `#limit-error` is visible and stored limit is unchanged.
3. Set a limit → reload the page → verify `#budget-limit-input` is pre-populated and highlighting is correct from initial render.
4. Set a limit → click Clear → verify no over-limit classes exist, `#budget-limit-input` is blank.
5. Block `localStorage` (private window on Safari) → set a limit → verify in-memory session behaviour and existing `#storage-warning` banner.
6. Add a transaction whose individual amount exceeds the limit but whose inclusion keeps the total under the limit → verify only the row (not the balance) is highlighted.
7. Run in Chrome, Firefox, Edge, and Safari (Requirement 5.4).

### Accessibility check

Verify that the `.over-limit` warning color applied to `#balance-display` and transaction rows meets WCAG 2.1 AA contrast ratio (4.5:1 for normal text, 3:1 for large/bold text) against both light and dark backgrounds. Use a contrast checker tool on the CSS variable values defined for each theme. Full WCAG compliance requires manual testing with assistive technologies.
