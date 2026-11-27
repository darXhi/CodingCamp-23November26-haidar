# Requirements Document

## Introduction

The Highlight Spending Over Limit feature is an enhancement to the existing Expenses & Budget Visualizer web app. The feature allows the user to set a numeric spending budget limit through an input field. When the total Balance exceeds the limit, the Balance display is visually highlighted in a warning color. When an individual Transaction's amount exceeds the limit, that Transaction's row in the Transaction_List is visually highlighted. All highlighting updates automatically whenever transactions are added or deleted or the limit is changed. The feature is opt-in: when no limit is set, no highlighting occurs, and the user can clear the limit at any time.

## Glossary

- **App**: The Expenses & Budget Visualizer single-page web application.
- **Transaction**: A stored expense entry with fields id, name, amount, category, createdAt.
- **Balance**: The cumulative sum of all Transaction amounts, displayed in #balance-display.
- **Transaction_List**: The scrollable UI component (#transaction-list) that displays all Transactions.
- **Balance_Display**: The element #balance-display showing the Balance.
- **Limit_Input**: The numeric input field used to set the spending budget limit.
- **Limit**: A positive numeric value, entered by the user in the Limit_Input, representing the maximum acceptable total spending.
- **Limit_Storage**: The Local_Storage key "expenses_budget_limit" that persists the Limit as a number.
- **Local_Storage**: The browser's built-in key-value persistence API (window.localStorage).
- **Over_Limit**: The state in which the Balance or a Transaction amount is strictly greater than the Limit.
- **Highlight**: A visual warning style (e.g., red text or background) applied to the Balance_Display or a Transaction row when that element is Over_Limit.

## Requirements

### Requirement 1: Set Spending Limit

**User Story:** As a user, I want to set a spending budget limit so that I can be warned when my spending exceeds it.

#### Acceptance Criteria

1. THE App SHALL provide a Limit_Input field, placed near the Balance_Display, that accepts a positive numeric value.
2. WHEN the user enters a valid positive number in the Limit_Input and applies the change, THE App SHALL store the value in Limit_Storage and update all highlighting in the same interaction cycle.
3. IF the user enters a non-numeric, zero, or negative value in the Limit_Input, THEN THE App SHALL reject the value, display an inline error message, and keep the previously stored Limit unchanged.
4. WHEN the user clears the Limit_Input and applies the change, THE App SHALL remove the Limit from Limit_Storage, remove all highlighting, and restore the default visual state of the Balance_Display and Transaction_List.
5. WHEN the App loads, THE App SHALL read the Limit from Limit_Storage and pre-populate the Limit_Input before the user can interact with the App.

### Requirement 2: Balance Highlighting

**User Story:** As a user, I want the balance to be highlighted when my total spending exceeds my limit so that I immediately notice I am over budget.

#### Acceptance Criteria

1. WHILE a Limit is set and the Balance is Over_Limit, THE App SHALL apply a Highlight style to the Balance_Display using a warning color that meets WCAG 2.1 AA contrast ratio standards.
2. WHILE a Limit is set and the Balance is less than or equal to the Limit, THE App SHALL display the Balance_Display in its default, non-highlighted style.
3. WHEN no Limit is stored in Limit_Storage, THE App SHALL display the Balance_Display in its default, non-highlighted style regardless of the Balance value.
4. WHEN a Transaction is added or deleted while a Limit is set, THE App SHALL re-evaluate the Balance against the Limit and apply or remove the Highlight without requiring a page reload.

### Requirement 3: Transaction Row Highlighting

**User Story:** As a user, I want individual expensive transactions highlighted so that I can spot the entries that alone exceed my budget.

#### Acceptance Criteria

1. WHILE a Limit is set and a Transaction's amount is Over_Limit, THE App SHALL apply a Highlight style to that Transaction's row in the Transaction_List.
2. WHILE a Limit is set and a Transaction's amount is less than or equal to the Limit, THE App SHALL display that Transaction's row in its default, non-highlighted style.
3. WHEN no Limit is stored in Limit_Storage, THE App SHALL display all Transaction rows in their default, non-highlighted styles regardless of amounts.
4. WHEN a Transaction is added or deleted while a Limit is set, THE App SHALL apply the correct Highlight state to each remaining Transaction row without requiring a page reload.
5. WHEN the Limit changes, THE App SHALL re-evaluate every Transaction row in the Transaction_List and apply the correct Highlight state in the same interaction cycle.

### Requirement 4: Persistence and Error Handling

**User Story:** As a user, I want my limit to persist between browser sessions and the app to behave safely when stored data is invalid, so that my configuration survives reloads and the app never breaks.

#### Acceptance Criteria

1. WHEN a valid Limit is stored, THE App SHALL persist the Limit in Local_Storage under the key "expenses_budget_limit" as a plain number.
2. WHEN the App loads and Limit_Storage contains a value that is not a positive number, THEN THE App SHALL ignore the invalid value, treat the Limit as not set, and clear the Limit_Input.
3. IF Local_Storage is unavailable, THEN THE App SHALL keep the Limit in memory for the current session only and display the existing storage warning banner.
4. WHEN the user reloads the page after setting a valid Limit, THE App SHALL restore the Limit from Limit_Storage and apply the correct highlighting states during initial rendering.

### Requirement 5: Integration with Existing Architecture

**User Story:** As a developer, I want the feature to integrate cleanly into the existing single-file structure so that the codebase remains maintainable and constraint-compliant.

#### Acceptance Criteria

1. THE App SHALL implement all new styles within the existing single CSS file at `css/style.css`.
2. THE App SHALL implement all new logic within the existing single JavaScript file at `js/app.js`, following the existing IIFE structure and re-render cycle (renderBalance, renderList).
3. WHEN the Limit changes or a Transaction is added or deleted, THE App SHALL complete all highlighting updates within 100 milliseconds.
4. THE App SHALL function correctly with this feature in the current stable releases of Chrome, Firefox, Edge, and Safari.
