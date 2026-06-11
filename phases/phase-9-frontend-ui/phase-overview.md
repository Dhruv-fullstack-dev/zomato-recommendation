# Phase 9 — Frontend UI

## Objective

Build the complete production-ready frontend for the AI Restaurant Recommendation Platform using Next.js 16 App Router, Tailwind CSS v4, React Hook Form, TanStack Query, and Framer Motion.

## Pages

| Route | Type | Description |
|-------|------|-------------|
| `/` | Static | Landing page with hero, feature highlights, CTA |
| `/recommend` | Client | Search form + live results with URL persistence |

## Component Tree

```
app/
  layout.tsx           — Providers wrapper (QueryClientProvider)
  providers.tsx        — TanStack Query singleton
  page.tsx             — Landing page
  recommend/
    page.tsx           — Recommendation page (Suspense boundary)

components/
  layout/
    header.tsx         — Sticky nav + dark mode toggle
    footer.tsx         — Simple branded footer
  search/
    recommendation-search-form.tsx  — React Hook Form + Zod
    location-input.tsx              — Typeahead from /api/metadata/locations
    rating-selector.tsx             — Native select (3.0–5.0)
    cuisine-selector.tsx            — Populated from /api/metadata/cuisines
    price-range-selector.tsx        — Toggle button group
  restaurant/
    restaurant-card.tsx             — Ranked card with animation
    restaurant-detail-drawer.tsx    — Slide-in panel with full details
  recommendation/
    ai-reasoning-block.tsx          — AI explanation panel
    recommendation-results.tsx      — Results list + drawer controller
  feedback/
    loading-state.tsx               — Skeleton cards (count configurable)
    error-state.tsx                 — Error panel with retry / new search
    empty-state.tsx                 — Empty results with suggestions
  shared/
    button.tsx                      — Variant/size system
    card.tsx                        — Card / CardHeader / CardContent / CardFooter
    badge.tsx                       — Variant badges
    skeleton.tsx                    — Pulse skeleton
    drawer.tsx                      — Framer Motion slide-in drawer

hooks/
  use-recommendations.ts   — useMutation wrapping POST /api/recommendations
  use-locations.ts         — useQuery wrapping GET /api/metadata/locations
  use-cuisines.ts          — useQuery wrapping GET /api/metadata/cuisines

lib/
  api-client.ts    — Typed fetch wrapper with ApiError class
  query-keys.ts    — Centralised TanStack Query key factories
```

## New Dependencies

| Package | Purpose |
|---------|---------|
| `@tanstack/react-query@^5` | Server state management, caching, mutations |
| `react-hook-form@^7` | Performant form state with validation |
| `@hookform/resolvers@^5` | Zod adapter for React Hook Form |
| `framer-motion@^12` | Page transitions and card entry animations |
| `happy-dom` (dev) | Component test environment (replaces jsdom, avoids ESM conflict) |

## Design System

- **Colors**: CSS custom properties (light + dark) — `--primary: #f97316` (orange), semantic tokens
- **Dark mode**: Class-based via `@variant dark (&:where(.dark, .dark *))` — toggled by Header, persisted in localStorage
- **Typography**: Geist Sans (Next.js font)
- **Animations**: Framer Motion entry animations on cards (staggered by rank index)
- **Responsive**: Mobile-first, single-column on mobile, 2-column grid on sm+

## Test Summary

| Suite | Files | Tests |
|-------|-------|-------|
| Component — search form | 1 | 7 |
| Component — restaurant card | 1 | 8 |
| Component — recommendation results | 1 | 8 |
| Component — feedback states | 1 | 13 |
| Component — drawer | 1 | 5 |
| Hook — use-recommendations | 1 | 5 |
| **Phase 9 total** | **6** | **46** |
| Phase 1–8 carryover | 43 | 551 |
| **Grand total** | **49** | **598** |
