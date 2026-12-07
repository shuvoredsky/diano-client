# DIANO Customer Storefront (`diano-client`) — Project Progress

## Current Status
- **Active Phase:** Phase 0 — Architecture & Implementation Planning (**COMPLETE — Awaiting Owner Approval to Start Phase 1**)
- **Repository:** `diano-client/` (docs only; no app code, no `npm install`, no `git init` yet)

---

## Phase Tracker

| Phase | Title | Status | Notes |
|---|---|---|---|
| **Phase 0** | Plan Only (`CLIENT_PLAN.md`, `BACKEND_GAPS.md`, `PROJECT_PROGRESS.md`) | **DONE** | Server (`openapi.json`, 278 ops) & Admin patterns audited; all endpoints & gaps evidenced |
| **Phase 1** | Scaffold (Next.js 16, TS strict, Tailwind 4, shadcn/ui, Query, RTK, Axios, Tests, CSP) | PENDING | Starts after owner says `continue` |
| **Phase 2** | Design System + Shell (Mint tokens, Light/Dark, Header, MegaMenu, Footer, Cards) | PENDING | |
| **Phase 3** | Home + CMS Static Pages + Flash Sales | PENDING | |
| **Phase 4** | Catalog (Listing, Search, Categories, Sections, Product Detail, Reviews) | PENDING | |
| **Phase 5** | Auth + Account (BFF, Refresh, Email/Phone UI, Profile, Addresses, Orders, Returns, Wishlist, Notifications) | PENDING | |
| **Phase 6** | Cart + Checkout + Payments (COD & SSLCOMMERZ, `/payment/result`) | PENDING | |
| **Phase 7** | Polish + Hardening (Playwright E2E mocked, Lighthouse, A11y, Security) | PENDING | |
| **Phase 8** | Deploy + AI Extension Hooks | PENDING | |

---

## Phase 1 Log — Scaffold & Core Infrastructure
- **Completed:** Next.js `16.4.6` (aligned with `diano-admin`; App Router, React `19.3.1`, TypeScript `5.9.3` with `strict: true` + `noUncheckedIndexedAccess: true`, Tailwind CSS `4.3.3` via `@tailwindcss/postcss`), `shadcn/ui` (`4.24.1`, 18 base components), same-origin `/api/proxy/[...path]` Route Handler with CSRF & first-party guest cookie relay, OpenAPI generated types (`src/lib/api/generated/schema.d.ts`), DIANO mint/pastel light & dark tokens, `Hind Siliguri` + `Plus Jakarta Sans` fonts, `MoneyText`, `DateText`, `sanitizeHtml`, `isSafeUrl`, Vitest + Playwright smoke E2E.
- **Installed Runtime Versions (`package.json`):** `next@16.4.6`, `react@19.3.1`, `react-dom@19.3.1`, `axios@^1.22.0`, `@tanstack/react-query@^5.108.6`, `react-hook-form@^7.93.0`, `zod@^4.6.7`, `@hookform/resolvers@^7.0.12`, `@reduxjs/toolkit@^2.16.0`, `react-redux@^9.3.1`, `framer-motion@^15.0.1`, `socket.io-client@^4.8.4`, `isomorphic-dompurify@^4.10.0`, `next-themes@^0.4.6`, `lucide-react@^1.88.0`, `clsx@^2.1.1`, `tailwind-merge@^3.7.3`, `class-variance-authority@^0.7.1`, `sonner@^2.0.8`, `embla-carousel-react@^8.6.0`, `@base-ui/react@^1.9.0`, `shadcn@^4.24.1`.
- **Installed Dev Versions (`package.json`):** `typescript@^5.9.3`, `tailwindcss@^4.3.3`, `@tailwindcss/postcss@^4.3.3`, `tw-animate-css@^1.4.0`, `eslint@^10`, `eslint-config-next@16.4.6`, `@tanstack/react-query-devtools@^5.108.6`, `openapi-typescript@^7.13.0`, `vitest@^5.1.2`, `@vitejs/plugin-react@^6.3.1`, `jsdom@^31.0.1`, `@testing-library/react@^16.3.3`, `@testing-library/jest-dom@^8.0.0`, `@testing-library/user-event@^14.6.14`, `@playwright/test@^1.65.2`, `@axe-core/playwright@^4.14.1`, `@next/bundle-analyzer@^16.4.6`, `prettier@^3.10.2`, `prettier-plugin-tailwindcss@^0.8.1`, `cross-env@^10.1.0`.
- **Skipped / Notes:** `date-fns` intentionally omitted (`DateText` uses built-in `Intl.DateTimeFormat` with `Asia/Dhaka`); `shadcn` v4 registry omitted legacy `form` component (uses React Hook Form + Zod + `label`/`input` directly).
