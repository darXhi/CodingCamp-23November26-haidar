# Design Document

## Overview

The Expenses & Budget Visualizer is a fully client-side single-page application (SPA) built with plain HTML, one CSS file, and one vanilla JavaScript file. There is no build step, no server, and no npm dependency — the only external dependency is Chart.js loaded from a CDN. All transaction data is persisted in the browser's `localStorage` API, so the app works as a standalone webpage or as a browser extension popup.

The design centers on a simple event-driven architecture: every user action (add transaction, delete transaction, page load) triggers a single "refresh" cycle that re-reads `localStorage` and re-renders all three output surfaces — the balance display, the transaction list, and the pie chart — in one synchronous pass. This keeps state management trivial and eliminates the possibility of the UI diverging from the stored data.

## Architecture

```mermaid
graph TD
    User["User (Browser)"]

    subgraph "Single HTML Page"
        HTML["index.html\n(structure + CDN script tags)"]
        CSS["css/style.css\n(all styling)"]
        JS["js/app.js\n(all logic)"]
    end

    CDN["Chart.js CDN\n(chart rendering)"]
    LS["localStorage\n(data persistence)"]

    User -->|"interact"| HTML
    HTML -->|"link"| CSS
    HTML -->|"script src"| JS
    HTML -->|"script src"| CDN
    JS -->|"read / write"| LS
    JS -->|"new Chart()"| CDN
```

### Key architectural decisions

**Single JS file, module pattern** — All logic lives in `js/app.js`. To keep the file organized without a build step the code is structured as an IIFE (immediately-invoked function expression) with clearly named inner functions grouped by responsibility. No ES modules are used because they require a server (CORS) when opened as a local file.

**Re-render on every mutation** — Rather than incrementally patching the DOM, every add/delete calls a single `renderAll()` function that re-reads `localStorage` and rebuilds the transaction list, recalculates the balance, and updates the chart. Given the small data size (personal expense tracker), this is simpler and more correct than maintaining a parallel in-memory state.

**Chart.js for pie chart** — Chart.js is loaded via CDN `<script>` tag. The chart instance is stored in a module-level variable so it can be `.update()`d on each render cycle rather than destroyed and recreated (which avoids flicker).

**localStorage as single source of truth** — The app never maintains a separate in-memory copy of transactions. Every read goes to `localStorage`. This means the displayed data always reflects what is actually stored, even after a manual edit in DevTools.

## Components and Interfaces

```mermaid
graph LR
    subgraph "index.html DOM"
        Form["#expense-form\n(Input_Form)"]
        Balance["#balance-display\n(Balance)"]
        List["#transaction-list\n(Transaction_List)"]
        ChartCanvas["#spending-chart\n(Chart canvas)"]
        ErrorMsg["#form-error\n(inline error)"]
        EmptyMsg["#empty-message\n(empty-state)"]
        StorageWarn["#storage-warning\n(localStorage error banner)"]
    end

    subgraph "js/app.js functions"
        Storage["Storage module\ngetTransactions()\nsaveTransactions()\naddTransaction()\ndeleteTransaction()"]
        Validator["Validator\nvalidateForm(fields)"]
        Renderer["Renderer\nrenderAll()\nrenderBalance(txs)\nrenderList(txs)\nrenderChart(txs)"]
        FormHandler["Form event handler\nonFormSubmit(e)"]
        ListHandler["List event handler\nonDeleteClick(e)"]
        Init["init()\n(called on DOMContentLoaded)"]
    end

    Form -->|"submit event"| FormHandler
    List -->|"click event (delegation)"| ListHandler
    FormHandler --> Validator
    FormHandler --> Storage
    FormHandler --> Renderer
    ListHandler --> Storage
    ListHandler --> Renderer
    Init --> Storage
    Init --> Renderer
    Renderer --> Balance
    Renderer --> List
    Renderer --> ChartCanvas
```

### Function responsibilities

