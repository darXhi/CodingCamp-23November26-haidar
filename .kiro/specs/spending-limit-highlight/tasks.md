# Implementation Plan: Highlight Spending Over Limit

## Overview

Implement the opt-in budget-awareness layer across the three existing files (`index.html`, `css/style.css`, `js/app.js`). The work follows a bottom-up order: CSS variables and `.over-limit` styles first, then the HTML Limit_Input control, then the JS `Limit_Manager` module functions, then wiring `applyHighlights` into `renderAll`, and finally the `init` additions and UI event handlers. Each layer can be verified in isolation before the next one builds on it.

## Tasks

- [ ] 1. Add `.over-limit` styles and CSS custom properties to `css/style.css`
  - Add `--color-over-limit-text` and `--color-over-limit-bg` custom properties to the `:root` block (light theme values: e.g. `#b91c1c` text, `#fff1f1` background — confirm contrast ratio ≥ 4.5:1 against `#ffffff` before committing values).
  - Add matching overrides for the same two custom properties in the `[data-theme="dark"]` block so the highlight adapts to both themes.
  - Add a `.over-limit` rule that applies the warning colors to any element that receives the class:
    ```css
    .over-limit {
      color: var(--color-over-limit-text);
      background-color: var(--color-over-limit-bg);
    }
    ```
  - Add a `#limit-error` rule (collapsed when empty, styled like the existing `#form-error`) so the inline error message matches the app's existing error presentation.
  - Add a `.limit-control` layout rule that positions the label, input, two buttons, and error span in a compact row beneath `#balance-display`, reusing existing token sizes.
  - _Requirements: 2.1 (WCAG AA contrast), 5.1_

- [ ] 2. Add the Limit_Input control markup to `index.html`
  - Insert the following block inside `<header>`, immediately after `<p id="balance-display">`:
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
  - Confirm the four IDs match what `js/app.js` will query: `budget-limit-input`, `set-limit-btn`, `clear-limit-btn`, `limit-error`.
  - _Requirements: 1.1, 5.2_

- [ ] 3. Add the `LIMIT_KEY` constant and `Limit_Manager` storage functions inside the IIFE in `js/app.js`
  - [ ] 3.1 Implement `getSavedLimit()`, `saveLimit(value)`, and `clearLimit()`
    - Add `var LIMIT_KEY = 'expenses_budget_limit';` alongside the existing `STORAGE_KEY` and `THEME_KEY` constants.
    - Add a module-level `var _limitMemory = null;` for the in-memory fallback.
    - Implement `getSavedLimit()`: reads `localStorage.getItem(LIMIT_KEY)`, parses with `parseFloat`, returns the number only if `isFinite(n) && n > 0`, returns `null` otherwise; wraps the entire body in `try/catch` and reads from `_limitMemory` on failure.
    - Implement `saveLimit(value)`: calls `localStorage.setItem(LIMIT_KEY, String(value))`; on `SecurityError` or quota error writes to `_limitMemory` instead.
    - Implement `clearLimit()`: calls `localStorage.removeItem(LIMIT_KEY)` and sets `_limitMemory = null`; wraps in `try/catch`.
    - _Requirements: 1.2, 4.1, 4.3_

  - [ ]* 3.2 Write property test for limit persistence round-trip
    - **Property 1: Limit persistence round-trip**
    - For any valid positive finite number `v`, `saveLimit(v)` then `getSavedLimit()` must return `v`.
    - Use `arbPositiveFinite` generator from the design's Testing Strategy.
    - Tag comment: `// Feature: spending-limit-highlight, Property 1: Limit persistence round-trip`
    - _Requirements: 1.2, 1.5, 4.1_

- [ ] 4. Implement `validateLimit(value)` inside the IIFE in `js/app.js`
  - [ ] 4.1 Implement the `validateLimit(value)` function
    - Pure function; no storage access.
    - Returns `{ valid: false, error: 'Please enter a spending limit.' }` when `value` is `null`, `undefined`, or trims to `''`.
    - Returns `{ valid: false, error: 'Limit must be a positive number.' }` when `parseFloat(value)` is not a finite number greater than zero.
    - Returns `{ valid: true, error: '' }` on success.
    - _Requirements: 1.3_

  - [ ]* 4.2 Write property test for invalid limit input leaving stored limit unchanged
    - **Property 6: Invalid limit input leaves stored limit unchanged**
    - For any value from `arbInvalidLimitValue`, `validateLimit(value)` must return `{ valid: false }` with a non-empty error message.
    - Tag comment: `// Feature: spending-limit-highlight, Property 6: Invalid limit input leaves stored limit unchanged`
    - _Requirements: 1.3, 4.2_

