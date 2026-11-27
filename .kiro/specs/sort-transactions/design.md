# Design Document

## Overview

The Sort Transactions feature adds user-controlled ordering to the Expenses & Budget Visualizer's transaction list. It is a pure enhancement — no new files are introduced, and no existing behavior is altered. The changes touch three existing files:

- **`index.html`** — a `<select id="sort-order">` dropdown is inserted above the `<ul id="transaction-list">`.
- **`js/app.js`** — four new functions (`getSavedSortOrder`, `saveSortOrder`, `sortTransactions`, `onSortChange`) are added to the IIFE; `renderAll` and `renderList` are updated to consume the active sort order.
- **`css/style.css`** — styles for the sort control are appended, using the existing CSS custom-property palette so they respond to both the light and dark themes automatically.

The sort order is kept in `localStorage` under the key `expenses_sort_order` and defaults to `createdAt-desc` when the key is absent or the stored value is unrecognized. Sorting always operates on a **shallow copy** of the transactions array; the stored array in `localStorage` is never reordered.

## Architecture

The sort feature slots into the existing event-driven re-render cycle without changing its shape. The only new side-effect is a `localStorage` read/write for the sort preference.

```mermaid
graph TD
    User["User (Browser)"]

    subgraph "Single HTML Page"
        SortSelect["#sort-order (new)"]
        List["#transaction-list"]
        Form["#expense-form"]
        HTML["index.html"]
        CSS["css/style.css"]
        JS["js/app.js (IIFE)"]
    end

    CDN["Chart.js CDN"]
    LS["localStorage\nexpenses_transactions\nexpenses_sort_order (new)\nexpenses_theme"]

    User -->|"change sort"| SortSelect
    User -->|"submit form"| Form
    SortSelect -->|"change event"| JS
    Form -->|"submit event"| JS
    JS -->|"read / write"| LS
    JS -->|"sort copy → renderList"| List
    JS -->|"new Chart()"| CDN
    HTML -->|"link"| CSS
    HTML -->|"script src"| JS
    HTML -->|"script src"| CDN
```

### Key architectural decisions

**Sort inside `renderAll`, before `renderList`** — `renderAll` reads the stored transactions, calls `sortTransactions(txs, getSavedSortOrder())` to produce a sorted copy, and passes that copy to `renderList`. `renderList` itself stops hardcoding the `createdAt-desc` sort it currently performs; it simply renders whatever array is handed to it in the given order. This keeps the sort logic in one place and makes `renderList` a pure "array → DOM" function.

**`sortTransactions` is a pure function** — it takes `(txs, mode)` and returns a new sorted array via `Array.prototype.slice().sort(...)`. The original array is never mutated. This is easy to test and matches Requirement 4.2.

**`onSortChange` persists then re-renders** — the `change` event listener writes to `localStorage` first, then calls `renderAll()`. Because `renderAll` reads the active sort order from `localStorage`, the write-then-read sequence is the single code path for both initial load and user interaction, eliminating any chance of the control and the list getting out of sync.

**Active sort state lives in `localStorage` only** — there is no additional module-level variable for the current sort order. `getSavedSortOrder()` is the authoritative read; it is called once per `renderAll` cycle. This matches the existing pattern for `getTransactions()` and keeps module state minimal.

## Components and Interfaces

```mermaid
graph LR
    subgraph "index.html DOM (new element)"
        SortControl["#sort-order\n<select>"]
    end

    subgraph "js/app.js new functions"
        GetSort["getSavedSortOrder()\n→ SortMode"]
        SaveSort["saveSortOrder(mode)"]
        SortFn["sortTransactions(txs, mode)\n→ Transaction[]"]
        OnChange["onSortChange(e)"]
    end

    subgraph "js/app.js modified functions"
        RenderAll["renderAll() — now calls sortTransactions"]
        RenderList["renderList(txs) — receives pre-sorted array"]
    end

    SortControl -->|"change event"| OnChange
    OnChange --> SaveSort
    OnChange --> RenderAll
    RenderAll --> GetSort
    RenderAll --> SortFn
    SortFn --> RenderList
```

### New function responsibilities