| Function | Responsibility |
|---|---|
| `getTransactions()` | Read and JSON-parse the transactions array from `localStorage`. Returns `[]` on parse error or missing key. |
| `saveTransactions(txs)` | JSON-stringify and write the full transactions array to `localStorage`. |
| `addTransaction(tx)` | Append a new transaction object to the stored array via `getTransactions` + `saveTransactions`. |
| `deleteTransaction(id)` | Filter out the transaction with the matching `id` and call `saveTransactions`. |
| `validateForm(fields)` | Validate `{name, amount, category}` — returns `{valid: boolean, errors: string[]}`. |
| `renderAll()` | Orchestrates a full re-render: reads `localStorage`, then calls `renderBalance`, `renderList`, `renderChart`. |
| `renderBalance(txs)` | Sum all amounts and write formatted currency to `#balance-display`. |
| `renderList(txs)` | Build and inject HTML for the transaction list; show empty-state message when `txs` is empty. |
| `renderChart(txs)` | Aggregate amounts by category and call `chart.data = ...` + `chart.update()`. Show placeholder when empty. |
| `onFormSubmit(e)` | Prevent default, validate, show/clear errors, call `addTransaction` + `renderAll`, reset form. |
| `onDeleteClick(e)` | Use event delegation on `#transaction-list`; call `deleteTransaction` + `renderAll`. |
| `init()` | Attach event listeners, initialize the Chart.js instance, call `renderAll()`. Wrapped in `try/catch` for `localStorage` errors. |

## Data Models

### Transaction object (stored in localStorage)

```json
{
  "id": "1700000000000-4",
  "name": "Lunch at Warung",
  "amount": 35000,
  "category": "Food",
  "createdAt": 1700000000000
}
```

| Field | Type | Constraints |
|---|---|---|
| `id` | string | `Date.now() + '-' + Math.random().toString(36).slice(2,6)` — unique enough for client-side use |
| `name` | string | Non-empty, max 100 chars |
| `amount` | number | Positive float, stored in base units (e.g. IDR or USD, user-entered) |
| `category` | string | One of `"Food"`, `"Transport"`, `"Fun"` |
| `createdAt` | number | Unix timestamp ms — used for ordering (most recent first = highest timestamp first) |

### localStorage key schema

| Key | Value |
|---|---|
| `"expenses_transactions"` | JSON-serialized `Transaction[]` |

A single key stores the entire array. This keeps reads and writes atomic at the application level and avoids key enumeration complexity. The practical upper limit for `localStorage` is ~5 MB; a transaction object is roughly 100–150 bytes, so the app supports tens of thousands of transactions before hitting the limit.

### Category color mapping (constant)

```js
const CATEGORY_COLORS = {
  Food:      '#FF6384',
  Transport: '#36A2EB',
  Fun:       '#FFCE56',
};
const CATEGORIES = ['Food', 'Transport', 'Fun'];
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Transaction storage round-trip

*For any* valid transaction object (non-empty name, positive amount, valid category), writing it to `localStorage` via `addTransaction` and then reading back via `getTransactions` must return an array that contains an object with identical `name`, `amount`, and `category` fields.

**Validates: Requirements 1.2, 5.1**

### Property 2: Balance equals sum of all transaction amounts

*For any* array of transactions currently stored in `localStorage`, the value rendered by `renderBalance` must equal the arithmetic sum of all `amount` fields in that array, formatted as a currency string.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

### Property 3: Deletion removes exactly one transaction

*For any* non-empty array of transactions, deleting the transaction with a given `id` must result in an array whose length is exactly one less than before, and which contains no object with that `id`.

**Validates: Requirements 2.4, 5.2**

### Property 4: Validator rejects whitespace-only names

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines), passing it as the `name` field to `validateForm` must return `{valid: false}` and must not create a transaction.

**Validates: Requirements 1.3, 1.4**

### Property 5: Validator rejects non-positive amounts

*For any* numeric value that is zero or negative (or any non-numeric string), passing it as the `amount` field to `validateForm` must return `{valid: false}` and must not create a transaction.

**Validates: Requirements 1.3, 1.4**

### Property 6: Transaction list ordering invariant

*For any* sequence of transactions added in a known order, `renderList` must display them with the most recently added transaction at the top — that is, sorted by `createdAt` descending.

**Validates: Requirements 2.1**

### Property 7: Chart category aggregation invariant

*For any* array of transactions, the data array passed to the Chart.js instance must have exactly three entries (one per category), and the value for each category must equal the sum of `amount` for all transactions belonging to that category.

**Validates: Requirements 4.1, 4.2, 4.3**

## Error Handling

### Form validation errors

Inline error messages are rendered inside a `#form-error` `<div>`. The element is shown when `validateForm` returns errors and hidden (emptied) when submission succeeds or when the user modifies any field. This keeps the error visible until the user addresses it without blocking other interactions.

