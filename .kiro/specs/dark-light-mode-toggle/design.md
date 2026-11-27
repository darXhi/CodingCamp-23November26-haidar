# Design Document

## Overview

The Dark/Light Mode Toggle is a purely client-side enhancement to the existing Expenses & Budget Visualizer single-page application. It introduces a persistent, accessible theme-switching button in the page header without adding any new files, build steps, or external dependencies.

The design follows the same no-frills principle as the base app: synchronous DOM attribute mutation drives all visual changes, `localStorage` is the sole persistence layer, and an inline `<script>` block in `<head>` eliminates flash of unstyled content (FOUC) on page load. All changes are confined to the three existing files — `index.html`, `css/style.css`, and `js/app.js`.

## Architecture

```mermaid
graph TD
    User["User (Browser)"]

    subgraph "index.html"
        HeadScript["Inline &lt;script&gt; in &lt;head&gt;\n(FOUC prevention)"]
        ToggleBtn["&lt;button id='theme-toggle'&gt;\n(Toggle in &lt;header&gt;)"]
        HTML["Rest of DOM"]
    end

    subgraph "css/style.css"
        RootVars[":root { CSS variables — light palette }"]
        DarkVars["[data-theme='dark'] { CSS variable overrides — dark palette }"]
        ToggleCSS[".theme-toggle { button styles }"]
    end

    subgraph "js/app.js IIFE"
        THEME_KEY["THEME_KEY constant\n'expenses_theme'"]
        getSavedTheme["getSavedTheme()"]
        saveTheme["saveTheme(theme)"]
        applyTheme["applyTheme(theme)"]
        toggleTheme["toggleTheme()"]
        Init["init() — existing\n+ Theme_Manager setup"]
    end

    LS["localStorage\n'expenses_theme'"]

    User -->|"click toggle"| ToggleBtn
    ToggleBtn -->|"click event"| toggleTheme
    toggleTheme --> saveTheme
    toggleTheme --> applyTheme
    saveTheme --> LS
    getSavedTheme --> LS
    applyTheme -->|"setAttribute / removeAttribute\ndata-theme on &lt;html&gt;"| HTML
    applyTheme -->|"updates aria-label\naria-pressed"| ToggleBtn
    HeadScript -->|"reads on load"| LS
    HeadScript -->|"sets data-theme\nbefore first paint"| HTML
    Init --> getSavedTheme
    Init --> applyTheme
    Init -->|"addEventListener('click')"| ToggleBtn
    HTML -->|"inherits"| RootVars
    HTML -->|"overrides when data-theme='dark'"| DarkVars
```

### Key architectural decisions

**`data-theme` on `<html>`, not `<body>`** — Setting the attribute on the root `<html>` element means every CSS selector in the page (including `<head>`-rendered content and any future additions) can respond to the theme without selector specificity issues. The cascade flows naturally from `:root` → `[data-theme="dark"]`.

**CSS custom properties for all theme-sensitive colors** — All colors are expressed as `var(--color-*)` references in component rules. The light values are declared on `:root`; dark overrides are consolidated in a single `[data-theme="dark"]` block near the top of `css/style.css`. This keeps the override surface minimal and auditable.

**`toggleTheme()` calls `saveTheme()` before `applyTheme()`** — Writing to `localStorage` first ensures the preference is durable even if `applyTheme()` somehow throws. The reverse order could leave the UI visually updated but the preference unsaved.

**Inline `<script>` placed immediately after the `<link rel="stylesheet">` tag** — The browser parses `<head>` top-to-bottom. Placing the theme script after the CSS link means: (1) the CSS file starts loading, (2) the inline script runs synchronously and sets `data-theme` on `<html>`, (3) the browser paints the page with the correct variables already in scope. This eliminates FOUC without any flash frame.

**Graceful localStorage degradation** — All `localStorage` calls inside `getSavedTheme()` and `saveTheme()` are wrapped in `try/catch`. Failure silently falls back to `"light"` with no extra error UI beyond the existing `#storage-warning` banner.

**No new files** — All additions go into the three existing files, keeping the project structure identical (Requirement 6.1–6.3).

## Components and Interfaces

