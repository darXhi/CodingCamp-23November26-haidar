# Implementation Plan: Sort Transactions

## Overview

Add user-controlled ordering to the transaction list of the Expenses & Budget Visualizer. All changes go into the three existing files — a `<select>` sort dropdown in `index.html`, four new functions plus two modified functions inside the existing IIFE in `js/app.js`, and sort-control styles in `css/style.css`. The active sort order is persisted in `localStorage` under the key `expenses_sort_order` (default `createdAt-desc`), and sorting always operates on a shallow copy so the stored `expenses_transactions` array is never reordered.

## Tasks

- [x] 1. Add the sort control markup and constants
  - [x] 1.1 Add the Sort_Control dropdown to `index.html`
    - Insert a `.sort-control-wrapper` div inside `.list-section`, between the `<h2>` heading and the `<ul id="transaction-list">`, containing a `<label for="sort-order">Sort by</label>` and a `<select id="sort-order">` with exactly four options: "Most Recent" (`createdAt-desc`), "Amount: High to Low" (`amount-desc`), "Amount: Low to High" (`amount-asc`), "Category: A–Z" (`category-asc`)
    - Add `aria-label="Sort transactions by"` to the `<select>` for redundant screen-reader context
    - _Requirements: 1.1, 1.2_
  - [x] 1.2 Define sort constants in `js/app.js`
    - Add `SORT_KEY = 'expenses_sort_order'`, `SORT_MODES = ['createdAt-desc', 'amount-desc', 'amount-asc', 'category-asc']`, and `DEFAULT_SORT = 'createdAt-desc'` to the constants section of the IIFE
    - _Requirements: 3.3_

- [x] 2. Implement sort persistence helpers
  - [x] 2.1 Implement `getSavedSortOrder()` in `js/app.js`
    - Read `localStorage.getItem(SORT_KEY)` inside a `try/catch`
    - Validate the value against `SORT_MODES` with `indexOf`; return the stored value if valid, otherwise return `DEFAULT_SORT` (covers absent key, unrecognized value, and localStorage-unavailable cases)
    - Never write a corrective value on fallback
    - _Requirements: 3.2, 3.3, 3.4_
  - [x] 2.2 Implement `saveSortOrder(mode)` in `js/app.js`
    - Write `mode` to `localStorage` under `SORT_KEY` inside a `try/catch` that silently swallows storage errors (same pattern as `saveTheme`)
    - _Requirements: 3.1, 3.4_
  - [ ]* 2.3 Write property test for persistence round-trip with fallback
    - **Property 3: Sort preference persistence round-trip with default fallback**
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4**

- [x] 3. Implement the pure sort function
  - [x] 3.1 Implement `sortTransactions(txs, mode)` in `js/app.js`
    - Return `txs.slice().sort(comparator)` — a sorted shallow copy, never mutating the input
    - `createdAt-desc`: primary key `createdAt` descending
    - `amount-desc`: primary key `amount` descending, tie-breaker `createdAt` descending
    - `amount-asc`: primary key `amount` ascending, tie-breaker `createdAt` descending
    - `category-asc`: primary key `category` ascending via `a.category.localeCompare(b.category)`, tie-breaker `createdAt` descending
    - Handle `mode` values not in `SORT_MODES` by falling back to the `createdAt-desc` comparator
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 4.2_
  - [ ]* 3.2 Write property test for ordering correctness per mode
    - **Property 1: Ordering correctness per mode**
    - **Validates: Requirements 2.2, 2.3, 2.4, 2.5**
  - [ ]* 3.3 Write property test for non-mutation of input and stored data
    - **Property 4: Sorting never mutates stored or input data**
    - **Validates: Requirements 4.1, 4.2**

