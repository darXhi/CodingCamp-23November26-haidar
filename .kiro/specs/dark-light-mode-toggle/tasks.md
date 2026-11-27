# Implementation Plan: Dark/Light Mode Toggle

## Overview

Enhance the existing Expenses & Budget Visualizer single-page app with a persistent, accessible dark/light mode toggle. All changes go into the three existing files (`index.html`, `css/style.css`, `js/app.js`). The implementation follows four ordered steps: (1) refactor existing CSS colors into custom properties, (2) add the dark-theme palette and toggle button styles, (3) implement the Theme_Manager JavaScript functions, and (4) wire everything together — FOUC-prevention script, toggle button markup, and `init()` integration.

## Tasks

- [x] 1. Refactor existing CSS colors into custom properties on `:root`
  - In `css/style.css`, declare a `:root {}` block at the top of the file containing all light-theme values from the CSS variable catalog in the design (e.g. `--color-bg`, `--color-surface`, `--color-text-primary`, `--color-accent`, etc.)
  - Replace every hard-coded color hex/rgba value in the existing rules (body background, header, form-section, list-section, chart-section, inputs, buttons, balance display, transaction rows, delete buttons, storage-warning, form-error, scrollbar) with the corresponding `var(--color-*)` reference
  - Do not change any visual appearance — this is a pure refactor; the light theme must look identical before and after
  - _Requirements: 2.3, 2.5, 6.2_

- [x] 2. Add dark-theme palette and toggle button styles to `css/style.css`
  - [x] 2.1 Add the `[data-theme="dark"]` override block immediately after the `:root` block, containing all dark-palette values from the CSS variable catalog in the design
    - _Requirements: 2.1, 2.3, 2.4, 6.2_

  - [x] 2.2 Add `.theme-toggle` button styles using `var(--color-toggle-*)` variables so the button is visually styled in both themes
    - Include hover, focus, and active states
    - _Requirements: 1.1, 2.6, 6.2_

  - [ ]* 2.3 Write property test for CSS variable completeness (Property 1)
    - **Property 1: `applyTheme` sets the correct `data-theme` attribute**
    - Verify that setting `data-theme="dark"` on `<html>` causes all `var(--color-*)` references to resolve to the dark values, and removing it restores the light values
    - **Validates: Requirements 2.1, 2.3**

- [x] 3. Implement Theme_Manager functions in `js/app.js`
  - [x] 3.1 Add the `THEME_KEY` constant (`'expenses_theme'`) inside the IIFE alongside `STORAGE_KEY`
    - _Requirements: 3.1, 6.3, 6.4_

  - [x] 3.2 Implement `getSavedTheme()` — reads `THEME_KEY` from `localStorage`, returns `'dark'` only when the stored value is exactly `'dark'`, otherwise returns `'light'`; wraps the read in `try/catch` and returns `'light'` on error
    - _Requirements: 3.2, 3.3, 3.4_

  - [ ]* 3.3 Write property test for `getSavedTheme` (Properties 5 and 6)
    - **Property 5: Default theme when storage is empty**
    - **Property 6: Graceful degradation when localStorage is unavailable**
    - Use `fc.constantFrom('light', 'dark')` for valid values and a filtered `fc.string()` for unrecognized values
    - **Validates: Requirements 3.3, 3.4**

  - [x] 3.4 Implement `saveTheme(theme)` — writes the given theme string to `localStorage` under `THEME_KEY`; wraps the write in `try/catch` and silently swallows errors (no extra UI)
    - _Requirements: 3.1, 3.4_

  - [ ]* 3.5 Write property test for `saveTheme` / `getSavedTheme` round-trip (Property 3)
    - **Property 3: `saveTheme` / `getSavedTheme` round-trip**
    - For any theme in `{'light', 'dark'}`: `saveTheme(theme)` then `getSavedTheme()` must return the same value
    - **Validates: Requirements 3.1, 3.2**

  - [x] 3.6 Implement `applyTheme(theme)` — sets `data-theme="dark"` on `document.documentElement` when `theme === 'dark'`, removes the attribute otherwise; updates the toggle button's `aria-label` (e.g., "Switch to Light Mode" / "Switch to Dark Mode") and `aria-pressed` (`"true"` / `"false"`); uses a null-guard for the button element so unit tests without the full DOM don't throw
    - _Requirements: 1.5, 1.6, 2.1, 2.2, 2.3_

  - [ ]* 3.7 Write property tests for `applyTheme` (Properties 1 and 2)
    - **Property 1: `applyTheme` sets the correct `data-theme` attribute**
    - **Property 2: Toggle button ARIA state reflects active theme**
    - For any theme in `{'light', 'dark'}`: verify `data-theme` attribute and button `aria-pressed` / `aria-label` are set correctly after calling `applyTheme`
    - **Validates: Requirements 1.5, 1.6, 2.1, 2.3**

  - [x] 3.8 Implement `toggleTheme()` — reads the current theme from `document.documentElement.getAttribute('data-theme')` (falling back to `'light'`), derives the opposite, calls `saveTheme(next)` then `applyTheme(next)`
    - _Requirements: 1.3, 3.1_

  - [ ]* 3.9 Write property test for `toggleTheme` (Property 4)
    - **Property 4: `toggleTheme` inverts the active theme**
    - For any starting theme: one call to `toggleTheme()` produces the opposite; two calls restore the original
    - **Validates: Requirements 1.3**

