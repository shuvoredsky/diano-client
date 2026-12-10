# DIANO Customer Storefront (`diano-client`)

Next.js 16 App Router customer storefront for the DIANO e-commerce platform (BDT `৳`, `Asia/Dhaka` timezone, light + dark mode).

## Quick Start

```bash
cp .env.example .env.local
npm install
npm run api:types
npm run dev
```

App runs on `http://localhost:3000` and proxies browser API calls through same-origin `/api/proxy/*` to `API_BASE_URL` (`diano-server` on port `5000` in dev).

## Scripts

- `npm run dev` — Start dev server on port `3000`
- `npm run build` — Production build
- `npm run start` — Start production server on port `3000`
- `npm run typecheck` — TypeScript strict check (`tsc --noEmit`)
- `npm run lint` — ESLint (`0` warnings policy)
- `npm test` — Run Vitest unit test suite
- `npm run test:watch` — Vitest watch mode
- `npm run test:e2e` — Run Playwright mocked E2E tests (`chromium-dev` + `chromium-prod-smoke`)
- `npm run test:e2e:webkit` — Run Playwright WebKit critical flows (`npx playwright install webkit` required)
- `npm run test:live` — Opt-in read-only live backend contract smoke (`LIVE_API_BASE_URL=...`)
- `npm run bundle:report` — Print per-route initial JS gzip sizes
- `npm run check:budget` — Enforce strict initial JS budgets (`<= 200 KB` public, `<= 250 KB` transactional)
- `npm run check:contrast` — Verify WCAG AA contrast ratios for brand tokens in light & dark modes
- `npm run perf:lighthouse` — Run Lighthouse audit against local production build + mock API
- `npm run api:types` — Regenerate `src/lib/api/generated/schema.d.ts` from `../diano-server/openapi.json`
- `npm run analyze` — Bundle analyzer build
- `npm run format` — Format codebase with Prettier

## Environment Variables (Names Only)

- `NEXT_PUBLIC_SITE_URL` — Public storefront origin
- `NEXT_PUBLIC_API_BASE_PATH` — Same-origin proxy base path (`/api/proxy`)
- `NEXT_PUBLIC_SOCKET_URL` — Socket.IO server origin
- `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` — Optional Cloudinary cloud name
- `NEXT_PUBLIC_ENABLE_PHONE_AUTH` — Feature flag (`false` until backend `GAP-C1`/`GAP-C2`)
- `API_BASE_URL` — Server-only upstream URL to `diano-server`

## Folder Overview

- `src/app/` — App Router routes (`(shop)` public routes, `api/proxy` same-origin API proxy, `api/health`)
- `src/components/ui/` — `shadcn/ui` primitives
- `src/components/shared/` — `MoneyText`, `DateText`, `ThemeToggle`
- `src/lib/` — HTTP clients (`browser-client`, `server-client`), auth token store, formatters, sanitizers, generated OpenAPI types
- `src/providers/` — `ThemeProvider`, `StoreProvider`, `QueryProvider`
- `src/store/` — Minimal Redux Toolkit store (`authSession`, `ui`)
- `docs/` — `CLIENT_PLAN.md`, `BACKEND_GAPS.md`, `BACKEND_TASKS_BEFORE_DEPLOY.md`, `DEPLOY_CLIENT.md`, `FEATURES.md`, `PERFORMANCE.md`, `LIVE_INTEGRATION.md`, `THEMING.md`, `MANUAL_TEST_CHECKLIST.md`, `AGENT_RULES.md`, `PROJECT_PROGRESS.md`
- `tests/` — Vitest unit tests (`tests/unit/`) and Playwright E2E (`tests/e2e/`)