```mermaid
graph LR
    subgraph "index.html DOM"
        Header["&lt;header&gt;"]
        ToggleBtn["&lt;button id='theme-toggle'\n  class='theme-toggle'\n  aria-label='Switch to Dark Mode'\n  aria-pressed='false'&gt;"]
        HtmlEl["&lt;html data-theme='dark'&gt;\n(or no attribute for light)"]
    end

    subgraph "js/app.js — Theme_Manager"
        getSavedTheme["getSavedTheme()\n→ 'light' | 'dark'"]
        saveTheme["saveTheme(theme)\nvoid"]
        applyTheme["applyTheme(theme)\nvoid — mutates DOM + button attrs"]
        toggleTheme["toggleTheme()\nvoid — reads current, flips, saves, applies"]
        init["init()\nexisting — calls getSavedTheme +\napplyTheme + attaches click listener"]
    end

    Header --> ToggleBtn
    ToggleBtn -->|"click"| toggleTheme
    toggleTheme --> saveTheme
    toggleTheme --> applyTheme
    applyTheme --> HtmlEl
    applyTheme --> ToggleBtn
    init --> getSavedTheme
    init --> applyTheme
```

### Theme_Manager function responsibilities

| Function | Signature | Responsibility |
|---|---|---|
| `getSavedTheme()` | `() → 'light' \| 'dark'` | Reads `"expenses_theme"` from `localStorage`. Returns `"light"` when the key is absent, the value is unrecognized, or storage is unavailable. Wraps access in `try/catch`. |
| `saveTheme(theme)` | `(string) → void` | Writes the given theme string to `localStorage` under `"expenses_theme"`. Silently swallows `SecurityError` / quota errors. |
| `applyTheme(theme)` | `(string) → void` | Sets or removes `data-theme="dark"` on `document.documentElement`. Updates the toggle button's `aria-label` and `aria-pressed` to reflect the now-active theme. |
| `toggleTheme()` | `() → void` | Reads the currently active theme from `document.documentElement.getAttribute('data-theme')` (falling back to `"light"`), derives the opposite, calls `saveTheme(next)`, then `applyTheme(next)`. |

### Toggle button markup (addition to `index.html`)

The toggle is added as the last child of `<header>`, after the existing `#balance-display` paragraph:

```html
<button
  id="theme-toggle"
  class="theme-toggle"
  type="button"
  aria-label="Switch to Dark Mode"
  aria-pressed="false"
>
  🌙 Dark Mode
</button>
```

`aria-label` and `aria-pressed` are kept in sync by `applyTheme()` on every theme change and on initial load.

### Inline FOUC-prevention script (addition to `index.html` `<head>`)

Placed immediately after the `<link rel="stylesheet">` tag:

```html
<script>
  (function () {
    try {
      if (localStorage.getItem('expenses_theme') === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
      }
    } catch (e) { /* localStorage unavailable — stay on light theme */ }
  })();
</script>
```

This snippet is intentionally minimal: it reads one key, sets one attribute if needed, and exits. It has no dependency on `js/app.js`.

## Data Models

### localStorage key schema (updated)

| Key | Value | Added by |
|---|---|---|
| `"expenses_transactions"` | JSON-serialized `Transaction[]` | Existing app |
| `"expenses_theme"` | `"light"` or `"dark"` | This feature |

The two keys are independent; reading or writing one never affects the other (Requirement 6.4).

### Theme state (in-DOM)

The active theme is encoded as a single HTML attribute on the root element:

| Condition | `<html>` attribute | Active palette |
|---|---|---|
| Light theme (default) | `data-theme` absent OR `data-theme="light"` | `:root` CSS variables |
| Dark theme | `data-theme="dark"` | `[data-theme="dark"]` CSS variable overrides |

There is no separate in-memory theme variable in `app.js`. `toggleTheme()` always reads the current state from `document.documentElement`, keeping the DOM as the single source of truth for the active theme.

### CSS variable catalog (`css/style.css`)

All theme-sensitive colors are expressed through the following custom properties. Light values are set on `:root`; dark overrides are set in `[data-theme="dark"]`.

