# AGENTS.md

Guidance for coding agents working on the Nucarbon site. Setup, environment variables, the API
list, the Firestore layout and the deploy checklist are in `README.md`; this file covers the
conventions and invariants that are not obvious from the code.

## Stack

- Astro 6 with `@astrojs/netlify`. Pages are static unless they export `prerender = false`
  (`/projetos`, `/projetos/[slug]`, `/app/projetos` redirect, `sitemap-projetos.xml`,
  `/certificados/[id]` and `/certificados/[id].pdf`).
- SCSS in component `<style lang="scss">` blocks plus `src/styles/{global,app}.scss`.
- Firebase Auth in the browser, `firebase-admin`/Firestore on the server, Netlify Functions v2 for
  `/api/*`. Payments: Stripe Embedded Checkout (`stripe` on the server, `@stripe/stripe-js` in the
  browser). Production pairs Firebase `nucarbon-page` with live Stripe keys; local, deploy
  previews and branch deploys pair `nucarbon-homolog` with the sandbox. The tracked `.env` is
  homolog's; production overrides it in Netlify (README).
- Node ≥ 22.7. Tests are plain `node --test` suites run with `--experimental-transform-types`, so
  they import `.ts` sources directly.
- The brand is spelled **Nucarbon** (never "NuCarbon"). UI copy is Brazilian Portuguese; code,
  identifiers and comments are English.

## Commands

```sh
npm run dev            # astro dev
npm run dev:netlify    # netlify dev on :8888 (functions + SSR)
npm run format         # prettier --write .   (format:check in CI/pre-deploy)
npm run check          # astro check — must stay at 0 errors, 0 warnings, 0 hints
npm test               # node --test tests/*.test.mjs
npm run build
npm run seed -- --project <firebaseProjectId> [--apply]
```

Before handing work back, run `format:check`, `check`, `test` and `build`.

**Never run `npm run build` while a dev server is running**: it breaks the running server (CSS and
script 404s) until it is restarted.

## Layering