- [ ] 4. Checkpoint — Ensure all Theme_Manager logic is correct
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Add toggle button markup and FOUC-prevention script to `index.html`
  - [x] 5.1 Add the inline FOUC-prevention `<script>` block in `<head>` immediately after the `<link rel="stylesheet">` tag
    - The script reads `localStorage.getItem('expenses_theme')` and sets `data-theme="dark"` on `document.documentElement` if the value is `'dark'`; wraps the whole thing in a self-invoking function with `try/catch`
    - The snippet must have no dependency on `js/app.js`
    - _Requirements: 4.1, 4.2, 4.3_

  - [x] 5.2 Add the toggle `<button>` as the last child of `<header>`, after `#balance-display`
    - Attributes: `id="theme-toggle"`, `class="theme-toggle"`, `type="button"`, `aria-label="Switch to Dark Mode"`, `aria-pressed="false"`
    - Initial visible label: `🌙 Dark Mode`
    - _Requirements: 1.1, 1.2, 1.4, 1.5, 1.6_

- [x] 6. Wire Theme_Manager into `init()` and attach the click listener in `js/app.js`
  - Inside the existing `init()` function, after the existing DOM setup: call `getSavedTheme()`, pass the result to `applyTheme()`, then call `document.getElementById('theme-toggle').addEventListener('click', toggleTheme)`
  - Use a null-guard on the button in case the element is absent
  - _Requirements: 1.3, 3.2, 6.5_

- [ ] 7. Final checkpoint — Ensure all tests pass and integration is complete
  - Verify: clicking the toggle switches themes, reloading preserves the theme (no FOUC), and all ARIA attributes update correctly on each toggle activation.
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Task 1 is a pure CSS refactor — no visual change expected; verify by eye before continuing to task 2
- The design specifies JavaScript (no build step); use Vitest + jsdom + fast-check for optional property tests if the user chooses to run them
- All 6 correctness properties from the design are covered by optional sub-tasks 2.3, 3.3, 3.5, 3.7, 3.9
- Each task references specific requirements for traceability
- Property tests require a minimum of 100 iterations as specified in the design's testing strategy

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["2.3"] },
    { "id": 3, "tasks": ["3.1"] },
    { "id": 4, "tasks": ["3.2", "3.4"] },
    { "id": 5, "tasks": ["3.3", "3.5", "3.6"] },
    { "id": 6, "tasks": ["3.7", "3.8"] },
    { "id": 7, "tasks": ["3.9"] },
    { "id": 8, "tasks": ["4"] },
    { "id": 9, "tasks": ["5.1", "5.2"] },
    { "id": 10, "tasks": ["6"] },
    { "id": 11, "tasks": ["7"] }
  ]
}
```
