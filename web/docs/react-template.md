> **Not authoritative.** Generic template kept for reference; it is not Redline's approved architecture. See [../CLAUDE.md](../CLAUDE.md).

# Claude Instructions — React Frontend Template

> Copy this file as `CLAUDE.md` into the root of the React Frontend Template repo.

---

## On Every Session Start

1. Run `find src -type f | sort` to see current project state
2. Understand the layer-based structure below before writing any code

---

## Core Rules (always active)

- Package manager: **pnpm**
- HTTP: always use **`apiClient`** from `src/services/http/apiClient.ts` — never raw `fetch`
- Routes: always import from **`ROUTES`** in `src/shared/constants/routes.ts` — never hardcode strings
- Class merging: **`cn()`** from `src/shared/lib/cn.ts` — never raw `clsx`/`twMerge`
- No `any` — use `unknown` + type guard
- No comments unless the WHY is non-obvious
- **UI**: always use shadcn/ui from `src/components/ui/` — add via `npx shadcn@latest add <name>`
- **No inline colors**: no `text-red-500`, `bg-blue-600`, etc. — only CSS variable tokens (`text-destructive`, `bg-primary`, `text-muted-foreground`) defined in `src/styles/globals.css`

---

## Tech Stack

| Concern | Library |
|---|---|
| Build | Vite + React 19 + TypeScript strict |
| Routing | React Router v7 — `createBrowserRouter` |
| Styling | Tailwind CSS v4 — no `tailwind.config.js`, config is in `src/styles/globals.css` |
| UI components | shadcn/ui (new-york) in `src/components/ui/` |
| Icons | lucide-react only |
| HTTP | Axios via `src/services/http/apiClient.ts` |
| Server state | TanStack Query v5 |
| Client state | Zustand v5 |
| Auth token | **In-memory** via `tokenStorage.ts` — NOT localStorage |
| Forms | React Hook Form v7 + Zod v4 + `@hookform/resolvers` |
| Form fields | Wrappers in `src/components/forms/` — never raw `<Input>` inside forms |
| Toasts | Sonner — `toast.success()` / `toast.error()` |
| Tables | `@tanstack/react-table` via `<DataTable>` in `src/components/common/` |
| Dates | date-fns — via helpers in `src/shared/lib/date.ts` |
| Dark mode | next-themes — wired in `AppProviders` |

---

## Folder Structure

```
src/
├── app/
│   ├── App.tsx                  # Router outlet
│   ├── config/env.ts            # Typed env vars — use this, never process.env directly
│   ├── providers/
│   │   ├── AppProviders.tsx     # QueryClient + ThemeProvider + Toaster
│   │   ├── ErrorBoundary.tsx
│   │   └── queryClient.ts
│   └── router/
│       └── routes.tsx           # createBrowserRouter config
│
├── components/
│   ├── ui/                      # shadcn primitives — add via CLI, never edit by hand
│   ├── common/
│   │   ├── PageLoader.tsx       # Fullscreen spinner
│   │   ├── ButtonLoader.tsx     # Button with loading state
│   │   ├── ConfirmDialog.tsx    # Destructive-action modal
│   │   ├── DataTable.tsx        # TanStack Table (sort + column toggle + skeleton)
│   │   ├── Pagination.tsx       # Page controls
│   │   └── ErrorMessage.tsx     # Inline API error banner
│   └── forms/
│       ├── FormInput.tsx        # RHF-wired <Input>
│       ├── FormSelect.tsx       # RHF-wired <Select>
│       ├── FormTextarea.tsx     # RHF-wired <Textarea>
│       └── FormError.tsx        # Standalone field error text
│
├── layouts/
│   ├── PublicLayout.tsx         # Wrapper for unauthenticated pages
│   └── ProtectedLayout.tsx      # Auth guard → runs useMeQuery, shows PageLoader
│
├── pages/
│   ├── auth/LoginPage.tsx
│   ├── dashboard/DashboardPage.tsx
│   └── not-found/NotFoundPage.tsx
│
├── queries/                     # TanStack Query hooks — one file per operation
│   ├── auth/useMeQuery.ts
│   └── users/
│       ├── useUsersQuery.ts
│       └── useUserQuery.ts
│
├── services/                    # HTTP wrappers — no UI logic here
│   ├── http/
│   │   ├── apiClient.ts         # Axios instance + interceptors
│   │   ├── tokenStorage.ts      # In-memory access token
│   │   └── errorMapper.ts
│   ├── auth/auth.service.ts
│   └── users/users.service.ts
│
├── store/
│   ├── auth.store.ts            # accessToken (memory), user, setToken, logout
│   └── ui.store.ts
│
├── shared/
│   ├── constants/
│   │   ├── routes.ts            # ROUTES — all path strings
│   │   ├── queryKeys.ts         # QUERY_KEYS — all TanStack keys
│   │   ├── httpHeaders.ts       # HTTP_HEADERS (e.g. x-suppress-toast)
│   │   └── storageKeys.ts
│   ├── lib/
│   │   ├── cn.ts
│   │   └── date.ts              # formatDate, formatDateTime, timeAgo
│   └── types/
│       ├── api.ts               # ApiError, PaginatedResponse
│       ├── auth.ts              # AuthUser, AuthTokenResponse
│       └── user.ts
│
├── styles/globals.css           # Tailwind v4 + CSS variable color tokens
└── validations/
    ├── auth.schema.ts
    └── users.schema.ts
```