- [ ] 4. Wire sorting into the render pipeline
  - [ ] 4.1 Update `renderAll()` in `js/app.js`
    - After `getTransactions()`, compute `var mode = getSavedSortOrder()` and pass `sortTransactions(txs, mode)` to `renderList`
    - Continue passing the raw unsorted `txs` to `renderBalance` and `renderChart` (sort order is irrelevant to totals)
    - _Requirements: 2.1, 2.6, 2.7, 4.2_
  - [ ] 4.2 Remove the internal sort from `renderList(txs)` in `js/app.js`
    - Delete the hardcoded `txs.slice().sort(...)` block; render the received pre-sorted array as-is (empty-state handling unchanged)
    - _Requirements: 2.1, 4.2_
  - [ ]* 4.3 Write property test for render pipeline applying active sort order
    - **Property 2: Render pipeline always applies the active sort order**
    - **Validates: Requirements 2.6, 2.7, 1.3_

- [ ] 5. Implement the change handler and init wiring
  - [ ] 5.1 Implement `onSortChange(e)` in `js/app.js`
    - Read `e.target.value`, call `saveSortOrder(value)` first, then call `renderAll()` (write-then-render keeps the control and list in sync via the single `localStorage` code path)
    - _Requirements: 2.1, 3.1_
  - [ ] 5.2 Wire the sort control in `init()` in `js/app.js`
    - Query `#sort-order` with a null guard; when present, set `sortSelect.value = getSavedSortOrder()` to sync the control with the persisted preference and attach `addEventListener('change', onSortChange)`
    - _Requirements: 1.3, 3.2_
  - [ ]* 5.3 Write unit tests for `onSortChange` and init sync
    - Verify `onSortChange` persists the selected value then re-renders; verify `init` sets the select to the persisted order on load and no-ops gracefully when `#sort-order` is absent
    - _Requirements: 1.3, 2.1, 3.2_

- [ ] 6. Add sort control styles
  - [ ] 6.1 Append sort control styles to `css/style.css`
    - Style `.sort-control-wrapper` (flex row, gap, bottom margin), the label (uses `var(--color-text-secondary)`), and `#sort-order` (padding, border, radius, focus ring via `var(--color-accent)` / `var(--focus-ring)`, hover border) per the design's CSS block
    - Rely on existing CSS custom properties so both light and dark themes work with no extra rules
    - _Requirements: 1.4, 5.3_

- [ ] 7. Checkpoint — Verify sort feature works end-to-end
  - Ensure all tests pass, ask the user if questions arise.
  - Verify: selecting each of the four options reorders the list immediately without reload; a new transaction added while a non-default sort is active appears in the correct position; deleting a transaction keeps the active sort; reload restores the last-selected sort; the stored `expenses_transactions` JSON is unchanged by sorting.

- [ ] 8. Final checkpoint — Data integrity and fallback verification
  - Ensure all tests pass, ask the user if questions arise.
  - Verify: with an empty transaction list the sort control remains visible and operable; with `expenses_sort_order` manually corrupted to an invalid string the app defaults to Most Recent with no error; in a private/incognito window the sort control defaults to Most Recent and the app stays functional; the control renders correctly in light and dark themes.

## Notes

- Tasks marked with `*` are optional tests and can be skipped for faster MVP (no test setup exists in this project; property tests reference the fast-check outlines in design.md)
- Each task references specific requirements for traceability
- All changes are confined to the three existing files — no new files, no build step (`file://` URL, plain ES5-style JS in the IIFE)
- Sorting operates on a shallow copy only; `expenses_transactions` in `localStorage` is never reordered (Requirement 4)
- Checkpoints 7 and 8 include manual browser verification steps from the design's integration smoke-test list

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "2.2", "3.1"] },
    { "id": 2, "tasks": ["2.3", "3.2", "3.3"] },
    { "id": 3, "tasks": ["4.1", "4.2"] },
    { "id": 4, "tasks": ["4.3", "5.1", "5.2"] },
    { "id": 5, "tasks": ["5.3", "6.1"] },
    { "id": 6, "tasks": ["7"] },
    { "id": 7, "tasks": ["8"] }
  ]
}
```