- [ ] 5. Implement `applyHighlights(txs, limit)` inside the IIFE in `js/app.js`
  - [ ] 5.1 Implement the `applyHighlights(txs, limit)` function
    - Query `#balance-display` and `#transaction-list`; guard against `null` for both (safe in partial DOM environments).
    - **Null-limit early exit**: when `limit === null`, call `classList.remove('over-limit')` on `#balance-display` and on every `.transaction-item` row, then `return`.
    - **Balance highlighting**: compute `total = txs.reduce(...)` and call `balanceEl.classList.toggle('over-limit', total > limit)`.
    - **Per-row highlighting**: for each `.transaction-item`, read `data-id` from the child `[data-id]` button, find the matching `tx` in `txs`, call `row.classList.toggle('over-limit', tx.amount > limit)`. Skip rows where no matching transaction is found.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 3.4, 3.5_

  - [ ]* 5.2 Write property test for balance highlight biconditional
    - **Property 2: Balance highlight biconditional**
    - For any `arbTransactionArray` and `arbPositiveFinite` limit, after `applyHighlights(txs, limit)`, `#balance-display` has class `over-limit` iff `sum(amounts) > limit`.
    - Tag comment: `// Feature: spending-limit-highlight, Property 2: Balance highlight biconditional`
    - _Requirements: 2.1, 2.2, 2.4_

  - [ ]* 5.3 Write property test for row highlight biconditional
    - **Property 3: Row highlight biconditional (independent of total)**
    - For any `arbTransactionArray` and `arbPositiveFinite` limit, after `applyHighlights(txs, limit)`, each `.transaction-item` row has class `over-limit` iff its transaction's `amount > limit`.
    - Tag comment: `// Feature: spending-limit-highlight, Property 3: Row highlight biconditional`
    - _Requirements: 3.1, 3.2, 3.4, 3.5_

  - [ ]* 5.4 Write property test for null limit producing no highlighting
    - **Property 4: Null limit produces no highlighting**
    - For any `arbTransactionArray`, `applyHighlights(txs, null)` must leave neither `#balance-display` nor any `.transaction-item` with class `over-limit`.
    - Tag comment: `// Feature: spending-limit-highlight, Property 4: Null limit produces no highlighting`
    - _Requirements: 1.4, 2.3, 3.3, 4.2_

  - [ ]* 5.5 Write property test for clear limit removing all highlighting
    - **Property 5: Clear limit removes all highlighting**
    - For any previously saved limit and any `arbTransactionArray`, `clearLimit()` followed by `applyHighlights(txs, getSavedLimit())` must result in `getSavedLimit()` returning `null` and no element carrying `over-limit`.
    - Tag comment: `// Feature: spending-limit-highlight, Property 5: Clear limit removes all highlighting`
    - _Requirements: 1.4, 4.4_

- [ ] 6. Wire `applyHighlights` into `renderAll()` in `js/app.js`
  - Add `var limit = getSavedLimit();` inside `renderAll` immediately after `var txs = getTransactions();`.
  - Append `applyHighlights(txs, limit);` as the last call inside `renderAll`, after `renderChart(txs)`.
  - Confirm `renderAll` now has the signature:
    ```js
    function renderAll() {
      var txs   = getTransactions();
      var limit = getSavedLimit();
      renderBalance(txs);
      renderList(txs);
      renderChart(txs);
      applyHighlights(txs, limit);
    }
    ```
  - _Requirements: 2.4, 3.4, 3.5, 5.3_

- [ ] 7. Checkpoint — verify rendering pipeline
  - Ensure all existing tests (if present) still pass after wiring `renderAll`.
  - Manually open the app, add a transaction, and confirm no console errors; highlighting should not yet appear because no limit is set.
  - Ask the user if any questions arise before continuing.

- [ ] 8. Add `onSetLimit` and `onClearLimit` event handlers in `js/app.js`
  - Implement `onSetLimit()`:
    1. Read `document.getElementById('budget-limit-input').value`.
    2. Call `validateLimit(value)`; on failure write the error message to `#limit-error` and return early.
    3. On success clear `#limit-error`, call `saveLimit(parseFloat(value))`, call `renderAll()`.
  - Implement `onClearLimit()`:
    1. Call `clearLimit()`.
    2. Clear `#budget-limit-input` value and `#limit-error` text content.
    3. Call `renderAll()`.
  - _Requirements: 1.2, 1.3, 1.4, 3.5_

- [ ] 9. Extend `init()` in `js/app.js` to wire the Limit_Input control
  - After the existing `applyTheme(getSavedTheme())` block, add:
    1. Read `getSavedLimit()` and, if non-null, set `document.getElementById('budget-limit-input').value = limit;`.
    2. Attach `click` listener on `#set-limit-btn` → `onSetLimit`.
    3. Attach `click` listener on `#clear-limit-btn` → `onClearLimit`.
  - Replace the three individual render calls at the bottom of `init()` (`renderBalance`, `renderList`, `renderChart`) with a single `renderAll()` call so `applyHighlights` runs on initial load.
  - _Requirements: 1.5, 4.4_

- [ ] 10. Final checkpoint — end-to-end verification
  - Ensure all tests pass, ask the user if questions arise.
  - Manually verify these scenarios against the requirements:
    1. Set a valid limit → add a transaction above it → confirm row and balance highlight.
    2. Add a transaction below the limit → confirm no highlight on that row.
    3. Enter `"-10"` → click Set Limit → confirm `#limit-error` visible and stored limit unchanged.
    4. Click Clear → confirm all highlights removed, input blank.
    5. Set a limit → reload page → confirm `#budget-limit-input` pre-populated and highlights correct from first render.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP.
- Each task references specific requirements from `requirements.md` for traceability.
- Property tests use `fast-check` via Vitest as described in the design Testing Strategy; use the generators (`arbPositiveFinite`, `arbInvalidLimitValue`, `arbTransactionArray`) defined there.
- Tasks 3–9 all modify `js/app.js`. They are intentionally sequenced so each function depends only on artifacts established in earlier tasks — write them in order to avoid forward references inside the IIFE.
- The `.over-limit` CSS class is the single mechanism for all highlighting; JavaScript never sets inline styles or colors directly.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3.1", "4.1", "5.1"] },
    { "id": 2, "tasks": ["3.2", "4.2", "5.2", "5.3", "5.4", "5.5", "6"] },
    { "id": 3, "tasks": ["7"] },
    { "id": 4, "tasks": ["8"] },
    { "id": 5, "tasks": ["9"] },
    { "id": 6, "tasks": ["10"] }
  ]
}
```