---

## Auth Flow

**Access token** → in-memory only (`tokenStorage.ts` module-level variable). Lost on page refresh — the silent refresh recovers it.

**Refresh token** → httpOnly cookie set by the backend. Browser sends it automatically.

### Silent Refresh (in `apiClient.ts`)
```
Request → 401
  ↓
Refresh in progress? → queue request, retry after
Not refreshing → POST /auth/refresh (cookie auto-sent)
  ↓
Success → store new access token, retry queued requests
Fail    → clear token, redirect to /login
```

### Setting token after login
```ts
useAuthStore.getState().setToken(accessToken); // updates memory + Zustand
```

### Logout
```ts
useAuthStore.getState().logout();              // clears memory + Zustand
window.location.assign(ROUTES.LOGIN);          // hard redirect to reset state
```

### Route guard (`ProtectedLayout.tsx`)
- No token → redirect to `/login`
- Has token → calls `useMeQuery()` → interceptor silently refreshes if needed
- `isLoading` → renders `<PageLoader />`
- `isError` → redirects to `/login`

---

## Patterns

### Adding a New Resource (e.g. `products`)

```
1. src/shared/types/product.ts          → interface Product
2. src/shared/constants/queryKeys.ts    → add QUERY_KEYS.products.*
3. src/shared/constants/routes.ts       → add ROUTES.PRODUCTS
4. src/services/products/products.service.ts
5. src/queries/products/useProductsQuery.ts
6. src/queries/products/useProductQuery.ts
7. src/queries/products/useCreateProductMutation.ts
8. src/validations/products.schema.ts   → Zod schema + export inferred type
9. src/pages/products/ProductsPage.tsx
```

### Service pattern
```ts
export const productsService = {
  async getAll(params?: PaginationParams): Promise<PaginatedResponse<Product>> {
    const { data } = await apiClient.get<PaginatedResponse<Product>>("/products", { params });
    return data;
  },
};
```

### Query hook pattern
```ts
export function useProductsQuery(params?: PaginationParams) {
  return useQuery({
    queryKey: QUERY_KEYS.products.list(params),
    queryFn: () => productsService.getAll(params),
  });
}
```

### Mutation pattern
```ts
export function useCreateProductMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: productsService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.products.all });
      toast.success("Product created.");
    },
  });
}
```

### Form pattern
```tsx
const form = useForm<CreateProductFormData>({
  resolver: zodResolver(createProductSchema),
  defaultValues: { name: "" },
});

return (
  <Form {...form}>
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <ErrorMessage message={error} />
      <FormInput control={form.control} name="name" label="Name" />
      <ButtonLoader type="submit" loading={form.formState.isSubmitting} loadingText="Saving...">
        Save
      </ButtonLoader>
    </form>
  </Form>
);
```

### Suppress toast for a specific request
```ts
apiClient.get(url, { headers: { [HTTP_HEADERS.SUPPRESS_TOAST]: "1" } });
```

---

## Color Tokens (use these, never palette colors)

| Token | Use for |
|---|---|
| `bg-background` / `text-foreground` | Page background, body text |
| `bg-primary` / `text-primary-foreground` | Primary buttons, actions |
| `bg-muted` / `text-muted-foreground` | Subtle backgrounds, helper text |
| `bg-destructive` / `text-destructive` | Errors, delete actions |
| `bg-card` / `text-card-foreground` | Card surfaces |
| `bg-accent` / `text-accent-foreground` | Hover states |
| `border-border` | All borders |
| `bg-input` | Input backgrounds |

---

## Conventions

- Named exports everywhere except route components (React Router requires default)
- No barrel `index.ts` inside feature folders — import directly from the source file
- Zod schemas: `camelCase + Schema` → `createProductSchema`; inferred types: `PascalCase + FormData` → `CreateProductFormData`
- Constants: `SCREAMING_SNAKE_CASE` — `ROUTES`, `QUERY_KEYS`
- Component files: `PascalCase.tsx`; service/hook/util files: `camelCase.ts`

---

## Entities in This Template

| Entity | Service | Query hooks | Types | Validation |
|---|---|---|---|---|
| auth | `services/auth/auth.service.ts` | `queries/auth/useMeQuery.ts` | `shared/types/auth.ts` | `validations/auth.schema.ts` |
| users | `services/users/users.service.ts` | `queries/users/use*Query.ts` | `shared/types/user.ts` | `validations/users.schema.ts` |

_Update this table when you add a new entity._
