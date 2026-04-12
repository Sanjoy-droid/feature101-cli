# feature101 — Build Context

## What is feature101?

A **shadcn/ui-inspired CLI tool for full-stack features** — not UI components. Developers run one command and get a complete, production-ready vertical slice dropped into their Next.js project. They own every line of code — nothing is a black-box runtime dependency.

**Tagline:** "Full-stack features. Copy. Paste. Ship."

---

## Core Philosophy

- **You own the code** — files are copied in, not installed as a package
- **Zero magic** — no hidden abstractions, every line is readable and editable
- **shadcn/ui native** — features are built on shadcn/ui components; CLI installs them automatically
- **DB-agnostic** — Prisma handles the ORM layer; user brings their own database (PostgreSQL, MySQL, SQLite, etc.)
- **Full vertical slice** — every primitive ships: Component + Hook + Zustand Store + Server Action + Prisma Model + Types
- **One command → ship** — from zero to working feature in ~30 seconds

---

## Tech Stack (for generated primitives)

- **Next.js 14+** (App Router)
- **TypeScript**
- **Zustand** — client state + optimistic updates
- **Prisma** — DB-agnostic ORM
- **Server Actions** — mutations (`"use server"`)
- **shadcn/ui** — UI primitives, auto-installed per feature
- **lucide-react** — icons

---

## FeatureConfig Schema

```ts
interface FeatureConfig {
  slug: string; // e.g. "follow"
  name: string; // e.g. "Follow"
  description: string; // short description shown in registry
  category: string; // e.g. "engagement", "ecommerce", "booking"
  dependencies?: string[]; // npm runtime deps
  devDependencies?: string[]; // npm dev deps
  shadcnComponents?: string[]; // shadcn/ui components auto-installed
  postInstall?: string[]; // instructions shown after install
  isNew?: boolean; // badge shown in registry
  props?: PropDefinition[]; // component props
}
```

---

## Reference Feature: `follow`

### CLI Command

```bash
npx feature101@latest add follow
```

### Config

```ts
{
  slug: "follow",
  name: "Follow",
  description: "Add follow/unfollow functionality to user profiles.",
  category: "engagement",
  dependencies: ["@prisma/client", "@prisma/adapter-pg", "pg", "dotenv", "zustand"],
  devDependencies: ["prisma", "@types/pg"],
  shadcnComponents: ["button"],
  props: [
    { name: "currentUserId",        type: "string",  required: true,  description: "ID of the user clicking follow." },
    { name: "targetUserId",         type: "string",  required: true,  description: "ID of the user being followed." },
    { name: "initialIsFollowing",   type: "boolean", required: false, description: "Start as already following." },
    { name: "initialFollowerCount", type: "number",  required: false, description: "Starting follower count." },
    { name: "showCount",            type: "boolean", required: false, description: "Display follower count next to the button." },
    { name: "className",            type: "string",  required: false, description: "Custom CSS classes for styling." },
    { name: "onFollowChange",       type: "(isFollowing: boolean) => void", required: false, description: "Callback fired when follow state changes." }
  ],
  postInstall: [
    "Ensure DATABASE_URL is set in your .env file",
    "Run: npx prisma db push",
    "Import: import { FollowButton } from '@/features/follow'",
    "Usage: <FollowButton currentUserId=\"user_123\" targetUserId=\"user_xyz\" initialIsFollowing={false} initialFollowerCount={23} showCount={true} />"
  ]
}
```

### Generated File Structure (10 files)

```
features/follow/
├── index.ts                  # barrel — exports FollowButton (and hook + types for composability)
├── follow.actions.ts         # "use server" — Prisma queries (toggleFollow, getFollowStats)
├── follow.hooks.tsx          # "use client" — optimistic update logic
├── follow.store.ts           # "use client" — Zustand store
├── follow.types.ts           # TypeScript interfaces
├── README.md
└── components/
    └── FollowButton.tsx      # "use client" — ready-to-use component

lib/
└── prisma.ts                 # Prisma singleton (shared across features)

prisma/
└── schema.prisma             # CLI merges Follow model block into this

prisma.config.ts              # Prisma config using dotenv/config + env()
```

### Usage After Install

```tsx
import { FollowButton } from "@/features/follow";

<FollowButton
  currentUserId="user_123"
  targetUserId="user_xyz"
  initialIsFollowing={false}
  initialFollowerCount={23}
  showCount={true}
  onFollowChange={(isFollowing) => console.log(isFollowing)}
/>;
```