```
Validation rules:
- name: trimmed length > 0
- amount: parseFloat(value) > 0 && isFinite(value)
- category: value is one of CATEGORIES
```

### localStorage unavailability

`localStorage` can be unavailable in private/incognito mode on some browsers, or when storage quota is exceeded. The `init()` function wraps the initial `getTransactions()` call in a `try/catch`. If it throws, the app displays a persistent `#storage-warning` banner ("Your browser storage is unavailable — data won't be saved") and continues running in memory-only mode (transactions array held in a module-level variable for the session).

### JSON parse errors

`getTransactions()` wraps `JSON.parse` in a `try/catch`. On error it logs a `console.warn` and returns `[]`, which causes `renderAll()` to treat the state as empty. This prevents a corrupt `localStorage` entry from crashing the app (Requirement 5.4).

### Chart.js load failure

If the CDN is unreachable, `window.Chart` will be undefined. `init()` checks for this before calling `new Chart()` and shows a static fallback message inside the chart canvas area: "Chart unavailable — unable to load charting library."

## Testing Strategy

This feature is a pure client-side UI with no server, build tooling, or complex algorithmic transformations. The logic under test is primarily data transformation (validation, aggregation, formatting) and DOM mutation (render functions).

### Unit tests (example-based)

Use a test runner that can execute in a browser or a headless DOM environment (e.g., Vitest with jsdom, or plain Jest). Mock `localStorage` with a simple in-memory stub.

Recommended test cases:

| Area | Test cases |
|---|---|
| `validateForm` | Valid input passes; empty name fails; whitespace-only name fails; amount = 0 fails; amount < 0 fails; non-numeric amount fails; missing category fails |
| `getTransactions` / `saveTransactions` | Round-trip: save array, read back — same data; corrupted JSON returns `[]` |
| `renderBalance` | Empty array → `$0.00`; single transaction → correct currency; multiple transactions → correct sum |
| `addTransaction` | Appends to existing array; new transaction has all required fields |
| `deleteTransaction` | Removes correct item by id; array length decreases by 1; unknown id leaves array unchanged |
| `renderChart` aggregation | Two "Food" transactions sum correctly; zero transactions produce zero data for all categories |

### Property-based tests

Use [fast-check](https://github.com/dubzzz/fast-check) (browser-compatible, CDN-loadable for test harness, or via Vitest).

Each property test should run a minimum of **100 iterations**. Tag each test with a comment referencing the design property:

```js
// Feature: expenses-budget-visualizer, Property 1: Transaction storage round-trip
// Feature: expenses-budget-visualizer, Property 2: Balance equals sum of all transaction amounts
// Feature: expenses-budget-visualizer, Property 3: Deletion removes exactly one transaction
// Feature: expenses-budget-visualizer, Property 4: Validator rejects whitespace-only names
// Feature: expenses-budget-visualizer, Property 5: Validator rejects non-positive amounts
// Feature: expenses-budget-visualizer, Property 6: Transaction list ordering invariant
// Feature: expenses-budget-visualizer, Property 7: Chart category aggregation invariant
```

Generators needed:
- `arbTransaction` — arbitrary `{id, name, amount, category, createdAt}` with valid field ranges
- `arbTransactionArray` — array of 0–50 arbitrary transactions
- `arbWhitespaceString` — string of one or more whitespace characters
- `arbNonPositiveNumber` — number ≤ 0

### Integration / browser smoke tests

Manual or Playwright end-to-end:
1. Load `index.html` in each target browser (Chrome, Firefox, Edge, Safari).
2. Add a transaction and confirm it appears in the list, balance updates, and chart slice appears.
3. Delete the transaction and confirm balance returns to `$0.00` and chart shows placeholder.
4. Reload the page and confirm transaction list is empty (after delete) or restored (without delete).
5. Fill in the form with invalid data and confirm error messages appear without creating a transaction.
6. Test with `localStorage` blocked (private window on Safari) and confirm the warning banner appears.

### Accessibility check

Manually verify WCAG 2.1 AA color contrast for text elements against the chosen background colors using a contrast checker tool. Full WCAG validation requires manual testing with assistive technologies.