| Function | Signature | Responsibility |
|---|---|---|
| `getSavedSortOrder()` | `() → SortMode` | Read `expenses_sort_order` from `localStorage`. Returns `'createdAt-desc'` when the key is absent, the value is not one of the four valid modes, or `localStorage` throws. |
| `saveSortOrder(mode)` | `(SortMode) → void` | Write `mode` to `localStorage` under `expenses_sort_order`. Swallows any storage error silently (matches the pattern of `saveTheme`). |
| `sortTransactions(txs, mode)` | `(Transaction[], SortMode) → Transaction[]` | Return a sorted shallow copy of `txs` using the comparator for `mode`. Never mutates the input array. |
| `onSortChange(e)` | `(Event) → void` | Read `e.target.value`, call `saveSortOrder`, call `renderAll`. |

### Sort mode comparators

| Mode | Primary key | Secondary key |
|---|---|---|
| `createdAt-desc` | `createdAt` descending | — |
| `amount-desc` | `amount` descending | `createdAt` descending (tie-breaker) |
| `amount-asc` | `amount` ascending | `createdAt` descending (tie-breaker) |
| `category-asc` | `category` ascending (locale-aware) | `createdAt` descending |

For `category-asc` the primary sort uses `a.category.localeCompare(b.category)` to handle locale-correct alphabetical ordering. `createdAt-desc` is always the final tie-breaker for every mode — this preserves stable ordering for transactions that share the same sort key value.

### Modified function responsibilities

| Function | Change |
|---|---|
| `renderAll()` | Before calling `renderList`, reads sort mode via `getSavedSortOrder()` and replaces the raw `txs` with `sortTransactions(txs, mode)` for the `renderList` call. `renderBalance` and `renderChart` continue to receive the **unsorted** `txs` (sort order is irrelevant to totals). |
| `renderList(txs)` | Removes the hardcoded `createdAt-desc` sort it currently performs internally. Accepts a pre-sorted array and renders it as-is. |
| `init()` | After attaching existing listeners, also queries `#sort-order`, sets `select.value = getSavedSortOrder()` to sync the control with the persisted preference, and attaches the `change` listener via `onSortChange`. |

## Data Models

### New localStorage key

| Key | Value | Type |
|---|---|---|
| `expenses_sort_order` | One of `createdAt-desc`, `amount-desc`, `amount-asc`, `category-asc` | string |

The key is written on every sort-control change and read on every `renderAll` call. If the key is absent (first visit) or the stored value is not one of the four valid strings (e.g. a future value from a newer version, or manual DevTools corruption), `getSavedSortOrder` falls back to `'createdAt-desc'` and does not write a corrective value — the correction happens naturally the next time the user changes the sort order.

### Sort mode type

```js
// Pseudo-typedef (plain JS — no TypeScript)
// SortMode: 'createdAt-desc' | 'amount-desc' | 'amount-asc' | 'category-asc'
var SORT_MODES = ['createdAt-desc', 'amount-desc', 'amount-asc', 'category-asc'];
var SORT_KEY   = 'expenses_sort_order';
var DEFAULT_SORT = 'createdAt-desc';
```

### HTML markup addition to `index.html`

The sort control is added inside `.list-section`, between the `<h2>` heading and the `<ul>`:

```html
<div class="sort-control-wrapper">
  <label for="sort-order">Sort by</label>
  <select id="sort-order" aria-label="Sort transactions by">
    <option value="createdAt-desc">Most Recent</option>
    <option value="amount-desc">Amount: High to Low</option>
    <option value="amount-asc">Amount: Low to High</option>
    <option value="category-asc">Category: A–Z</option>
  </select>
</div>
```

### CSS additions to `css/style.css`

```css
/* Sort control wrapper — sits inside .list-section above the transaction list */
.sort-control-wrapper {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.sort-control-wrapper label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-text-secondary);
  white-space: nowrap;
}

#sort-order {
  flex: 0 1 auto;
  min-width: 11rem;
  padding: 0.4rem 0.65rem;
  font-size: 0.875rem;
  font-family: inherit;
  color: var(--color-text-primary);
  background-color: var(--color-surface-input);
  border: 1.5px solid var(--color-toggle-border);
  border-radius: 6px;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

#sort-order:focus,
#sort-order:focus-visible {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: 0 0 0 3px var(--focus-ring);
}

#sort-order:hover {
  border-color: var(--color-accent);
}
```

All values (`var(--color-text-primary)`, `var(--color-surface-input)`, `var(--color-accent)`, `var(--focus-ring)`, `var(--color-toggle-border)`) are already defined in both `:root` and `[data-theme="dark"]`, so the sort control inherits the full dark/light theme automatically with no extra CSS.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Ordering correctness per mode