### Database Note

The CLI runs `prisma db push` automatically if `DATABASE_URL` is set at install time. If not set, add it to `.env` and run manually:

```bash
npx prisma db push
```

---

## Anatomy of Every Feature

Each primitive is a complete vertical slice — from UI down to the database.

| Layer         | File naming convention        | Example (`follow`)            | Directive      |
| ------------- | ----------------------------- | ----------------------------- | -------------- |
| Component     | `components/[Slug]Button.tsx` | `components/FollowButton.tsx` | `"use client"` |
| Hook          | `[slug].hooks.tsx`            | `follow.hooks.tsx`            | `"use client"` |
| Zustand Store | `[slug].store.ts`             | `follow.store.ts`             | `"use client"` |
| Server Action | `[slug].actions.ts`           | `follow.actions.ts`           | `"use server"` |
| Prisma Model  | `prisma/schema.prisma`        | merged block                  | —              |
| Types         | `[slug].types.ts`             | `follow.types.ts`             | —              |
| Barrel        | `index.ts`                    | `index.ts`                    | —              |

---

## Conventions Every Feature Must Follow

### Store shape

Every Zustand store must expose this base interface:

```ts
interface [Slug]State {
  isLoading: boolean;
  error: string | null;
  // feature-specific state below
}
```

### Hook shape

Every hook must handle optimistic updates: apply the local state change immediately, call the Server Action, and roll back on failure.

### Barrel exports

`index.ts` must export:

1. The main component (e.g. `FollowButton`) — for most users
2. The hook (e.g. `useFollow`) — for users building custom UI
3. All types from `[slug].types.ts` — for TypeScript consumers

```ts
export { FollowButton } from "./components/FollowButton";
export { useFollow } from "./follow.hooks";
export type { FollowState, FollowStats } from "./follow.types";
```

---

## CLI Conflict Handling

These rules apply when a file already exists in the user's project:

| File                   | Strategy                                                              |
| ---------------------- | --------------------------------------------------------------------- |
| `lib/prisma.ts`        | Skip if exists — never overwrite the Prisma singleton                 |
| `prisma/schema.prisma` | Merge — append the new model block; skip if model name already exists |
| `prisma.config.ts`     | Skip if exists                                                        |
| `features/[slug]/**`   | Prompt user — overwrite or skip (never silent overwrite)              |

---

## shadcn/ui Integration

Features declare which shadcn components they need via `shadcnComponents` in their config. The CLI auto-runs:

```bash
npx shadcn@latest add [component]
```

Planned components across the registry: `button`, `badge`, `avatar`, `dialog`, `dropdown-menu`, `tabs`, `card`, `skeleton`.

---

## Available Features

### Live (2)

| Slug     | Category   | Key difference from `follow`                        | Status  |
| -------- | ---------- | --------------------------------------------------- | ------- |
| `like`   | Engagement | Single boolean toggle, no count relationship needed | ✅ Live |
| `follow` | Engagement | Bidirectional relationship, exposes follower count  | ✅ Live |

---

## P0 Primitives Roadmap

| Category         | Primitives                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------- |
| **Social**       | like, follow, post-create, comment-create, feed-pagination, notification-list                                 |
| **Ecommerce**    | product-list, product-detail, cart-add, cart-get, checkout-create-order, order-history                        |
| **Booking**      | availability-search, date-time-select, booking-create, booking-cancel, booking-history                        |
| **Productivity** | task-create, task-update, task-complete-toggle, drag-drop-reorder, filter-tasks, assign-user, comment-on-task |
| **Messaging**    | send-message, message-list, mark-read, typing-indicator, media-upload, react-to-message                       |
| **Video**        | video-list, video-play, watchlist-add/remove, watch-history, search-videos                                    |
| **Universal**    | upload-file, search, pagination, filter, sort                                                                 |

---

## Target Audience

- Next.js developers who ship fast
- Indie hackers, startup engineers, freelancers
- Anyone tired of rebuilding the same patterns from scratch on every project

---

## Key Metrics (per feature)

- ~10 files generated
- ~250 lines of production code
- ~2 hours of boilerplate saved
- ~30 seconds from zero to working
- No new black-box abstractions — all generated code is yours to read and edit
