# Requirements Document

## Introduction

The Dark/Light Mode Toggle is an enhancement to the existing Expenses & Budget Visualizer single-page web application. It adds a persistent, accessible toggle control that lets users switch the entire UI between a light theme and a dark theme. The chosen theme is saved in the browser's `localStorage` so it survives page reloads. The theme is applied before the first paint so there is no flash of the wrong theme. The feature is delivered entirely within the existing single CSS file (`css/style.css`) and single JavaScript file (`js/app.js`) with no build step, no additional dependencies, and no backend.

## Glossary

- **App**: The Expenses & Budget Visualizer single-page web application.
- **Theme**: One of two named visual styles — `"light"` or `"dark"` — that govern the color palette of the entire App UI.
- **Toggle**: The interactive button element that switches the active Theme between `"light"` and `"dark"`.
- **Theme_Manager**: The JavaScript logic responsible for reading, applying, and persisting the active Theme.
- **Local_Storage**: The browser's built-in key-value persistence API (`window.localStorage`).
- **Dark_Theme**: The visual style characterized by dark background surfaces and light-colored text, applied by setting the `data-theme="dark"` attribute on the `<html>` element.
- **Light_Theme**: The visual style characterized by light background surfaces and dark-colored text, applied by the absence of the `data-theme` attribute or by setting `data-theme="light"` on the `<html>` element.
- **CSS_Variables**: CSS custom properties (e.g., `--color-bg`, `--color-text`) defined on `:root` and scoped under `[data-theme="dark"]` selectors in `css/style.css` that drive all theme-sensitive color values.
- **Preference_Key**: The `localStorage` key `"expenses_theme"` used to store the user's chosen Theme value.

## Requirements

### Requirement 1: Theme Toggle Control

**User Story:** As a user, I want a clearly visible toggle button on the page so that I can switch between dark and light themes at any time.

#### Acceptance Criteria

1. THE App SHALL render the Toggle as a single interactive button element that is visible in the page header at all times, regardless of scroll position.
2. THE Toggle SHALL display a text label or icon that indicates the Theme that will be activated when the Toggle is clicked (e.g., "Switch to Dark Mode" when the Light_Theme is active).
3. WHEN the user clicks the Toggle, THE Theme_Manager SHALL switch the active Theme from Light_Theme to Dark_Theme, or from Dark_Theme to Light_Theme.
4. THE Toggle SHALL be reachable and operable via keyboard (Tab key to focus, Enter or Space to activate).
5. THE Toggle SHALL carry an `aria-label` attribute that describes its current action in plain language so that screen readers can announce it correctly.
6. THE Toggle SHALL expose an `aria-pressed` attribute set to `"true"` when the Dark_Theme is active and `"false"` when the Light_Theme is active.

### Requirement 2: Theme Application

**User Story:** As a user, I want the entire app UI to change colors consistently when I activate a theme so that the experience feels polished and readable.

#### Acceptance Criteria

1. WHEN the Theme_Manager applies a Theme, THE App SHALL update the color of every visible UI surface — including the page background, header, form section, transaction list, chart section, balance display, buttons, inputs, and all text elements — to match the active Theme's color palette.
2. WHEN the Theme_Manager switches the active Theme, THE App SHALL apply the new Theme within the same user interaction cycle with no perceptible delay and without requiring a page reload.
3. THE App SHALL implement theming by toggling the `data-theme="dark"` attribute on the `<html>` element and SHALL drive all theme-sensitive colors through CSS_Variables defined in `css/style.css`.
4. THE Dark_Theme color palette SHALL provide sufficient contrast so that all body text, labels, and interactive element labels meet WCAG 2.1 AA contrast ratio requirements (minimum 4.5:1 for normal text, 3:1 for large text and UI components).
5. THE Light_Theme color palette SHALL maintain the existing contrast ratios already present in `css/style.css` without alteration.
6. WHEN the active Theme is Dark_Theme, THE Toggle's visual appearance SHALL itself reflect the Dark_Theme so that it does not appear as an unstyled element against the dark background.

### Requirement 3: Theme Persistence

**User Story:** As a user, I want my theme choice to be remembered so that I don't have to re-select it every time I open the app.

#### Acceptance Criteria

1. WHEN the user activates a Theme via the Toggle, THE Theme_Manager SHALL write the Theme value (`"light"` or `"dark"`) to Local_Storage under the Preference_Key before updating the UI.
2. WHEN the App loads, THE Theme_Manager SHALL read the Preference_Key from Local_Storage and apply the stored Theme before the browser renders the first frame.
3. WHEN the Preference_Key is absent from Local_Storage, THE Theme_Manager SHALL default to the Light_Theme.
4. IF Local_Storage is unavailable when the Theme_Manager attempts to read or write the Preference_Key, THEN THE App SHALL continue operating with the Light_Theme as the default and SHALL NOT display an additional error message beyond any existing storage warning.

### Requirement 4: Flash of Unstyled Content Prevention

**User Story:** As a user, I want the correct theme to appear instantly on page load so that I never see a brief flash of the wrong colors.

#### Acceptance Criteria

1. THE App SHALL apply the stored Theme to the `<html>` element before the browser paints any content by executing the theme-reading script as an inline `<script>` block in the `<head>` section of `index.html`, before the `css/style.css` link tag or immediately after it.
2. WHEN Local_Storage contains `"dark"` under the Preference_Key, THE App SHALL add `data-theme="dark"` to the `<html>` element before the CSS file is applied.
3. THE inline theme script SHALL be a minimal, self-contained snippet that reads Local_Storage and sets the `data-theme` attribute; it SHALL NOT depend on `js/app.js` or any other external file.

### Requirement 5: Cross-Browser Compatibility

**User Story:** As a developer, I want the toggle to work correctly in all supported browsers so that every user gets the same experience.

#### Acceptance Criteria

1. THE App SHALL apply and persist the Theme correctly in the current stable releases of Chrome, Firefox, Edge, and Safari.
2. THE App SHALL implement the toggle using only standard DOM APIs and CSS custom properties, with no vendor-specific prefixes required for the theming mechanism.

### Requirement 6: Integration with Existing Codebase

**User Story:** As a developer, I want the dark/light mode feature to integrate cleanly into the existing project structure so that the codebase remains maintainable.

#### Acceptance Criteria

1. THE App SHALL add all Toggle markup to the existing `index.html` file without introducing any new HTML files.
2. THE App SHALL add all theme CSS rules — CSS_Variables, Dark_Theme overrides, and Toggle button styles — to the existing `css/style.css` file without introducing any new CSS files.
3. THE Theme_Manager SHALL be implemented as additional logic inside the existing `js/app.js` file without introducing any new JavaScript files.
4. THE Theme_Manager SHALL use the Preference_Key `"expenses_theme"` which is distinct from the existing `"expenses_transactions"` key so that theme data and transaction data remain independent in Local_Storage.
5. WHEN the App initializes, THE Theme_Manager SHALL execute its setup (read preference, apply theme, attach Toggle event listener) as part of the existing `init()` function call sequence defined in `js/app.js`.
