# Requirements Document

## Introduction

The Expenses & Budget Visualizer is a client-side web application that allows users to track personal spending by logging transactions with a name, amount, and category. The app displays a running balance, a scrollable transaction list with delete capability, and a pie chart that visualizes spending distribution across categories — all without a backend server. Data is persisted through the browser's Local Storage API, making the app usable as a standalone webpage or browser extension.

## Glossary

- **App**: The Expenses & Budget Visualizer single-page web application.
- **Transaction**: A single expense entry consisting of an item name, a monetary amount, and a category.
- **Category**: One of three predefined spending labels — Food, Transport, or Fun.
- **Balance**: The cumulative sum of all transaction amounts currently stored in Local Storage.
- **Transaction_List**: The scrollable UI component that displays all stored transactions.
- **Input_Form**: The HTML form component used to create new transactions.
- **Chart**: The pie chart UI component that visualizes spending by category.
- **Local_Storage**: The browser's built-in key-value persistence API (window.localStorage).
- **Validator**: The client-side logic responsible for checking form field completeness before submission.

## Requirements

### Requirement 1: Transaction Input

**User Story:** As a user, I want to enter an expense with a name, amount, and category so that I can record my spending.

#### Acceptance Criteria

1. THE Input_Form SHALL provide a text field for item name, a numeric field for amount, and a dropdown selector for category (Food, Transport, Fun).
2. WHEN the user submits the Input_Form with all fields filled, THE App SHALL create a new Transaction and add it to Local_Storage.
3. WHEN the user submits the Input_Form, THE Validator SHALL verify that the item name field is not empty, the amount field contains a positive number, and a category is selected.
4. IF the Validator detects any missing or invalid field on submission, THEN THE Input_Form SHALL display an inline error message indicating which field requires attention and SHALL NOT create a Transaction.
5. WHEN a Transaction is successfully created, THE Input_Form SHALL reset all fields to their default empty state.

### Requirement 2: Transaction List

**User Story:** As a user, I want to see all my recorded expenses in a list so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display all Transactions stored in Local_Storage, ordered by insertion time with the most recent entry at the top.
2. THE Transaction_List SHALL show the item name, amount (formatted as currency), and category for each Transaction.
3. THE Transaction_List SHALL be scrollable when the number of Transactions exceeds the visible viewport area.
4. WHEN the user clicks the delete control on a Transaction, THE App SHALL remove that Transaction from Local_Storage and from the Transaction_List without requiring a page reload.
5. WHEN Local_Storage contains no Transactions, THE Transaction_List SHALL display an empty-state message indicating no expenses have been recorded.

### Requirement 3: Balance Display

**User Story:** As a user, I want to see my total spending balance at the top of the page so that I always know how much I have spent.

#### Acceptance Criteria

1. THE App SHALL display the Balance prominently at the top of the page at all times.
2. WHEN a Transaction is added, THE App SHALL recalculate and update the Balance display within the same user interaction cycle, with no perceptible delay.
3. WHEN a Transaction is deleted, THE App SHALL recalculate and update the Balance display within the same user interaction cycle, with no perceptible delay.
4. THE App SHALL format the Balance as a currency value with two decimal places (e.g., $1,234.56).
5. WHEN Local_Storage contains no Transactions, THE App SHALL display the Balance as $0.00.

### Requirement 4: Category Pie Chart

**User Story:** As a user, I want to see a pie chart of my spending by category so that I can understand where my money goes.

#### Acceptance Criteria

1. THE Chart SHALL display a pie chart that partitions total spending by Category (Food, Transport, Fun).
2. WHEN a Transaction is added, THE Chart SHALL update to reflect the new category distribution without requiring a page reload.
3. WHEN a Transaction is deleted, THE Chart SHALL update to reflect the revised category distribution without requiring a page reload.
4. THE Chart SHALL render each Category slice in a visually distinct color and include a legend that labels each Category by name.
5. WHEN only one Category has recorded spending, THE Chart SHALL render a full circle for that Category.
6. WHEN Local_Storage contains no Transactions, THE Chart SHALL display an empty or placeholder state rather than an error.

### Requirement 5: Data Persistence

**User Story:** As a user, I want my expenses to be saved between browser sessions so that I do not lose my data when I close the tab.

#### Acceptance Criteria

1. WHEN a Transaction is created, THE App SHALL write the Transaction to Local_Storage before the Input_Form resets.
2. WHEN a Transaction is deleted, THE App SHALL remove the corresponding entry from Local_Storage before updating the UI.
3. WHEN the App loads, THE App SHALL read all Transactions from Local_Storage and populate the Transaction_List, Balance, and Chart before the user can interact with the Input_Form.
4. IF Local_Storage is unavailable or returns a parse error on load, THEN THE App SHALL display a warning message and start with an empty Transaction_List.

### Requirement 6: Technology and Project Structure

**User Story:** As a developer, I want the project to follow a clean, constraint-compliant structure so that the codebase is easy to maintain.

#### Acceptance Criteria

1. THE App SHALL be implemented using only HTML, CSS, and Vanilla JavaScript with no server-side runtime required.
2. THE App SHALL contain exactly one CSS file located at `css/style.css`.
3. THE App SHALL contain exactly one JavaScript file located at `js/app.js`.
4. WHERE a charting library is used, THE App SHALL load it via a CDN `<script>` tag and SHALL NOT require a build step or package manager.
5. THE App SHALL function correctly in the current stable releases of Chrome, Firefox, Edge, and Safari.

### Requirement 7: Performance and Usability

**User Story:** As a user, I want the app to load quickly and respond instantly so that my experience is smooth and uninterrupted.

#### Acceptance Criteria

1. THE App SHALL render the initial page, including all UI components populated from Local_Storage, within 2 seconds on a standard broadband connection.
2. WHEN the user submits a Transaction or deletes a Transaction, THE App SHALL update the Transaction_List, Balance, and Chart within 100 milliseconds.
3. THE App SHALL apply a clear visual hierarchy using readable typography and sufficient color contrast so that all text elements meet WCAG 2.1 AA contrast ratio standards.
4. THE App SHALL present a clean, minimal interface that requires no onboarding documentation for first-time use.
