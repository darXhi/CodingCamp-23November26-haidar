# Implementation Plan: Expenses & Budget Visualizer

## Overview

Implement a fully client-side single-page expense tracker using HTML, CSS, and vanilla JavaScript. The app uses Chart.js (CDN) for pie chart visualization and `localStorage` for data persistence. All logic lives in a single IIFE inside `js/app.js`. The implementation proceeds from project scaffolding through data layer, rendering, event wiring, and finally error handling and polish.

## Tasks

- [x] 1. Scaffold project structure and HTML skeleton
  - Create `index.html` at the workspace root with the full page structure
  - Include a `<script>` tag loading Chart.js from CDN before `js/app.js`
  - Add DOM elements: `#balance-display`, `#expense-form`, `#form-error`, `#transaction-list`, `#empty-message`, `#spending-chart` (canvas), `#storage-warning`
  - Add a `<link>` tag pointing to `css/style.css`
  - Create empty placeholder files `css/style.css` and `js/app.js`
  - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 2. Implement CSS styling
  - [x] 2.1 Write base layout and typography styles in `css/style.css`
    - Set page font, background, max-width centered layout
    - Style the balance display with prominent heading treatment
    - Style the input form with label/input alignment and submit button
    - _Requirements: 7.3, 7.4_
  - [x] 2.2 Style transaction list and empty state
    - Style each transaction row to show name, amount, category, and delete button
    - Style the scrollable list container with a fixed max-height and `overflow-y: auto`
    - Style the empty-state and storage-warning messages
    - _Requirements: 2.3, 2.5, 5.4_
  - [x] 2.3 Style chart container and error/validation messages
    - Constrain the chart canvas area
    - Style `#form-error` as a visible inline error block
    - Style `#storage-warning` as a persistent banner
    - _Requirements: 4.4, 1.4, 5.4_

- [x] 3. Implement the Storage module in `js/app.js`
  - Start the IIFE wrapper in `js/app.js`
  - Define `STORAGE_KEY`, `CATEGORIES`, and `CATEGORY_COLORS` constants
  - Implement `getTransactions()` — reads and JSON-parses from `localStorage`; returns `[]` on error or missing key
  - Implement `saveTransactions(txs)` — JSON-stringifies and writes the full array to `localStorage`
  - Implement `addTransaction(tx)` — appends new transaction object via `getTransactions` + `saveTransactions`
  - Implement `deleteTransaction(id)` — filters out transaction by `id` and calls `saveTransactions`
  - Transaction object shape: `{ id, name, amount, category, createdAt }`
  - _Requirements: 1.2, 2.4, 5.1, 5.2, 5.3, 5.4_

- [x] 4. Implement form validation
  - [x] 4.1 Implement `validateForm(fields)` in `js/app.js`
    - Accept `{name, amount, category}`
    - Trim and check name is non-empty
    - Check `parseFloat(amount) > 0 && isFinite(amount)`
    - Check category is one of `CATEGORIES`
    - Return `{ valid: boolean, errors: string[] }` with a descriptive error per failing field
    - _Requirements: 1.3, 1.4_
  - [ ]* 4.2 Write property test for `validateForm` — whitespace-only names (Property 4)
    - **Property 4: Validator rejects whitespace-only names**
    - **Validates: Requirements 1.3, 1.4**
  - [ ]* 4.3 Write property test for `validateForm` — non-positive amounts (Property 5)
    - **Property 5: Validator rejects non-positive amounts**
    - **Validates: Requirements 1.3, 1.4**

- [x] 5. Implement renderer functions
  - [x] 5.1 Implement `renderBalance(txs)` in `js/app.js`
    - Sum all `amount` fields in `txs`
    - Format result as currency with two decimal places (e.g., `$1,234.56`) using `Intl.NumberFormat`
    - Write formatted string to `#balance-display`; show `$0.00` when `txs` is empty
    - _Requirements: 3.1, 3.4, 3.5_
  - [ ]* 5.2 Write property test for `renderBalance` — balance equals sum of amounts (Property 2)
    - **Property 2: Balance equals sum of all transaction amounts**
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**
  - [x] 5.3 Implement `renderList(txs)` in `js/app.js`
    - Sort `txs` by `createdAt` descending (most recent first)
    - For each transaction, generate a list row showing name, formatted amount, category, and a delete button with `data-id` attribute
    - Inject the HTML into `#transaction-list`; show `#empty-message` when `txs` is empty, hide it otherwise
    - _Requirements: 2.1, 2.2, 2.3, 2.5_
  - [ ]* 5.4 Write property test for transaction list ordering invariant (Property 6)
    - **Property 6: Transaction list ordering invariant**
    - **Validates: Requirements 2.1**
  - [x] 5.5 Implement `renderChart(txs)` in `js/app.js`
    - Aggregate `amount` by category using `CATEGORIES` order
    - Update `chart.data.datasets[0].data` with the three category totals
    - Call `chart.update()`; show placeholder text when `txs` is empty
    - _Requirements: 4.1, 4.2, 4.3, 4.4_
  - [ ]* 5.6 Write property test for chart category aggregation invariant (Property 7)
    - **Property 7: Chart category aggregation invariant**
    - **Validates: Requirements 4.1, 4.2, 4.3**
  - [x] 5.7 Implement `renderAll()` in `js/app.js`
    - Call `getTransactions()`, then pass the result to `renderBalance`, `renderList`, and `renderChart` in sequence
    - _Requirements: 3.2, 3.3, 4.2, 4.3_

