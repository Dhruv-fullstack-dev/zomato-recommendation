# Phase 9 — Implementation Notes

## Next.js 16 App Router specifics

- All interactive components require `'use client'` at the top of the file.
- `useSearchParams()` in the `/recommend` page is wrapped in `<Suspense>` because it opts the component into dynamic rendering and requires a suspense boundary per Next.js 16 docs.
- `startTransition(() => setDark(...))` in `Header` is used to satisfy the React Compiler lint rule `@next/next/no-sync-scripts` — calling setState synchronously in an effect triggers a warning in React 19 concurrent mode.

## React Hook Form + Zod v4 with transform pipeline

The `minRating` field on the search schema uses a `.transform(Number).pipe()` chain:

```ts
minRating: z.string().min(1, '...').transform(Number).pipe(z.number().min(0).max(5))
```

This means the **input type** is `string` (HTML select always returns strings) and the **output type** is `number`. React Hook Form's `useForm<TFieldValues, TContext, TTransformedValues>` generic must be split:

```ts
useForm<SearchFormInput, unknown, SearchFormValues>({
  resolver: zodResolver(SearchSchema),
})
```

Where `SearchFormInput = z.input<typeof SearchSchema>` and `SearchFormValues = z.output<typeof SearchSchema>`.

`PriceRangeSelector` uses `Control<T, any, any>` (with explicit `any` for the third param) so it accepts any transformed-values context without a type mismatch.

## TanStack Query v5

- `useRecommendations` is a `useMutation` — the recommendation request is a user action (POST), not a background fetch.
- Location and cuisine queries are `useQuery` with `staleTime: 30_000` and `staleTime: 5_60_000` respectively — these rarely change and aggressive refetching wastes API calls.
- `QueryClient` is created inside a `useState` initializer in `providers.tsx` to avoid re-creation on re-renders while still being per-component-tree (safe for concurrent mode).

## Framer Motion entry animations

Cards are staggered by `delay: rank * 0.06` so results appear sequentially as they render. The delay is bounded by rank (1–10 = 60ms–600ms) which keeps the animation fast while still being perceptible.

## Dark mode

Tailwind v4 class-based dark mode is configured in `globals.css`:
```css
@variant dark (&:where(.dark, .dark *));
```

The `Header` applies `document.documentElement.classList.toggle('dark', isDark)` on mount and on toggle, and persists the preference to `localStorage` under `'theme'`.

Initial state defaults to `false` (light) to avoid SSR hydration mismatch — the `useEffect` on mount reconciles to the real preference.

## ESM/CJS conflict — jsdom vs happy-dom

`jsdom@29.1.1` depends on `html-encoding-sniffer@6.0.0` which uses CJS `require()` to load `@exodus/bytes@1.15.1` — an ESM-only package. This crashes the jsdom environment setup in Vitest workers before any transform can intercept it.

Fix: All component tests use `// @vitest-environment happy-dom` and `happy-dom` is added as a dev dependency. Happy-dom is entirely ESM-native and has no CJS/ESM conflict.

## API client type safety

`apiClient` in `src/lib/api-client.ts` wraps all three backend endpoints. The `ApiError` class carries `code` (backend error code), `message`, and HTTP `status` — allowing the UI to distinguish rate-limit errors (429) from validation errors (400) from server errors (500) if needed.

## URL persistence in /recommend

The search form persists its values to the URL via `router.replace()` on submit. This enables:
- Bookmarking searches
- Sharing URLs with pre-filled form
- Back/forward navigation restoring state

On mount, `parseSearchParams()` reads URL params and `useEffect` auto-submits if params are present.
