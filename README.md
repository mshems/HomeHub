# Monolith

A household app for finances, recipes and meal planning. It is built with Vue 3, TypeScript, Vite
and Tailwind, and keeps its data in Firebase Realtime Database.

## Project Setup

Use Node 24 (24.12 or later); with nvm, run `nvm use`.

```sh
npm install
```

To work on the app without Firebase, use the [offline preview](#offline-preview). The
development server and builds need the Firebase API key in `src/credentials.ts`, which Git ignores:

```ts
export const FIREBASE_API_KEY = '...'
```

In VS Code, use the [Vue extension](https://marketplace.visualstudio.com/items?itemName=Vue.volar).

### Development Server

This reads and writes the real data.

```sh
npm run dev
```

### Offline Preview

Run the whole app on sample data, without Firebase, an API key, or `src/credentials.ts`. It never
reads or writes real data.

1. While online, install the dependencies once (Node 24.12 or later):

   ```sh
   npm install
   ```

2. Start the preview. From here on, no network is needed:

   ```sh
   npm run preview:offline
   ```

3. Open <http://localhost:4180>. You are already signed in as `alex@preview.test`. Changes to the
   code hot reload as usual, and `Ctrl+C` stops the server.

There is no separate mock server to start: in this mode Vite swaps Firebase and VueFire for the
stand-ins in `preview/`, which run in the browser.

**Signing in.** To test logging in, log out and use `alex@preview.test` or `sam@preview.test` with
the password `preview`.

**Sample data.** Users, transactions, recurrences, budgets, recipes, and meals are dated relative
to the day they are first loaded. Edits are saved in the browser's local storage and survive
reloads and restarts. Open <http://localhost:4180/?reset> (`?reset` works on any page) to restore
the sample data, with fresh dates, and sign back in.

**Changing the sample data.** Edit `preview/seed.ts`, then open the app with `?reset`; data already
saved in the browser takes precedence over the seed.

**Limitations.** Database security rules are not enforced. The stand-ins cover only the Firebase
features the app uses, so add to them when the app starts using something new.

**Troubleshooting**

- _Sample data looks old, or the current month is empty:_ open the app with `?reset`.
- _Edits have disappeared:_ check the port. If 4180 is taken, Vite picks the next free one and
  prints its URL, and each port has its own saved data.
- _`Failed to resolve import "./credentials"`:_ you started `npm run dev`, which uses the real
  Firebase and needs `src/credentials.ts`. Use `npm run preview:offline`.
- _`npm run preview` shows something else:_ that command serves the production build from `dist/`,
  not the offline preview.

### Checks

```sh
npm test
npm run type-check
npm run lint
```

`npm run lint` also fixes what it can. `npm run format` formats everything in `src/`.

### Build and Deploy

```sh
npm run build
npm run deploy
```

`build` checks types and writes the app to `dist/`. `deploy` builds it, then publishes it to
Firebase Hosting, which needs a one-time `npx firebase login`.

Files in `assets/` are named by their contents, so browsers keep them for a year (`firebase.json`).
Anything in `public/` is checked for changes on every visit instead. Each deploy removes the old
files, so tabs opened before it reload when they next need one (`src/lib/staleApp.ts`).

VueFire imports Firestore, Storage and App Check, which the app does not use, so
`src/lib/unusedFirebase.ts` stands in for them to keep the download small. Before using one of
them, remove it from the alias in `vite.config.ts`.

## Recurring finance transactions

Store recurring transactions in Firebase Realtime Database under `data/finance/recurrences`.
Each record uses the transaction fields (`amount`, `category`, `name`, `notes`, `paid_by`, and
`timestamp` in Unix seconds) plus an RFC 5545 `rrule` string, for example
`FREQ=MONTHLY;BYMONTHDAY=15` or `FREQ=WEEKLY;BYDAY=MO;COUNT=4`. The transaction timestamp is
the default start date. Dates are in the timezone of an explicit `DTSTART`, else in `timeZone` (an
IANA name, saved with every new or rescheduled recurrence), else in the viewer's. `amount` should be a
number (negative for expenses, positive for income); numeric strings are also accepted. An explicit
zero is valid, while a missing or invalid amount is shown as unavailable rather than zero. An
explicit `DTSTART` can also specify a timezone. Generated occurrences are shown in the
transactions list and finance metrics without being written to the transactions collection. They
have `confirmed: false`. Choose **Confirm Occurrence** on an occurrence's detail page, or edit and
save it, to mark it `confirmed: true` and save it as a standalone transaction. Other occurrences
are unaffected, and the standalone transaction can subsequently be edited or deleted normally;
ordinary transactions need not have a confirmation state. Choose **Unconfirm Occurrence** from a
confirmed occurrence's detail page to delete its standalone transaction (including any edits) and
restore the original generated occurrence. Other occurrences stay unchanged. Choose **Delete
Occurrence** from an occurrence's detail page to remove just that date. The recurrence and all
other occurrences stay unchanged.

A standalone occurrence is a transaction with an ordinary ID that references its parent:

- `recurrenceId`: the parent record under `data/finance/recurrences`
- `occurrenceTimestamp`: the originally scheduled time in Unix seconds, which stays fixed when the
  transaction's `timestamp` is edited

The parent records each occurrence by its original time in milliseconds:
`excludedOccurrences/<time>: true` stops it from being generated (confirmed or deleted), and
`occurrenceTransactions/<time>` holds the standalone transaction ID. Times up to 11 hours apart count as
the same occurrence, unless the rule repeats within a day, as recurrences without a `timeZone` shift
with the viewer's daylight saving. Records saved with the older
`recurring-<recurrenceId>-<time>` IDs have no reference fields; they keep working and need no
migration.

The Transactions page's **Recurrence** filter can show only recurring occurrences (generated or
confirmed) or only non-recurring transactions. The filter can also be used as
`byRecurring: { recurring: true | false }` (or `is_recurring: true | false`) in transaction
filter contexts.

A recurrence whose rule cannot be read has no occurrences and is flagged on the Overview and the
Recurring page until its rule is corrected; others are not affected.

Recurrence database access and occurrence handling live in `src/composables/recurrences.ts`;
the pure recurrence rule and occurrence helpers live in `src/lib/recurrences.ts`.

Open **Recurring Transactions** from Finance to view a recurrence's amount, category, payer, start
date, schedule, and notes. The list shows each recurrence's next upcoming date (including today)
instead of its start date, sorted soonest first. Confirmed or deleted dates are skipped, and
recurrences with nothing upcoming are listed last. Use **Filters** to show **Active**,
**Inactive**, or **All** recurrences. Only active recurrences are shown by default, and each status
option shows its recurrence count.
Select one or more categories to narrow the list; each category button shows the total of its
recurrences. Status and category filters can be combined. Choose **All** to include inactive
recurrences, or clear the filters to return to active only with all categories. While filtered, a
row below the filters shows how many recurrences match and their net amount per month. A recurrence
is inactive once its `endDate` is reached or its rule has no future occurrences (including `UNTIL`
and `COUNT` limits); scheduled future recurrences are active. Choose **End Recurring Transaction**
to set its optional `endDate` (Unix seconds) to now.
Occurrences at or before that timestamp stay in transaction history and finance metrics; future
generated occurrences stop appearing. The recurrence record and any standalone transactions
previously saved from its occurrences are not deleted. An existing rule `UNTIL` or `COUNT` still
applies.

Use **New Recurrence** from that page, or enable **Repeat this transaction** in the transaction
editor, to create a recurrence. Choose a frequency, interval, and optional end date or occurrence
count. Weekly schedules can select multiple weekdays; monthly schedules can repeat on the start
date's day or the last day of the month. Enabling recurrence on an existing standalone transaction
converts it to a recurrence instead of keeping a duplicate transaction.

Choose **Edit Recurrence** from a recurrence's detail page to update its transaction fields or
schedule. Changes apply to all generated occurrences; standalone transactions previously saved
from individual occurrences stay unchanged. Confirmed and deleted occurrences follow the schedule: if
it moves, each is linked to the new date in the same month (or week, or year), so that it is not
generated again (`src/lib/recurrenceChanges.ts`). Changing how often it repeats only matches the dates
that both schedules have. Dates before today that the old schedule did not have are left out, so a
change never adds unconfirmed occurrences to the past. Existing exclusions are preserved, and custom RRULEs
can be edited directly when their schedule is not represented by the standard controls.

## Navigation

Four primary sections (Home, Finance, Recipes, Meals) are in the header, as links on larger screens
and in a menu on phones.

Finance opens on the Overview at `/finance`, which always reflects today rather than a chosen month:

- **To confirm:** recurring occurrences from the last 30 days, each confirmable in one tap.
- **This month:** what is left of the budget, and a chart of spending against the planned pace.
  Recurring bills are planned on their due dates and the rest of the budget is spread evenly.
  Pointing at (or tapping) a day lists its transactions. Below the chart are what was spent, what is
  still scheduled, and what the month before had come to by the same day. The three
  category budgets closest to (or over) their limits are listed after them, then Other.
  **Show more** lists the rest.
- **Trends:** total spending in each of the last 12 months, including the current one so far, each
  opening its transactions, and this year's income, spending and savings up to the end of the
  current month, including anything scheduled.
- **Recurring:** the average monthly commitment and the next bill.

Every page under the Overview has a **‹ Finance** link:

- **Transactions** and **Budget** show one month and switch to each other from their page titles,
  keeping the month. Budget has the same chart as the Overview. It lists every category with a
  budget, with its last 6 to 18 months depending on the screen width, then Other. As on the
  Overview, Other includes the categories without a budget of their own, which are listed after it.
  Choosing a category (on the Overview or Budget) opens its transactions, as does `?category=<id>`.
- **Trends** (`/finance/transactions/metrics`) stacks spending by month, for the chosen number of
  finished months and, in a lighter bar, the current one so far. Averages leave the current month
  out. Bars are split by category, with those too thin to see combined in grey, or into needs and
  wants. Income that was not spent is stacked on top as saved; with needs and wants, that includes
  savings categories, and choosing a month lists each part as a share of its income. Choosing a
  month lists its net, amounts and largest categories; choosing a category or saved, in the list or
  in the chosen month's bar, picks it out of the bars. Links to the month's transactions and the
  category's page are below the amounts. **Top Spending** lists the transaction names with the most
  spending in the finished months, for the picked category if there is one. It ignores case and
  extra spaces.
- **Recurring** lists the series behind recurring transactions.

A new transaction's label is completed from the names used in the past year, for money in or out as
chosen. Its category follows the label until one is chosen by hand: the usual category of that name,
else of names that share its words, else a category it mentions (`src/lib/suggestions.ts`).

Detail and edit pages have a back link named for the page you came from.

Transfers (the `transfer` category) count as neither spending nor income in these totals.

Transactions are loaded by the year, for the years a page shows, and by recurrence on a recurrence's
page. The database rules must index both fields, or the app downloads every transaction:
`".indexOn": ["timestamp", "recurrenceId"]` under `data/finance/transactions`.

Budgets are read from `data/finance/budgets/<key>` as `{ name, amount }`: the key `spending` is the
overall budget (8,540 if not stored), and any other key is a category ID. Set a
category's budget on its page. The overall budget can only be changed in the database.

Saving, cancelling, or deleting returns to the page you came from, or to a sensible parent page if
you opened the link directly. A saved form or deleted record cannot be reopened with Forward.
Month and week paging replaces the current history entry, and Back restores filters, recipe search,
and scroll position. Forms ask before discarding unsaved edits.

When adding pages:

- Give the route `meta.section` (which navigation item is current) and `meta.title`, plus
  `meta.form` for editors.
- Build the page from `src/components/layout`: `PageContainer`, `PageHeader`, `WidgetCard`,
  `StatusMessage` (loading, empty, and error states), and `AddButton` (the create action).
- Put components used by one section in its own folder (`finance/`, `recipes/`, `mealprep/`), those
  used by several in `layout/` or `form/`, and generic controls in `ui/`.
- Views follow the same sections, with those of `finance/` grouped by subject.
- Navigate with `RouterLink`, not click handlers. To leave a form or a deleted record use
  `useNavigation().exit`; use `useHistoryState` to keep view state across Back, and
  `useUnsavedChanges` to protect unsaved edits (all in `src/composables/navigation.ts`).
