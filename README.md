# homehub

This template should help get you started developing with Vue 3 in Vite.

## Recommended IDE Setup

[VSCode](https://code.visualstudio.com/) + [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Type Support for `.vue` Imports in TS

TypeScript cannot handle type information for `.vue` imports by default, so we replace the `tsc` CLI with `vue-tsc` for type checking. In editors, we need [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) to make the TypeScript language service aware of `.vue` types.

## Customize configuration

See [Vite Configuration Reference](https://vitejs.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Type-Check, Compile and Minify for Production

```sh
npm run build
```

### Lint with [ESLint](https://eslint.org/)

```sh
npm run lint
```

## Recurring finance transactions

Store recurring transactions in Firebase Realtime Database under `data/finance/recurrences`.
Each record uses the transaction fields (`amount`, `category`, `name`, `notes`, `paid_by`, and
`timestamp` in Unix seconds) plus an RFC 5545 `rrule` string, for example
`FREQ=MONTHLY;BYMONTHDAY=15` or `FREQ=WEEKLY;BYDAY=MO;COUNT=4`. The transaction timestamp is
the default start date; rules without a timezone use the viewer's local time. An explicit `DTSTART`
can also specify a timezone. Generated occurrences are shown in the transactions list and finance
metrics without being written to the transactions collection. Editing an occurrence saves it as a
standalone transaction and records its original timestamp (in milliseconds) under
`excludedOccurrences` on the recurrence. Other occurrences are unaffected, and the standalone
transaction can subsequently be edited or deleted normally.