| Path                | Runs in                                  | Rules                                                                                                                                                         |
| ------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/**`        | Server, browser and Node tests           | Value imports use explicit `.ts` extensions. No `astro:*`, no `import.meta.env`, no imports from `server`, `scripts` or `components` (type imports included). |
| `src/server/**`     | Server only (SSR pages, functions, seed) | Reads config from `process.env`. Same `.ts` import rule as `lib`, because tests and the seed load it directly.                                                |
| `src/scripts/**`    | Browser only                             | Never imports from `src/server`.                                                                                                                              |
| `src/types/app.ts`  | Shared                                   | Domain types and API request/response contracts.                                                                                                              |
| `netlify/functions` | Netlify                                  | Only `api-*.ts` handlers. Shared code goes in `src/server`; a `_helper.ts` here would be deployed as a function.                                              |
| `src/data/site.ts`  | Shared                                   | Brand name, nav links (`mainNav`, `footerNav`, `solutionNav`), contact info.                                                                                  |
| `src/data/flags.ts` | Components and browser scripts           | Build-time feature flags (`features.*`) from `PUBLIC_FEATURE_*`, default off; changing one needs a rebuild.                                                   |

### Server building blocks (`src/server`)

- `http.ts`: every handler is `export default route({ GET, POST }, { auth, errorMessage })`.
  `route` answers 405 with `Allow` before checking auth, maps `HttpError` to its status and logs
  anything else with `console.error` before returning a generic 500. Use `json()` (adds
  `cache-control: no-store`) and `readJsonBody()` (415/413/400). `requireUser` returns 401 only for
  token errors; Firebase misconfiguration is a 500.
- `ids.ts` (UUID/slug checks), `schema.ts` (`validateDocument`, `isEnumValue`,
  `certificateToJSON`), `repository.ts` (`readProjects`, `readProjectBySlug`, `readProjectsByIds`,
  `readCommunityPosts`, `readCertificate`, `readUserCertificates`; bad records are skipped and
  logged, not 500s), `calculator.ts`.
- `checkout.ts`: `createCheckout` (idempotent order + Checkout Session), `getOrder` (settles a
  pending order against Stripe), `applySessionUpdate` (the only place that marks an order paid and
  issues its certificate, in one transaction; used by the webhook and by `getOrder`), and the pure
  `sessionOutcome`/`sessionParams`. Session parameters must derive only from the stored order:
  they are sent with a Stripe idempotency key, and different parameters on a retry are an error.
- `stripe.ts` (lazy client; a live key and the production project if and only if
  `STRIPE_LIVE_MODE=true`) and
  `stripe-webhook.ts` (`createStripeWebhookHandler(verify, apply)`: raw body, signature first).
  The Stripe SDK pins its API version: read its types before using a parameter (e.g. `ui_mode`
  is `'embedded_page'` and the method list is `allowed_payment_method_types`).
- `share-image.ts` (pure: `shareImageView` → satori tree → SVG/PNG; flexbox only, no "₂" glyph in
  Kollektif; exports the `row`/`column`/`text`/`image`/`co2e` primitives, `renderTreeSvg` and
  `svgToPng`) and `share-image-assets.ts` (Vite-only `?inline` fonts, logo and resvg wasm; tests
  read the files with fs, see `tests/image-helpers.mjs`).
- `certificate-image.ts`: `certificateView` → satori tree (A4 landscape, QR code from `uqr`) →
  PNG → one-page PDF (`pdf-lib`). Same constraints and assets as the share images.

### Browser building blocks (`src/scripts`)

- `auth.ts`: `currentUser()`, `onUserChange`, `signInAndSyncDraft` (a failed draft save does not
  fail the sign-in), `signOutUser`, `loginUrl(returnTo)`, `requireSignedIn`.
- `api.ts`: `authorizedFetch` (fresh ID token per call, one retry on 401), `getJson`, `postJson`,
  `ApiError { status, code }` (`code` is the server's `error` text). Do not hand-roll `fetch`
  with tokens.
- `checkout/checkout-page.ts` (mounts Embedded Checkout, then follows `/checkout?pedido=<id>`
  after Stripe's redirect) and `checkout/stripe.ts` (`loadStripeClient`; Stripe.js always comes
  from js.stripe.com, never bundled).
- `dom.ts` (`setText`, `requireElement`, `cloneTemplate`, `wireModal` for every `<dialog>`),
  `user-display.ts` (`renderUser`, `renderGuest`), `checkout/storage.ts` (validated reads of the
  checkout keys).
- Dynamic lists render from a `<template>` holding the real Astro component, filled by a script
  (e.g. `ProjectCard.astro` + `scripts/projects/project-card.ts` `fillProjectCard`). Keep SSR and
  client-rendered cards on the same component.

### Shared logic (`src/lib`)

- `format.ts` is the only place numbers, money, dates and places are formatted (`formatTonnes`,
  `formatMoney(cents)`, `formatPercent`, `formatPlace`, `formatMetric` → `null` for unknown
  metrics, …). Tonnes show 0–2 decimals ("4,8").
- `calculator/`: `answers.ts` (`SUPPORTED_ANSWERS`, `DISTANCE_KM`, `isCalculatorAnswers`,
  `parseAnswers`, used by both client and server validation), `flow.ts`, `calculate.ts`,
  `coefficients.ts`, `categories.ts`, `tips.ts`, `share.ts` (`encodeShareCode`/`decodeShareCode`,
  share URLs and image sizes).
- `checkout/amount.ts` (`calculateAmount`, `QUANTITY_TREES`, `PRICE_PER_TREE_CENTS` = R$ 30 per
  muda for every project, `CONTRIBUTION_PERCENTAGES`), `checkout/trees.ts` (`treesForTonnes`,
  `tonnesForTrees`), `certificates.ts` (`CERTIFICATE_VALIDITY_MS` = 365 days,
  `isCertificateActive`, `supportSummary` for the dashboard, `certificatePath`, `certificateNumber`),
  `urls.ts` (`safeReturnTo`, `loginPath`), `projects.ts` (`projectPath`, `projectCardView`,
  `setProjectsCacheHeaders`), `share-links.ts` (`withShareUtm`, `shareMessage`,
  `socialShareHref`), `cache.ts` (`setDeterministicCacheHeaders` for URL-determined responses).

## Invariants — do not change

- Page URLs, including the `/app/projetos` → `/projetos` 301, and API paths. Above all
  `/certificados/<id>`: it is printed in every certificate's QR code.
- Landing anchors `#quem-somos #solucoes #creditos-carbono #time #faq #contato` and project-page
  anchors `#sobre #especies #localizacao #impactos #linha-do-tempo #metodologia #documentos`.
- `nucarbon:*` localStorage/sessionStorage keys.
- Firestore enum values and the numeric storage codes in `src/server/calculator.ts` (stored data
  depends on them; never renumber — a test checks they cover `SUPPORTED_ANSWERS`). This includes
  `MetricType` 3/4 and the stored status strings of orders and certificates.
- Issued certificates are never edited: trees and tonnes are frozen at order time, so a change
  to `treeAbsorption` or a project's price only affects new orders.
- Contact form field names `nome email assunto mensagem` (the Apps Script reads them).
- Emission factors in `lib/calculator/coefficients.ts` are product decisions, not refactor targets.
  Their sources are in `docs/fatores-de-emissao.md`; update it with any change.
- Share code v1 tables in `lib/calculator/share.ts` (shared links depend on them; a new option
  means a version 2 code).

## Styling

All tokens live in `src/styles/global.scss`. **No raw hex/rgb/`white`, px radii, raw shadows or
raw-px media queries anywhere else.** The one exception is `SHARE_IMAGE_PALETTE` in
`src/server/share-image.ts`: satori cannot read CSS variables, so it mirrors the tokens and a test
keeps the values equal.

- Colors: `--color-primary` (#2e7d32), `-dark`, `-soft`, `-tint`, `--color-on-primary`; neutrals
  `--color-bg`, `--color-surface(-muted)`, `--color-border(-strong)`, `--color-text(-muted|-subtle)`,
  `--color-on-dark(-muted|-line)`; feedback `--color-success*`, `--color-warning*`,
  `--color-danger*`, `--color-overlay`.
- Fonts: `--font-sans` (body), `--font-display` (Kollektif, headings at 700 — the Bold file is
  registered, so no faux bold), `--font-mono`.
- Scales: `--spacing-2xs…2xl`, `--radius-xs…xl|pill|round`, `--shadow-sm|card|raised|header`,
  `--container-max`, `--container-gutter`, `--header-height`, `--z-sticky|header|modal`,
  `--transition-fast|base`.
- Utilities: `.container`, `.page` (clears the fixed header), `.section`, `.surface`, `.eyebrow`,
  `.visually-hidden`.
- Breakpoints (`_breakpoints.scss`): xs 480, sm 600, md 768, lg 900, xl 1120. In components:

  ```scss
  @use '../../styles/mixins' as mx; // relative path from the component
  @include mx.up(md) { … }          // also mx.down(), mx.between()
  ```

  `_mixins.scss` also has `visually-hidden`, `focus-ring`, `surface($radius)` and
  `reduced-motion`.

## Components

Reuse before adding. Primitives in `src/components/ui`:

- `Button`: variants `primary | outline | ghost | primary-inverse | outline-inverse`, sizes
  `sm | md | lg`, `block`. Renders `<a>` when `href` is set; otherwise `<button>` with
  `type="button"` by default — pass `type="submit"` explicitly for forms. Extra attributes pass
  through.
- `Logo` (`tone`, `size`, `href`; parents may set `--logo-color`), `UserAvatar`, `Badge`,
  `IconTile`, `Breadcrumbs` (also emits JSON-LD), `SectionHeader`, `PageHeader`, `FeatureList`
  (`marker: check | dot | arrow`), `Card`, `CTA`, `Accordion` (native `<details>`), `TeamMember`,
  `Skeleton`, `LoadingState`.
- `layout/SiteHead` owns all `<head>` metadata (canonical, OG/Twitter with absolute image URLs,
  `noindex`, favicon, font) for every layout. `Header`, `HeaderAccount`, `Footer` are shared by the
  site, solutions and calculator; do not fork copies.
- Only one `h1` per page (`LoginForm` takes `headingLevel` because the modal is on every page).
- Images go through `astro:assets` (`Image`/`getImage`); inline icons use `currentColor` and
  `aria-hidden="true"`.

### Calculator icons

`src/components/calculator/icons.ts` maps each `IconName` to a Material Symbols Outlined glyph
(FILL 0, wght 400, GRAD 0, **opsz 24**), stored as `{ symbol, path }` and drawn by
`CalculatorIcon.astro` in `viewBox="0 -960 960 960"` with `fill="currentColor"`. No runtime
dependency.

- To add or swap an icon, copy the `d` attribute from
  `https://raw.githubusercontent.com/google/material-design-icons/master/symbols/web/<symbol>/materialsymbolsoutlined/<symbol>_24px.svg`.
  The `material-symbols` npm package ships opsz 48 paths, which do not match.
- `home` → `house` and `house` → `home` are crossed on purpose (detailed house for "Casa grande",
  plain for "Casa pequena").
- A test asserts every entry has a symbol name and contains path data only (no SVG markup).

## Seed data

`scripts/seed.mjs` with fixtures in `scripts/seed/fixtures.mjs` is the content that fills a fresh
production database — it is not demo code to delete. It dry-runs by default, refuses to run unless
`--project` equals `FIREBASE_PROJECT_ID`, validates every document with `validateDocument`, and in
one transaction creates missing docs and fills only absent fields (idempotent).

**Never run `--apply` without explicit approval from a maintainer.**

## Repository rules

- `.env` is intentionally tracked (it holds only public `PUBLIC_*` values and the project id, all
  for `nucarbon-homolog` and the Stripe sandbox).
  Server credentials belong in the ignored `.env.local`. Never print or commit secret values.
- `google-apps-script/Code.gs` is deployed by hand; changes to it need a manual redeploy.
- Commit only when asked; do not push to `main`.
- The filesystem is case-insensitive: avoid case-only renames.

## Known open items

- Contributions are sold in mudas at a code constant (`PRICE_PER_TREE_CENTS`); the old
  `pricePerTonneCents` field still sits on existing project documents but is no longer read.
- `treeAbsorption = 0.15` t/tree/year looks high (published figures are ~0.02). It converts a
  footprint into mudas and sets the tonnes each muda carries on orders and certificates
  (`treesForTonnes`, `tonnesForTrees`).
- Payments: refunds do not revoke certificates yet (`status: 'revoked'` exists for that); guest
  checkout ("pay first, sign in after") and claiming by email are not built, although orders and
  certificates already allow a null `ownerUid`; a settled payment adds its mudas to the project's
  `treesSupported` (the card's progress toward `treeGoal` and the page's "Árvores apoiadas"), counts
  a new account in `participants`, puts it first in `recentSupporters` (the latest 3 with a
  photo; the page shows them plus "+ N" for every other participant; the `key` stays server-side;
  a photoless or `hideSupporter` opt-out order counts the account but removes it from the avatars) and purges the `projects` CDN cache tag.
  `treesPlanted`/`carbonTonnes` are null until measured (a legacy 0 also hides them).
- Sandbox orders and certificates created before `nucarbon-homolog` existed are still in
  production's `orders`/`certificates` and verify like real ones; delete them before launch.
- Seed copy still contains placeholders ("Projeto ilustrativo", "Município não informado").
- Confirm after a deploy that `netlify.toml` security headers reach SSR responses.
- `netlify dev` shows Astro's default 404 page.
- The `AttentionCallout` "!" and the `/app` navigation icons are not yet Material Symbols.
