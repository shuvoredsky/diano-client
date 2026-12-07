# DIANO Customer Storefront (`diano-client`) — Agent Engineering Rules

1. **Working Directory Scope:** Work ONLY inside `diano-client/`. You may READ `../diano-server` and `../diano-admin`, NEVER edit them unless explicitly instructed. Always quote paths containing spaces.
2. **Secrets & `.env` Hygiene:** Never print `.env` values, API keys, tokens, or passwords. Before every commit/push, run `git ls-files | grep -i "\.env"` and verify ONLY `.env.example` is tracked.
3. **Command Timeout & No Loops:** Never run a command longer than 2 minutes. If a command hangs, kill it once and retry differently — never loop a hanging command.
4. **UTF-8 File Writes:** Never use PowerShell `>` redirection to write source or doc files (prevents UTF-16/BOM corruption). Always write clean UTF-8 files.
5. **No Invented Endpoints or Fields:** Every API endpoint, query param, request/response field, cookie, and Socket.IO event MUST be traced to `../diano-server/openapi.json` or `../diano-server/src/**`. Missing capabilities go in `docs/BACKEND_GAPS.md`.
6. **No Mock Data in `src/`:** Never put dummy/mock products, orders, or users in `src/`. E2E fixtures live ONLY under `tests/e2e/`.
7. **File Size & Import Boundaries:** Keep source files under ~300 lines. Features (`src/features/<name>/`) must NEVER import from other features; shared code belongs in `src/components/shared/` or `src/lib/`. Avoid barrel-file explosions.
8. **Zero Type/Lint Escapes:** `git grep -n "eslint-disable\|as any\|@ts-ignore" -- src` MUST return `0` matches. `npm run lint` MUST pass with `0` errors and `0` warnings.
9. **Testing Strategy:** Run unit tests per folder first (`npx vitest run tests/unit/<folder>`), then ONE full run (`npm test`). Always report real command output — never fabricate counts.
10. **UI Reference Rule:** If a visual reference screenshot exists (e.g., `docs/references/home-reference.png`), analyze it first, list what is feasible vs backend gap, edit ONLY the requested page, and treat it as a layout reference only (never copy third-party logos, brand names, or assets).
11. **Commits & Push Policy:** Commit per logical part ONLY after `npm run typecheck` and `npm run lint` pass. Never `--force` push, never embed tokens in git remote URLs, never modify git credential helpers. If a push fails, retry once then stop and report the exact error.
12. **Evidence Rule:** Every claim in a phase report MUST include `file:line`, commit hash, or real command output. "Done" without evidence is not done.

13. **Loading & Streaming Architecture:** Follow [`docs/LOADING_STRATEGY.md`](./LOADING_STRATEGY.md) on every page — Server Component shell with ISR cache (`revalidate: 300`), independent `<SectionBoundary>` (`Suspense` + `ErrorBoundary` + matching zero-CLS skeleton) per section, `<LazyOnView>` / `next/dynamic` for below-the-fold heavy client subtrees, `priority` ONLY on the first LCP hero image, and `buildCloudinaryUrl()` for Cloudinary assets.