*For any* array of transactions and any of the four sort modes, `sortTransactions(txs, mode)` must return an array that:
1. Contains exactly the same transaction objects as the input (same multiset — it is a permutation, not a filter).
2. Is ordered according to the mode's primary key in the specified direction.
3. For ties on the primary key, is ordered by `createdAt` descending.

Specifically: for `category-asc`, transactions with the same category value must appear in `createdAt` descending order among themselves.

**Validates: Requirements 2.2, 2.3, 2.4, 2.5**

### Property 2: Render pipeline always applies the active sort order

*For any* array of stored transactions and any active sort mode (set in `localStorage` before rendering), every call to `renderAll()` must pass a sorted copy of the transactions — equivalent to `sortTransactions(getTransactions(), getSavedSortOrder())` — to `renderList`. This must hold after a new transaction is added, after a transaction is deleted, and on initial page load.

**Validates: Requirements 2.6, 2.7, 1.3**

### Property 3: Sort preference persistence round-trip with default fallback

*For any* valid sort mode value, calling `saveSortOrder(mode)` followed by `getSavedSortOrder()` must return the same mode. For any string that is not one of the four valid mode values (including the absent-key case), `getSavedSortOrder()` must return `'createdAt-desc'` and must not throw.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

### Property 4: Sorting never mutates stored or input data

*For any* array of transactions and any sort mode, calling `sortTransactions(txs, mode)` must leave the input array `txs` referentially unchanged (same length, same elements, same order as before the call). Independently, the JSON stored in `localStorage` under `expenses_transactions` must remain byte-for-byte identical before and after any sort or render operation.

**Validates: Requirements 4.1, 4.2**

## Error Handling

### Invalid stored sort value

`getSavedSortOrder()` checks the retrieved value against the `SORT_MODES` array using `indexOf`. If the check fails (value not in the array, or `localStorage.getItem` returns `null`) it returns `DEFAULT_SORT` (`'createdAt-desc'`). No error is logged and no corrective write is made — the stored garbage value is silently ignored until the user picks a valid option.

```js
function getSavedSortOrder() {
  try {
    var stored = localStorage.getItem(SORT_KEY);
    return SORT_MODES.indexOf(stored) !== -1 ? stored : DEFAULT_SORT;
  } catch (e) {
    return DEFAULT_SORT;
  }
}
```

### localStorage unavailable

`saveSortOrder` and `getSavedSortOrder` both wrap `localStorage` calls in `try/catch`. If `localStorage` is unavailable (SecurityError in private/incognito mode) `getSavedSortOrder` returns `DEFAULT_SORT` and `saveSortOrder` silently swallows the error — the same pattern used by `saveTheme`. The sort control will still function for the current session using the in-memory value held in the select element.

### Missing `#sort-order` DOM element

`init()` guards the sort-control setup with a null check:

```js
var sortSelect = document.getElementById('sort-order');
if (sortSelect) {
  sortSelect.value = getSavedSortOrder();
  sortSelect.addEventListener('change', onSortChange);
}
```

If the element is missing (e.g. during unit tests that use a minimal DOM stub), the rest of `init` and `renderAll` continue to work normally — `renderAll` will use `getSavedSortOrder()` to retrieve the default and render accordingly.

### `renderList` receives an already-sorted array

Because `renderList` no longer sorts internally, it has no special error handling to add. If `sortTransactions` is somehow called with an empty array it returns `[]` and `renderList` renders the empty-state message as before.

## Testing Strategy

### Unit tests (example-based)

Use Vitest with jsdom (or Jest). Mock `localStorage` with an in-memory stub. These tests cover discrete scenarios and edge cases.

| Area | Test cases |
|---|---|
| `getSavedSortOrder` | Returns `'createdAt-desc'` when key absent; returns stored value for each of the four valid modes; returns `'createdAt-desc'` for unrecognized strings; returns `'createdAt-desc'` when `localStorage` throws. |
| `saveSortOrder` | Writes the correct value to `localStorage`; does not throw when `localStorage` throws. |
| `sortTransactions` — specific examples | Empty array returns `[]`; single-element array returns a copy with the same element; two transactions with the same category are ordered by `createdAt` desc for `category-asc` mode. |
| `renderList` | Renders pre-sorted array in the given order without re-sorting. |
| `renderAll` pipeline | After calling `renderAll`, the DOM list order matches `sortTransactions(storedTxs, activeMode)`. |
| `onSortChange` | Fires `saveSortOrder` with the selected value then calls `renderAll`; the `#sort-order` value persists after re-render. |
| `init` | Sets `select.value` to the persisted sort order on page load; gracefully no-ops when `#sort-order` is absent. |