| Variable | Light value | Dark value | Usage |
|---|---|---|---|
| `--color-bg` | `#f5f7fa` | `#0f1117` | `body` background |
| `--color-surface` | `#ffffff` | `#1a1d27` | Card/section backgrounds (`.form-section`, `.list-section`, `.chart-section`) |
| `--color-surface-input` | `#f5f7fa` | `#252836` | Input and select field background |
| `--color-border` | `#d8dde6` | `#2e3346` | Card borders, `<header>` bottom border, section heading bottom border |
| `--color-border-subtle` | `#e0e4ed` | `#252836` | Transaction row dividers, section `h2` underline |
| `--color-text-primary` | `#1a1a2e` | `#e8eaf6` | Body text, labels, headings, `h1`, transaction names |
| `--color-text-secondary` | `#5a6279` | `#9ea6c0` | `.balance-label`, secondary metadata |
| `--color-text-muted` | `#8993a8` | `#5a6279` | Placeholder text, empty-state message |
| `--color-accent` | `#0d47a1` | `#82aaff` | Balance figure, transaction amounts, primary button background, focus rings |
| `--color-accent-hover` | `#1565c0` | `#9fbaff` | Primary button hover state |
| `--color-accent-active` | `#0a3880` | `#6a94e8` | Primary button active/pressed state |
| `--color-category-bg` | `#f0f2f7` | `#252836` | Category badge background |
| `--color-delete-btn` | `#c0392b` | `#ff6b6b` | Delete button text, border, and hover fill |
| `--color-delete-btn-active` | `#962d22` | `#e05252` | Delete button active state |
| `--color-header-bg` | transparent | `#13161f` | Header background (transparent on light; slightly darker surface on dark) |
| `--color-toggle-bg` | `#e8edf5` | `#2e3346` | Theme toggle button background |
| `--color-toggle-text` | `#1a1a2e` | `#e8eaf6` | Theme toggle button text |
| `--color-toggle-border` | `#c4cad8` | `#3d4560` | Theme toggle button border |
| `--color-warning-bg` | `#fff3cd` | `#2d2500` | Storage warning banner background |
| `--color-warning-border` | `#f0a500` | `#c88000` | Storage warning banner top border |
| `--color-warning-text` | `#7a5c00` | `#f0c040` | Storage warning banner text |
| `--color-error-bg` | `#fff5f5` | `#2d1010` | Form error block background |
| `--color-error-border` | `#f5a0a0` | `#7a3030` | Form error block border |
| `--color-error-text` | `#921b1b` | `#ff9999` | Form error block text |
| `--color-scrollbar` | `#c4cad8` | `#2e3346` | Custom scrollbar thumb color |
| `--focus-ring` | `rgba(13,71,161,0.18)` | `rgba(130,170,255,0.25)` | Focus ring box-shadow |

#### Dark theme contrast verification (WCAG 2.1 AA targets)

| Foreground | Background | Approximate ratio | Passes AA (4.5:1 normal / 3:1 large)? |
|---|---|---|---|
| `#e8eaf6` text on `#0f1117` body | body bg | ~14:1 | ✅ |
| `#e8eaf6` text on `#1a1d27` surface | card bg | ~11:1 | ✅ |
| `#82aaff` accent on `#0f1117` body | body bg | ~5.8:1 | ✅ |
| `#82aaff` accent on `#1a1d27` surface | card bg | ~4.6:1 | ✅ |
| `#9ea6c0` secondary on `#0f1117` | body bg | ~6.5:1 | ✅ |
| `#ff9999` error text on `#2d1010` | error bg | ~5.5:1 | ✅ |
| `#f0c040` warning text on `#2d2500` | warning bg | ~7.1:1 | ✅ |

> Full WCAG validation requires manual testing with assistive technologies and expert accessibility review.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: `applyTheme` sets the correct `data-theme` attribute

*For any* theme value in `{"light", "dark"}`, after calling `applyTheme(theme)`, `document.documentElement.getAttribute('data-theme')` must equal `"dark"` when `theme === "dark"`, and must be `null` or `"light"` when `theme === "light"`.

**Validates: Requirements 2.1, 2.3**

### Property 2: Toggle button ARIA state reflects active theme

*For any* theme value in `{"light", "dark"}`, after calling `applyTheme(theme)`, the toggle button's `aria-pressed` attribute must equal `"true"` when `theme === "dark"` and `"false"` when `theme === "light"`, and its `aria-label` must reference switching to the opposite theme.

**Validates: Requirements 1.2, 1.5, 1.6**

### Property 3: `saveTheme` / `getSavedTheme` round-trip

*For any* theme value in `{"light", "dark"}`, calling `saveTheme(theme)` followed by `getSavedTheme()` must return the same theme value.

**Validates: Requirements 3.1, 3.2**

### Property 4: `toggleTheme` inverts the active theme

*For any* starting theme value (as encoded by `data-theme` on `<html>`), calling `toggleTheme()` once must result in the opposite theme being active, and calling `toggleTheme()` a second time must restore the original theme.

**Validates: Requirements 1.3**

### Property 5: Default theme when storage is empty

*For any* state where `localStorage` contains no value under `"expenses_theme"` (or the value is unrecognized), `getSavedTheme()` must return `"light"`.

**Validates: Requirements 3.3**

