# Requirements Document

## Introduction

The Sort Transactions feature enhances the Expenses & Budget Visualizer by giving users control over how the transaction list is ordered. A sort control is added above the transaction list with four options: Most Recent (default), Amount High to Low, Amount Low to High, and Category A–Z. The selected sort order is persisted in `localStorage` so it is restored on page reload. Sorting affects only the displayed list — the underlying data stored in `localStorage` is never reordered.

## Glossary

- **App**: The Expenses & Budget Visualizer single-page web application.
- **Transaction**: A single expense entry consisting of an item name, a monetary amount, a category, and a creation timestamp, stored in `localStorage`.
- **Transaction_List**: The scrollable UI component that displays all stored Transactions.
- **Sort_Control**: The UI element (dropdown) that allows the user to select a sort order for the Transaction_List.
- **Sort_Order**: The currently active ordering rule applied to the Transaction_List. One of: `createdAt-desc` (Most Recent), `amount-desc` (Amount High to Low), `amount-asc` (Amount Low to High), `category-asc` (Category A–Z).
- **Sort_Preference**: The Sort_Order value persisted in `localStorage` under the key `expenses_sort_order`.
- **Local_Storage**: The browser's built-in key-value persistence API (`window.localStorage`).
- **Renderer**: The client-side logic responsible for reading stored Transactions and building the Transaction_List DOM.

## Requirements

### Requirement 1: Sort Control UI

**User Story:** As a user, I want a sort control above my transaction list so that I can choose how my expenses are ordered.

#### Acceptance Criteria

1. THE App SHALL render a Sort_Control as a `<select>` dropdown element positioned directly above the Transaction_List.
2. THE Sort_Control SHALL offer exactly four options: "Most Recent" (`createdAt-desc`), "Amount: High to Low" (`amount-desc`), "Amount: Low to High" (`amount-asc`), and "Category: A–Z" (`category-asc`).
3. WHEN the App loads, THE Sort_Control SHALL display the option that matches the active Sort_Order.
4. THE Sort_Control SHALL be visible and operable at all times, including when the Transaction_List is empty.

### Requirement 2: Applying Sort Order

**User Story:** As a user, I want the transaction list to reorder immediately when I change the sort option so that I see results without waiting for a page reload.

#### Acceptance Criteria

1. WHEN the user selects an option from the Sort_Control, THE Renderer SHALL re-render the Transaction_List using the newly selected Sort_Order within 100 milliseconds of the selection event.
2. WHEN Sort_Order is `createdAt-desc`, THE Renderer SHALL order Transactions by `createdAt` descending (most recently created first).
3. WHEN Sort_Order is `amount-desc`, THE Renderer SHALL order Transactions by `amount` descending (largest amount first).
4. WHEN Sort_Order is `amount-asc`, THE Renderer SHALL order Transactions by `amount` ascending (smallest amount first).
5. WHEN Sort_Order is `category-asc`, THE Renderer SHALL order Transactions by `category` alphabetically ascending (A–Z), and SHALL use `createdAt` descending as a secondary sort key to break ties within the same category.
6. WHEN a new Transaction is added, THE Renderer SHALL apply the currently active Sort_Order when re-rendering the Transaction_List.
7. WHEN a Transaction is deleted, THE Renderer SHALL apply the currently active Sort_Order when re-rendering the Transaction_List.

### Requirement 3: Sort Preference Persistence

**User Story:** As a user, I want my chosen sort order to be remembered between browser sessions so that I do not have to reselect it every time I open the app.

#### Acceptance Criteria

1. WHEN the user selects a Sort_Order, THE App SHALL write the corresponding Sort_Order value to `Local_Storage` under the key `expenses_sort_order` before re-rendering the Transaction_List.
2. WHEN the App loads, THE App SHALL read the Sort_Order from `Local_Storage` key `expenses_sort_order` and apply it as the active Sort_Order.
3. WHEN the App loads and `Local_Storage` does not contain the key `expenses_sort_order`, THE App SHALL default the active Sort_Order to `createdAt-desc`.
4. IF `Local_Storage` is unavailable or the stored value is not one of the four valid Sort_Order values, THEN THE App SHALL default the active Sort_Order to `createdAt-desc` without displaying an error.

### Requirement 4: Data Integrity

**User Story:** As a user, I want sorting to only affect the visual display so that my stored expense data is never modified or lost.

#### Acceptance Criteria

1. WHEN any Sort_Order is applied, THE App SHALL NOT modify the order or contents of the Transactions array stored in `Local_Storage` under the key `expenses_transactions`.
2. THE App SHALL sort a copy of the Transactions array in memory and SHALL pass only the sorted copy to the Renderer.

### Requirement 5: Technology Constraints

**User Story:** As a developer, I want the sort feature to fit within the existing project structure so that no new files or build steps are introduced.

#### Acceptance Criteria

1. THE App SHALL implement all Sort_Control markup within the existing `index.html` file.
2. THE App SHALL implement all sort logic within the existing `js/app.js` file using the existing IIFE module pattern.
3. THE App SHALL apply all Sort_Control styling within the existing `css/style.css` file.
4. THE App SHALL function correctly in the current stable releases of Chrome, Firefox, Edge, and Safari without requiring any build step or package manager.
