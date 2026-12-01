# Claude Instructions — React Frontend Template

## On Every Session Start
1. Run `find src -type f | sort` to see current project state
2. Read `.claude/docs/stack.md` — what library does what
3. Read `.claude/docs/structure.md` — where files live

Read other docs only when the task needs them.

---

## Core Rules (always active — no exceptions)

- Package manager: **pnpm**
- HTTP calls: **`apiClient`** from `src/services/http/apiClient.ts` — never use `fetch` directly
- Routes: always import from **`ROUTES`** in `src/shared/constants/routes.ts` — never hardcode strings
- Class merging: **`cn()`** from `src/shared/lib/cn.ts` — never raw `clsx` or `twMerge`
- No `any` — use `unknown` + type guard if shape is truly unknown
- No comments unless the WHY is non-obvious
- **UI components**: always use shadcn/ui from `src/components/ui/` first — add via `npx shadcn@latest add <name>`
- **No inline colors**: never use `text-red-500`, `bg-blue-600`, or any hardcoded Tailwind palette color — use only CSS variable tokens (`text-destructive`, `bg-primary`, `text-muted-foreground`, etc.) defined in `src/styles/globals.css`
- **No arbitrary Tailwind values** for colors — see `.claude/docs/conventions.md` for the full token list

---

## When to Read Each Doc

| Task | Read |
|---|---|
| Adding a new API resource (service + query + page) | `.claude/docs/patterns.md` |
| Touching auth, tokens, or routing guards | `.claude/docs/auth.md` |
| Unsure where a file belongs | `.claude/docs/structure.md` |
| Choosing a library or component | `.claude/docs/stack.md` |
| Naming, exports, Tailwind, TypeScript conventions | `.claude/docs/conventions.md` |

---

## After Completing a Feature or Flow Change

Update the relevant `.claude/docs/*.md` file to reflect what changed.
- New entity added → update `structure.md` entities table
- Auth flow changed → update `auth.md`
- New reusable pattern → add to `patterns.md`
- New library added → add to `stack.md`

**Do NOT add implementation details to this file.** Keep CLAUDE.md as a navigation index only.