### Property-based tests

Use [fast-check](https://github.com/dubzzz/fast-check) (compatible with Vitest via `import`).

Each property test must run a minimum of **100 iterations**. Tag each test with a comment referencing the design property:

```js
// Feature: sort-transactions, Property 1: Ordering correctness per mode
// Feature: sort-transactions, Property 2: Render pipeline always applies active sort order
// Feature: sort-transactions, Property 3: Sort preference persistence round-trip with default fallback
// Feature: sort-transactions, Property 4: Sorting never mutates stored or input data
```

**Generators needed:**

```js
// Arbitrary valid sort mode
const arbSortMode = fc.constantFrom('createdAt-desc', 'amount-desc', 'amount-asc', 'category-asc');

// Arbitrary transaction (all fields valid)
const arbTransaction = fc.record({
  id:        fc.hexaString({ minLength: 4, maxLength: 12 }),
  name:      fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
  amount:    fc.float({ min: 0.01, max: 1_000_000, noNaN: true }),
  category:  fc.constantFrom('Food', 'Transport', 'Fun'),
  createdAt: fc.integer({ min: 0, max: Date.now() + 1_000_000 }),
});

// Arbitrary array of 0–50 transactions
const arbTransactionArray = fc.array(arbTransaction, { maxLength: 50 });

// Arbitrary invalid sort mode string (not in SORT_MODES)
const arbInvalidMode = fc.string().filter(
  s => !['createdAt-desc', 'amount-desc', 'amount-asc', 'category-asc'].includes(s)
);
```

**Property test outlines:**

```js
// Property 1 — Ordering correctness per mode
test('sortTransactions returns a permutation ordered by mode', () => {
  fc.assert(fc.property(arbTransactionArray, arbSortMode, (txs, mode) => {
    const result = sortTransactions(txs, mode);
    // Same multiset
    expect(result).toHaveLength(txs.length);
    expect(new Set(result.map(t => t.id))).toEqual(new Set(txs.map(t => t.id)));
    // Correct order
    for (let i = 0; i < result.length - 1; i++) {
      // primary key: mode; secondary: createdAt desc — assert no violation
      assertOrderedCorrectly(result[i], result[i + 1], mode);
    }
  }), { numRuns: 100 });
});

// Property 2 — Render pipeline applies active sort order (integration-level)
// Test by calling renderAll() and comparing rendered DOM order against
// sortTransactions(getTransactions(), getSavedSortOrder()).

// Property 3 — Persistence round-trip + fallback
test('getSavedSortOrder round-trips valid modes and falls back on garbage', () => {
  fc.assert(fc.property(arbSortMode, (mode) => {
    saveSortOrder(mode);
    expect(getSavedSortOrder()).toBe(mode);
  }), { numRuns: 100 });

  fc.assert(fc.property(arbInvalidMode, (garbage) => {
    localStorage.setItem('expenses_sort_order', garbage);
    expect(getSavedSortOrder()).toBe('createdAt-desc');
  }), { numRuns: 100 });
});

// Property 4 — Non-mutation
test('sortTransactions never mutates the input array', () => {
  fc.assert(fc.property(arbTransactionArray, arbSortMode, (txs, mode) => {
    const snapshot = txs.map(t => ({ ...t }));
    sortTransactions(txs, mode);
    expect(txs).toEqual(snapshot);
  }), { numRuns: 100 });
});
```

### Integration / browser smoke tests

Manual or Playwright end-to-end:

1. Load `index.html` in Chrome, Firefox, Edge, and Safari.
2. Add several transactions across different categories and amounts.
3. Select each of the four sort options and verify the list reorders immediately without a page reload.
4. Reload the page and confirm the sort control shows the last-selected option and the list is ordered accordingly.
5. Delete all transactions; confirm the sort control is still visible and the empty-state message is shown.
6. Test in a private/incognito window; confirm the sort control defaults to "Most Recent" and the app remains functional.
7. Manually corrupt `expenses_sort_order` in DevTools to an invalid string; reload and confirm the list defaults to Most Recent order.

### Accessibility check

- The `<label for="sort-order">` associates the label with the control for screen readers.
- The `aria-label` on the `<select>` provides redundant context for contexts where the visible label is not read.
- Verify color contrast for the sort label and select text against the background in both themes using a contrast checker tool. Full WCAG 2.1 AA validation requires manual testing with assistive technologies.