- [ ] 6. Checkpoint — Verify rendering pipeline works end-to-end
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implement event handlers and initialization
  - [x] 7.1 Implement `onFormSubmit(e)` in `js/app.js`
    - Call `e.preventDefault()`
    - Read values from the three form fields
    - Call `validateForm`; if invalid, populate `#form-error` and return early (do not create transaction)
    - If valid, clear `#form-error`, build a transaction object with `id` (`Date.now() + '-' + random`), call `addTransaction`, call `renderAll`, and reset the form
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 5.1_
  - [x] 7.2 Implement `onDeleteClick(e)` in `js/app.js`
    - Use event delegation on `#transaction-list` listening for clicks on `[data-id]` elements
    - Extract `data-id`, call `deleteTransaction(id)`, then `renderAll()`
    - _Requirements: 2.4, 5.2_
  - [ ]* 7.3 Write property test for transaction storage round-trip (Property 1)
    - **Property 1: Transaction storage round-trip**
    - **Validates: Requirements 1.2, 5.1**
  - [ ]* 7.4 Write property test for deletion removes exactly one transaction (Property 3)
    - **Property 3: Deletion removes exactly one transaction**
    - **Validates: Requirements 2.4, 5.2**

- [x] 8. Implement `init()` and Chart.js integration
  - [x] 8.1 Initialize the Chart.js pie chart instance in `init()`
    - Check `window.Chart` exists; if not, inject a fallback message into the canvas container
    - Create `new Chart(canvas, { type: 'pie', ... })` with `CATEGORIES` labels, `CATEGORY_COLORS` values, and an empty data array
    - Store the instance in a module-level variable for reuse by `renderChart`
    - _Requirements: 4.1, 4.4, 4.5, 4.6, 6.4_
  - [x] 8.2 Complete `init()` with event wiring and localStorage error handling
    - Attach `onFormSubmit` to `#expense-form` submit event
    - Attach `onDeleteClick` to `#transaction-list` click event
    - Wrap `getTransactions()` in `try/catch`; on error show `#storage-warning` and initialize with empty array
    - Call `renderAll()` to populate UI on first load
    - Attach `init` to `DOMContentLoaded`
    - _Requirements: 5.3, 5.4, 7.1_

- [ ] 9. Final checkpoint — Full integration and browser compatibility
  - Ensure all tests pass, ask the user if questions arise.
  - Open `index.html` directly in Chrome, Firefox, Edge, and Safari (file:// URL) and verify: add transaction → list/balance/chart update; delete transaction → all surfaces update; reload → data restored; invalid form → inline errors shown; empty state → $0.00 and chart placeholder displayed.
  - _Requirements: 6.5, 7.1, 7.2_

## Notes

- Tasks marked with `*` are optional property-based tests and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at logical integration boundaries
- Property tests use fast-check and reference the properties defined in design.md
- The app opens as a plain `file://` URL — no dev server needed; avoid ES module syntax in `js/app.js`

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "3"] },
    { "id": 2, "tasks": ["4.1"] },
    { "id": 3, "tasks": ["4.2", "4.3", "5.1", "5.3"] },
    { "id": 4, "tasks": ["5.2", "5.4", "5.5"] },
    { "id": 5, "tasks": ["5.6", "5.7"] },
    { "id": 6, "tasks": ["6"] },
    { "id": 7, "tasks": ["7.1", "7.2"] },
    { "id": 8, "tasks": ["7.3", "7.4", "8.1"] },
    { "id": 9, "tasks": ["8.2"] },
    { "id": 10, "tasks": ["9"] }
  ]
}
```
