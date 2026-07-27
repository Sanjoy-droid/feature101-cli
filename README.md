# feature101

Add production-ready features to your Next.js app in seconds — no copy-pasting, no wiring things together by hand.

```bash
npx feature101@latest add auth
```

That's it. `feature101` drops working code straight into your project: files, dependencies, database models, and setup steps — all done for you.

---

## What is this?

Every Next.js project needs the same handful of features — auth, payments, AI chat, task lists, and more. Building them from scratch (or copy-pasting from a tutorial) takes hours and is easy to get wrong.

`feature101` is a CLI that installs these features directly into your codebase, fully wired up and ready to customize. Think of it like adding a Lego piece to your app — pick a feature, and it just snaps in.

## Why use it?

- **Fast** — go from "I need auth" to working auth in under a minute
- **Yours to keep** — the code is written directly into your project, not hidden behind a package. Read it, edit it, make it your own
- **Smart installs** — it automatically detects your package manager (npm, pnpm, yarn, or bun) and uses the right commands
- **Safe by default** — it never overwrites your existing files. If something's already there, it skips it and lets you know
- **Database-aware** — if a feature needs new database tables, it merges them into your schema and runs migrations for you

## Getting started

Run this inside any Next.js project:

```bash
npx feature101@latest add <feature-name>
```

For example:

```bash
npx feature101@latest add auth
npx feature101@latest add payments
npx feature101@latest add ai
```

Browse all available features at [feature101.dev/features](https://www.feature101.dev/docs/features).

## What happens when you run it

1. It fetches the feature you asked for
2. Installs any dependencies it needs
3. Writes the feature's files into your project
4. Sets up your database (if the feature needs one)
5. Runs any extra setup steps automatically
6. Shows you a short "what to do next" checklist

Most features work right out of the box. A few (like sign-in providers) may need you to add an API key or two — the CLI will tell you exactly what's needed.

## Requirements

- A Next.js project
- Node.js installed
- That's it

## Questions or feedback?

Visit [feature101.dev](https://www.feature101.dev) — feedback and feature requests are always welcome.

---

© feature101. All rights reserved.