### Property 6: Graceful degradation when localStorage is unavailable

*For any* condition where `localStorage` access throws a `SecurityError` or similar exception, `getSavedTheme()` must return `"light"` without throwing, and `saveTheme()` must silently absorb the error without throwing.

**Validates: Requirements 3.4**

## Error Handling

### localStorage unavailability

`getSavedTheme()` and `saveTheme()` both wrap their `localStorage` calls in `try/catch`. On any storage error, `getSavedTheme()` returns `"light"` as the safe default, and `saveTheme()` logs a `console.warn` and returns without error. The app continues to function as a session-only light-theme experience. No additional UI error message is shown beyond the existing `#storage-warning` banner that the base app already manages (Requirement 3.4).

### Toggle button missing from DOM

`applyTheme()` looks up the toggle button with `document.getElementById('theme-toggle')`. If the element is absent (e.g., during unit tests or if the HTML is modified incorrectly), it skips the ARIA attribute updates but still applies `data-theme` to `<html>`. The function uses a null-guard: `if (btn) { ... }`.

### Unrecognized stored theme value

If `localStorage` contains a value other than `"light"` or `"dark"` under `"expenses_theme"` (e.g., from a third-party script or manual edit), `getSavedTheme()` treats it as absent and returns the `"light"` default.

## Testing Strategy

### Unit tests (example-based)

Use Vitest with jsdom (or Jest). Mock `localStorage` with a simple in-memory stub and mock `document.documentElement` to observe attribute changes.

Recommended test cases:

| Function | Test cases |
|---|---|
| `getSavedTheme` | Returns `"dark"` when stored; returns `"light"` when key absent; returns `"light"` when value is unrecognized; returns `"light"` when localStorage throws |
| `saveTheme` | Writes `"dark"` correctly; writes `"light"` correctly; swallows error when localStorage throws |
| `applyTheme("dark")` | Sets `data-theme="dark"` on `<html>`; sets `aria-pressed="true"` on toggle; sets `aria-label` referencing "Switch to Light Mode" |
| `applyTheme("light")` | Removes or sets `data-theme` to absence/`"light"` on `<html>`; sets `aria-pressed="false"`; sets `aria-label` referencing "Switch to Dark Mode" |
| `toggleTheme` | From light → produces dark; from dark → produces light; persists the new theme to storage |
| Integration | `init()` reads saved theme on load and calls `applyTheme`; Toggle click calls `toggleTheme` |

### Property-based tests

Use [fast-check](https://github.com/dubzzz/fast-check) via Vitest.

Each property test must run a minimum of **100 iterations**. Tag each test with a comment referencing the design property:

```js
// Feature: dark-light-mode-toggle, Property 1: applyTheme sets the correct data-theme attribute
// Feature: dark-light-mode-toggle, Property 2: Toggle button ARIA state reflects active theme
// Feature: dark-light-mode-toggle, Property 3: saveTheme / getSavedTheme round-trip
// Feature: dark-light-mode-toggle, Property 4: toggleTheme inverts the active theme
// Feature: dark-light-mode-toggle, Property 5: Default theme when storage is empty
// Feature: dark-light-mode-toggle, Property 6: Graceful degradation when localStorage is unavailable
```

Generators needed:
- `arbTheme` — `fc.constantFrom('light', 'dark')` — samples from the two valid theme values
- `arbInvalidThemeKey` — `fc.string()` filtered to exclude `"light"` and `"dark"` — exercises the unrecognized-value default

### Browser smoke tests

Manual or Playwright end-to-end:

1. Load `index.html` in Chrome, Firefox, Edge, and Safari.
2. Click the toggle — confirm UI switches to dark theme and button label/state update.
3. Reload the page — confirm dark theme is still active (no FOUC).
4. Click the toggle again — confirm return to light theme.
5. Clear `localStorage` and reload — confirm light theme is the default.
6. Open in a private/incognito window where storage may be blocked — confirm app loads in light theme with no extra error beyond the existing storage banner.
7. Verify visually that all text, backgrounds, borders, inputs, buttons, and chart section render correctly in both themes.

### Accessibility verification

- Confirm toggle button is reachable by Tab key and activatable by Enter/Space in all target browsers.
- Use a screen reader (VoiceOver on Safari/macOS, NVDA on Firefox/Windows) to verify that `aria-label` and `aria-pressed` changes are announced correctly on toggle activation.
- Verify dark theme contrast ratios with a contrast checker tool (e.g., WebAIM Contrast Checker) against the hex values in the CSS variable catalog above.
