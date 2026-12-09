# Kim Ngoan Co., Ltd. – multi-site website

Corporate website of **Công ty TNHH Kim Ngoan** (Chơn Thành, Bình Phước, Vietnam). One Next.js
application serves a company landing hub and three sector sites, plus a small built-in CMS.

| URL | What it is | Theme scope |
| --- | --- | --- |
| `/` | Landing hub: hero slideshow of the three sectors, about, product showrooms, news, contact form + map | `.theme-hub` (Editorial Industrial – "Golden Harvest & Great Forest") |
| `/tin-tuc` | All news across sectors, filter `?nganh=phanbon\|lopxe\|satthep` | `.theme-hub` |
| `/chinh-sach-bao-mat` · `/dieu-khoan-su-dung` | Privacy policy and terms of use (required for the website notice on online.gov.vn), linked from every footer | `.theme-hub` |
| `/phanbon/**` | Fertilizer & crop-protection site: video hero, crop picker with suggestions, plant doctor, catalog, search, guides | `.theme-pb` ("Vườn Xanh") |
| `/lopxe/**` | Car-tyre site: full-width video hero, size finder, tiers, photo blocks, catalog, **quote-only** contact flow | `.theme-lopxe` (white, orange accent) |
| `/satthep/**` | Roofing sheet & steel site: video hero, quotation-document layout, weight calculators, photo blocks, catalog, quote-only flow | `.theme-satthep` (white/grey) |
| `/admin/**` | CMS on top of the backend: shared settings, products, categories, articles (rich news editor), page content, contact inbox, guided tours | admin UI (shadcn/ui) |

All visible copy is Vietnamese; code, comments and documentation are English.

---

## Tech stack

- **Next.js 16** (App Router, Turbopack, React 19 Server Components, Server Actions)
- **TypeScript 5** (strict)
- **Tailwind CSS v4** (`@theme` tokens in `src/app/globals.css`) + **shadcn/ui** (Radix primitives) for the admin
- **zod 4** – validation of settings, products, content and environment; public forms use the lighter `zod/mini`
- **TanStack Query 5** – admin data (categories, contact inbox, account)
- **Tiptap 3** – rich-text editor (product descriptions; news with images, YouTube, alignment…)
- **sanitize-html** (server) + **DOMPurify** (browser) – every rich-text HTML is cleaned with an allowlist
- **next/font/local** – self-hosted Be Vietnam Pro + Dancing Script (from `@fontsource/*` packages)
- **next/og** – generated Open Graph images
- **sonner** – toasts (`useNotify`) · **lucide-react** – icons
- Data: **Backend Phan Bon API** only (products, categories, news, contact, key/value content). The website has
  no database and writes nothing to disk.

Node.js ≥ 20.9 is required (developed on Node 22).

---

## Getting started

```bash
npm install
cp .env.example .env.local   # optional – every variable has a default
npm run dev                  # http://localhost:3000
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server (Turbopack) |
| `npm run build` | Production build (type-checks, prerenders SSG routes) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint (`eslint-config-next`) |
| `npx tsc --noEmit` | Type-check only |
| `npx knip` | Find unused files/exports (config in `knip.json`) |

Admin: open `/admin`, sign in with a **backend admin account** (username + password). The browser calls
`POST /api/v1/admin/auth/login` directly; the website itself keeps no session and no secret
(details: [`docs/AUTH-VA-BAO-MAT.md`](./docs/AUTH-VA-BAO-MAT.md)). Vercel set-up: [`docs/DEPLOY-VERCEL.md`](./docs/DEPLOY-VERCEL.md).

---

## Environment variables

Declared and documented in [`.env.example`](./.env.example). Server code reads them **only** through
`src/lib/env.ts` (and `NEXT_PUBLIC_SITE_URL` through `src/lib/site.ts`). `src/instrumentation.ts`
validates the configuration at start-up and logs every problem immediately.

| Variable | Required in prod | Description |
| --- | :---: | --- |
| `NEXT_PUBLIC_SITE_URL` | ✓ | Public origin without trailing slash. Drives `metadataBase`, canonical URLs, sitemap, robots, JSON-LD. Fallback in production: `https://kimngoan.com`; in dev: `http://localhost:3000`. |
| `CRON_SECRET` | ✓ (Vercel) | Random secret (≥ 16 chars). Protects `/api/media/warm` (daily photo pre-resize, `vercel.json` cron – Vercel sends it automatically). Unset → that endpoint is disabled (404). |
| `API_ORIGIN` |  | Backend Phan Bon API origin. Used by the server (public pages) **and** inlined at build time for the browser as `NEXT_PUBLIC_API_ORIGIN` (admin + contact form call the backend directly). Unset → `https://backend-phanbon-production.up.railway.app`; `off` → integration disabled. A trailing `/api/v1` is stripped. Public URL, not a secret. |

The only secret is `CRON_SECRET`; `AUTH_SECRET` and `BFF_MAX_BODY_BYTES` were removed (auth is done by the backend).

Platform-provided: `NODE_ENV`, `NEXT_RUNTIME` (read by Next.js / instrumentation).

---

## Folder structure

```
src/
├─ app/                              App Router (routes only – thin pages that compose components)
│  ├─ layout.tsx                     Root layout: <html>, fonts, root metadata, JSON-LD, Toaster
│  ├─ error.tsx · global-error.tsx   Root error boundaries
│  ├─ not-found.tsx                  Hub-styled 404
│  ├─ sitemap.ts · robots.ts         Generated sitemap.xml / robots.txt
│  ├─ opengraph-image.tsx · icon.svg · apple-icon.tsx
│  ├─ (hub)/                         Landing hub "/" and "/tin-tuc"      (layout: HubHeader/HubFooter)
│  ├─ (phanbon)/phanbon/             Fertilizer site under /phanbon       (layout: PbHeader/PbFooter, CMS metadata)
│  ├─ (verticals)/[site]/            Shared dynamic routes for /lopxe and /satthep (generateStaticParams)
│  ├─ admin/                         /admin/login + (protected)/ CMS pages, actions.ts (Server Actions)
├─ components/
│  ├─ hub/                           Landing hub: header, nav/, sections/, footer, ui.tsx
│  ├─ phanbon/                       Fertilizer site: header, hero, bulletin, plant doctor, catalog/…
│  ├─ verticals/                     Tyre & steel sites: v-header, homes, cards, calculators…
│  ├─ admin/                         CMS UI, guide/ (guide centre + interactive tours)
│  ├─ shared/                        Cross-site: garden backdrop, reveal, error view, map embed, product art…
│  └─ ui/                            shadcn/ui primitives
├─ constants/                        Static copy & reference data (hub home/nav, crop calendar, plant doctor…)
├─ types/                            Shared domain types (catalog.ts, phanbon.ts)
├─ hooks/                            Client hooks (use-scrolled, use-modal-menu, use-hide-on-scroll, use-notify)
├─ lib/
│  ├─ verticals.ts                   Company + sector-site defaults (contacts, SEO, colours)
│  ├─ env.ts · site.ts               Environment access, public URL helpers
│  ├─ seo.ts · site-name.ts · og.tsx Metadata helpers (titles, descriptions, socialMeta), OG image renderer
│  ├─ fonts.ts                       next/font/local definitions
│  ├─ api/ · backend/                HTTP core (transports, cache tags) and backend → app adapters
│  ├─ common/                        Key/value content: registry of `web.*` keys, server reader, browser writer
│  ├─ admin/                         Admin writes from the browser (products, news, local articles, images)
│  ├─ rich-text/                     Allowlists + sanitizers (server / browser), block → HTML converter
│  ├─ settings/ · products/ · articles/ · content/ · catalog-content/   zod schemas + server readers
│  ├─ data/                          Catalog access and the news source (getNews)
│  ├─ mock/                          Seed articles (Giới thiệu defaults) + search helpers
│  ├─ hub/home.ts                    Builds landing-hub view data on the server
│  ├─ auth/ · notify/ · logger.ts · crop-store.ts · ui.ts · utils.ts · format.ts
├─ services/                         One typed function per backend endpoint (+ multipart/upload helpers)
├─ validations/                      zod schemas of forms (contact, auth, category…)
├─ instrumentation.ts                Env validation on boot (logged with lib/logger.ts)
public/                              Static images and videos (garden/ backdrop set, photos/, decor/, videos/…)
docs/                                Auth & security, Vercel deploy, backend gaps, change notes (Vietnamese)
tools/garden-bg/gen.py               Procedural generator for public/garden/* backdrop images
tools/figma-import/                  Figma plugin that rebuilds the landing pages from exported data
design.md                            Design system notes (palettes, typography, section layouts)
```

---

## Architecture decisions

**Route groups instead of separate apps.** `(hub)`, `(phanbon)` and `(verticals)` each own a layout
(header, footer, theme class, metadata) while sharing one deployment, one design-token file and one
CMS. Group names never appear in URLs.

**One dynamic segment for two sector sites.** `/lopxe` and `/satthep` share `app/(verticals)/[site]`,
validated by `resolveSite()` in `lib/site-params.ts`. Each site still gets its own home layout
(`lopxe-home.tsx`, `satthep-home.tsx`) and theme. `dynamicParams = false` is set on `[site]/page.tsx`
and `[site]/tin-tuc/page.tsx` so unknown first segments return a server-rendered 404. It is deliberately
**not** set on the layout, because layout config cascades to child pages and would 404 products and
articles added from the admin after the build.

**Server Components by default, client leaves.** Pages and sections render on the server; only
interactive leaves are client components (slideshow, tabs, menus, forms, crop picker, calculators,
maps). Admin-only heavy panels (guide centre, tour runner) are loaded with `next/dynamic({ ssr: false })`.

**Theme scoping with CSS variables.** `globals.css` defines Tailwind v4 `@theme` tokens; each site wraps
its tree in `.theme-hub`, `.theme-pb`, `.theme-lopxe` or `.theme-satthep`, which remap colour, radius and
heading variables. Shared components read the variables, so one component renders in every brand.
A single type scale (`text-display … text-micro`) and button scale (`lib/ui.ts`: 36/44/52 px) apply
everywhere; `cn()` is configured with the custom scale so `tailwind-merge` does not drop colour classes.

**Sector-site media.** Photos and videos of the tyre and steel home pages live in `src/constants/lopxe-media.ts` `src/constants/satthep-media.ts` and `src/constants/phanbon-media.ts` (helpers in `src/constants/media.ts`); inner-page title photos in `src/constants/page-heads.ts`. Sources:
local files from `public/`, free Unsplash photos and Mixkit clips (both licences allow commercial use without
attribution). `MediaVideo` plays muted loops only while on screen, has a pause button and never autoplays for
visitors who prefer reduced motion. Before go-live, download the remote files into `public/lopxe/` and point the
config at them, and swap stock media for real shop photos when available.

**Garden backdrop.** The hub and fertilizer pages share a sticky, fixed image layer
(`components/shared/garden`) behind the content, with leaf frames that change softly per section.
The images are generated procedurally by `tools/garden-bg/gen.py` (no third-party imagery).

**Fonts.** Be Vietnam Pro is self-hosted via `next/font/local` as two families split by
`unicode-range` (Latin, Vietnamese) so only the needed files load; the Vietnamese family is listed first
in `--font-sans`. Dancing Script (quotes) is not preloaded.

**Website content = backend key/value (`/api/v1/common`).** Every editable text, image link, banner, slogan,
menu and list lives in the backend under a `web.*` key (17 groups, registry in `lib/common/registry.ts`).
The code keeps a DEFAULT for each group (`src/constants/*`, `lib/content/default-content.ts`, `lib/data/*`,
`lib/verticals.ts` – every one marked "⚠ DEFAULT … common key …"). Server components read
`getWebContent(key)` (`lib/common/server.ts`: one cached `GET /api/v1/common`, tag `common`, saved value merged
over the default and validated – default on missing/invalid/unreachable). The admin edits through dedicated
screens or the generic editor *Nội dung website* (`/admin/noi-dung-web`) and saves from the browser
(`lib/common/client.ts`). The website stores nothing.

**Single sources of truth.** Company name, hotline, address, opening hours, social links and per-site
SEO come from admin → *Thông tin chung* (common key, defaults in `lib/verticals.ts`); the fertilizer site reads
them too. News for every surface comes from `getNews({ site?, limit? })` (`lib/data/news.ts`).

**Articles (admin → *Bài viết*).** UI: `components/admin/article-manager.tsx` (list + side-peek editor).
- **News ("Tin tức")** is stored in the backend (`/api/v1/admin/news`). The body is **rich-text HTML** written with
  the article editor (`RichTextEditor profile="article"`): section headings H2–H4, bold/italic/underline/strike,
  highlight, sub/superscript, alignment, lists, quotes, tables, links, **images by link** (alt, caption, small /
  medium / full width) and **YouTube** videos. The HTML is sanitized with the same "article" allowlist when saving
  (`sanitize.client.ts`) and again when rendering (`sanitize.server.ts`); heading levels are renumbered so they never
  skip. Older posts written as blocks are converted to HTML when opened (`lib/rich-text/blocks.ts`).
- **"Giới thiệu" / "Dịch vụ"** (fertilizer only) are typed blocks – `p`, `h2`, `ul`, `quote`, `img` – stored in the
  key/value store (`web.{site}.articles`, `lib/admin/local-articles.ts`).
- Drafts never reach a public surface (lists, detail → 404, hub news, sitemap).
- **Images inside rich text** (product long description AND news): *Tải ảnh từ máy* shrinks the photo to WebP in
  the browser and stores it **as text** (`data:image/webp;base64,…`) inside the HTML – no upload API needed. Pages
  replace each one with a short cached URL `/anh-noi-dung/{san-pham|tin-tuc}/{slug}/{hash}.webp`
  (`lib/rich-text/inline-images.server.ts` + `app/anh-noi-dung/…/route.ts`), so the page stays light. Whole value
  ≤ 460 KB (backend multipart limit, measured) ≈ 3 images; images by link still work.
- Long product descriptions are collapsed by default with "Xem thêm mô tả" (`components/shared/collapsible-content.tsx`).
- **Live preview.** Modes *Soạn bài*, *Chia đôi* (default ≥ 1200 px) and *Xem trước*, desktop (1280 px) / phone
  (390 px). The preview is `/admin/xem-truoc` in an iframe: the editor posts the draft (`postMessage`, same origin and
  same window only), the frame sanitizes it again and renders it with the **same components as the live pages**.
- After every save/delete the browser asks the website to expire the public cache (`refreshPublicCacheAction`,
  token checked with the backend), so changes show immediately.

**Authentication (backend only).** The browser logs in directly against the backend
(`POST /api/v1/admin/auth/login`); the access token stays in memory, the refresh token in this tab's
`sessionStorage` (`lib/auth/admin-auth.ts`), and every admin call sends `Authorization: Bearer` straight to the
backend (`lib/api/browser-transport.ts`), renewing the token once on `401`. `AdminAuthGate` hides the admin until the
backend accepts the token. The few Server Actions left (website-stored content) verify the token **with the
backend** before writing (`lib/auth/verify-admin.server.ts`). No session cookie, no secret, no proxy. Full
explanation: [`docs/AUTH-VA-BAO-MAT.md`](./docs/AUTH-VA-BAO-MAT.md). Admin responses are sent with
`X-Robots-Tag: noindex` and `Cache-Control: no-store`.

**Logging.** Every console message goes through `lib/logger.ts`: `[ INFO ]`, `[ SUCCESS ]`, `[ WARNING ]`,
`[ ERROR ]` (+ `[ DEBUG ]` in development), a plain-Vietnamese sentence first and technical details folded,
with tokens/passwords masked. Pages never show configuration names or raw exceptions.

**Caching.** Catalog products, articles and category pages are prerendered (SSG) with
`generateStaticParams`; items added later render on demand. `next/image` serves WebP (AVIF was dropped: its slow first encode delayed gallery photos by 2–3 s) with a 30-day cache TTL; the product gallery pre-loads the large photos in the background (`product-gallery.tsx`).

**Error and loading UI.** Every route group has an `error.tsx` built on `components/shared/error-view.tsx`
(retry + way home); `global-error.tsx` covers the root layout. List and detail routes have `loading.tsx`
skeletons, except where streaming a skeleton would turn a 404 into a 200 (fertilizer category pages).

---

## Backend integration

Products, categories and news come from the **Backend Phan Bon API** (`FRONTEND_API_INTEGRATION.md`) when
`API_ORIGIN` is set. `site_type` 1/2/3 ↔ `/phanbon` · `/satthep` · `/lopxe` (`lib/api/site-map.ts`).

| Layer | Path | Role |
| --- | --- | --- |
| Types | `types/api/*` | Request/response contracts (raw arrays, `Paginated<T>`, error envelope) |
| HTTP core | `lib/api/*` | Fetch wrapper, timeout/abort, `ApiError`, GET-only retry, server transport (public reads) / browser transport (direct backend calls), cache tags |
| Services | `services/*` | One typed function per endpoint, transport-agnostic |
| Adapters | `lib/backend/*`, `lib/admin/*` | Backend → app types, block ⇄ text codec; admin writes from the browser (`lib/admin/backend-writes.ts`) |
| Auth | `lib/auth/admin-auth.ts`, `components/admin/admin-auth-gate.tsx`, `lib/auth/verify-admin.server.ts` | Backend login/refresh from the browser, client gate, token check for Server Actions |
| Hooks / validation | `hooks/*`, `validations/*` | React Query (categories, account screens), Zod schemas |

**Backend only (v1.1).** Products, categories and news are read ONLY from the backend – no sample data, no local
fallback (a failing backend shows the error page; the Next.js data cache may still serve the last good response for
a few minutes). UI for fields the backend does not model yet is commented out with `TODO(BE)`; the full list and the
endpoint coverage are in [`docs/BE-GAPS-CHECKLIST.md`](./docs/BE-GAPS-CHECKLIST.md). "Giới thiệu" articles, settings and
page copy are stored in the backend key/value store (`/api/v1/common`, see above). The fertilizer "Dịch vụ" page is temporarily hidden
(`src/constants/hidden-pages.ts`).

**Contact messages.** The three public forms (hub "Liên hệ nhanh", `/phanbon/lien-he`, `/lopxe|satthep/lien-he`)
send to `POST /api/v1/contact-messages` directly from the browser (`components/shared/contact/use-contact-submit.tsx`:
shared Zod schema, honeypot; the backend limits 5 req/min per visitor IP, which it now sees directly). Extra form fields (email, source page) are appended to `content`
under a `———` line. Admin reads them at **/admin/lien-he** (`components/admin/contact-inbox.tsx`): filters by site,
read state, period and exact phone, auto mark-as-read on open, mark unread, delete. Only the inbox page refreshes
itself (every 60 s, visible tab only); the sidebar unread badge loads once and again when the admin comes back to the
tab after 5 min. Admin calls go straight to the backend with the bearer token.

**Drafts, bulk publish, duplicate, Excel import (products).** `is_published=false` = draft. The public API returns
drafts too, so every public getter in `lib/products/server.ts` filters them (lists, detail → 404, sitemap); the admin uses
`getAdmin…`. Admin → Sản phẩm has tabs Tất cả / Đã đăng / Nháp, multi-select with "Đăng công khai" / "Chuyển về nháp",
and a "Nhân bản" action (copies fields, descriptions and photos into a new draft). `/admin/san-pham/nhap-excel` downloads
the standard template and imports up to 500 rows as drafts after checking every row (`lib/admin/product-import.ts`,
`lib/admin/xlsx.ts`). Deploy the website before creating drafts on the backend – older builds would show them.

**Short vs long description (product).** The backend has two strings (doc §3): `short_description` – in the list and
detail API – is shown on every product card and at the top of the detail page; `long_description` – **only in the
detail API** – is shown in the "Mô tả sản phẩm / Chi tiết sản phẩm" block of the detail page (hidden when empty).
Admin form: "Mô tả ngắn" / "Mô tả chi tiết (dài)" (one line = one paragraph, stored joined by a blank line).
Because the list has no `long_description`, the admin opens the editor only after reading the detail API
(`loadProductForEdit` in `lib/admin/backend-writes.ts`); otherwise the field would be empty and saving would clear it (PUT: `""` = clear,
omitted = keep). There is no "undo" after deleting a product / news with a cover: the backend deletes its images.

Admin → *Tổng quan* shows a live backend status (health + counts, never cached). Check every endpoint against the
real backend with `KN_ADMIN_USER=… KN_ADMIN_PASS=… node tools/api-smoke/check.mjs [--write]`.

Public reads are cached with tags (`products`/`news` 1 h, `common` 300 s, `categories` 600 s) and expired right
after every admin write (the browser asks the website through the token-checked `refreshPublicCacheAction`).

**Search** (`lib/search/server.ts`): done by the backend – `GET /api/v1/products?name=` and `GET /api/v1/news?title=`
(case-insensitive "contains"). Only the shown page is requested, both lists in parallel, each answer cached with
the `products`/`news` tags (an admin save refreshes it). Used by `/phanbon/tim-kiem` (tabs + pagination) and the
`?q=` search of `/lopxe/san-pham`, `/satthep/san-pham`. The backend is not accent-insensitive ("phan bon" ≠ "Phân bón"):
only when it finds nothing, an accent-insensitive word match on the cached lists is shown, labelled "gần đúng"
(`ACCENT_FALLBACK`). Search forms use `next/form` (client-side navigation, no full reload). Every header (hub, Phân bón, Lốp xe, Sắt thép) has a search-as-you-type panel (`components/shared/search/site-search.tsx` + `lib/search/live.ts`: the browser calls the backend directly, debounced 250 ms, aborted when outdated, ≥ 2 chars, Ctrl/⌘+K or `/`); the hub has `/tim-kiem` across the three sites. Product groups of the fertilizer page and the hub "Sản phẩm" menu come from the backend categories (`lib/products/category-groups.ts`, `lib/hub/nav.server.ts`). What still uses sample data or hard-coded values: [`docs/CHECKLIST-MOCK-HARDCODE.md`](./docs/CHECKLIST-MOCK-HARDCODE.md). The admin lists keep
their instant in-browser filter (all items are already loaded there).

**Product label (`flag`)**: free text ≤ 100 chars set in the admin product form (suggestions: *Bán chạy, Hàng mới,
Nổi bật, Khuyến mãi, Chính hãng, Sắp hết hàng*). Drawn by `components/shared/product-flag.tsx` in the top-left corner of
every product card and of the detail photo; colour by meaning (orange popular, green new, red promotion…). Labelled
products sort first in "Nổi bật"; a label containing "mới" also counts for "Mới nhất" (`lib/backend/catalog.server.ts`).

**Backend photos – `/media/…`** (details: [`docs/ANH-MEDIA.md`](./docs/ANH-MEDIA.md)). The backend returns presigned
bucket links that expire after 16 min and change signature on every signing, which made every cache miss (slow first
load, broken photos on old pages). Pages never show those links: `lib/media/url.ts` rewrites them to the permanent
same-origin path `/media/<bucket path>` (the file name is a random hash, a new photo = a new name).
`app/media/[...path]/route.ts` finds a valid signed link (`lib/media/signed.server.ts`, re-signs once if the bucket
refuses) and returns the bytes with `Cache-Control: immutable` (1 year), so the browser, CDN and image optimizer
keep each variant. Every width is resized **before** the first visitor (`lib/media/warm.server.ts`): after each admin
save of products/news, daily via Vercel Cron (`/api/media/warm`), and for the other widths whenever `/media` is hit.
Photos picked in the admin are shrunk in the browser to
≤ 2000 px WebP before upload (`optimizeImage`), so phone photos up to 25 MB are accepted and load faster.

## Legal pages & personal data

- `/chinh-sach-bao-mat` and `/dieu-khoan-su-dung` (`app/(hub)/…`, layout `components/shared/legal/legal-document.tsx`):
  summary of the key commitments, table of contents, numbered sections, company identity card, legal basis.
  Fixed facts (paths, effective date, version, 6-month retention, laws) live in `src/constants/legal.ts`; company
  details (legal name, **tax id**, address, phone, e-mail) come from Admin → *Thông tin chung*.
- Laws cited are the ones in force in 12/2026: Luật BVDLCN 91/2025/QH15 + Nghị định 356/2025/NĐ-CP (replaced
  Nghị định 13/2023), Luật TMĐT 122/2025/QH15 + Nghị định 248/2026/NĐ-CP (replaced Nghị định 52/2013 & 85/2021).
  **Have the texts reviewed by a lawyer before submitting the notice.**
- Every footer (hub, phân bón, lốp xe, sắt thép) shows the company identity + links to both pages
  (`components/shared/legal/footer-legal.tsx`) and a slot for the **"Đã thông báo Bộ Công Thương"** badge
  (`moit-badge.tsx`): paste the online.gov.vn link in Admin → *Thông tin chung* and it appears; empty = hidden.
- The promises in the policy are enforced in code:
  - every contact form has an unticked **consent checkbox** (`ContactConsent`); the message records
    "Chính sách bảo mật: Đã đồng ý (bản dd/mm/yyyy)" as proof;
  - the forms send only name, phone, message, optional e-mail and the page URL;
  - Admin → *Lời nhắn liên hệ* shows a banner when messages are older than 6 months, with one button to delete
    them (`contact-retention.tsx`). TODO(BE): a scheduled backend job would make it automatic.
  - placeholder e-mails (`@example.com`) are never shown publicly.

## SEO

- Root `metadataBase`, title templates per site; `fitTitle()` drops the brand suffix past 60 characters
  and `metaDescription()` assembles 120–155-character descriptions (`lib/seo.ts`).
- `socialMeta()` produces matching canonical, Open Graph and Twitter Card metadata for every page;
  `siteNameFor()` gives the right `og:site_name` per site.
- Generated Open Graph images (1200×630) for the hub, each site, products and articles (`lib/og.tsx`);
  placeholder photos are never used as share images.
- `sitemap.xml` (with `lastModified` only when a real date is known) and `robots.txt`
  (disallows `/admin`, `/api/`, `/phanbon/tim-kiem`).
- JSON-LD: `Organization` + `WebSite`, `Store` / `TireShop` / `HardwareStore`, `Product`, `Article`,
  `BreadcrumbList`.
- Semantic landmarks (`header`, `main`, `footer`, `nav`) and exactly one `<h1>` per page.

---

## Deployment

The app is stateless (all data in the backend): Vercel or any `next start` host. Steps:

1. Set the environment variables above (`NEXT_PUBLIC_SITE_URL`, `API_ORIGIN`). Vercel: [`docs/DEPLOY-VERCEL.md`](./docs/DEPLOY-VERCEL.md).
2. `npm ci && npm run build && npm start` (behind a reverse proxy with HTTPS; HSTS is already sent).
3. Admin → *Nội dung website* → "Lưu mặc định lên hệ thống" once, so every content group is in the backend DB.

Notes:

- **Vercel / serverless:** fully supported – nothing is written to the website disk.
- `next.config.ts` contains a commented-out `rewrites()` block that maps `/lopxe/**` and `/satthep/**` to
  `/404` on Vercel, for launching with only the fertilizer site public. Uncomment it to enable.
- Security headers (`nosniff`, `SAMEORIGIN`, referrer and permissions policies, HSTS) are set globally in
  `next.config.ts`; `X-Powered-By` is disabled.

### Before go-live

1. Admin → *Thông tin chung*: replace the sample phone numbers, address, service area, Zalo, Facebook,
   founding year and `mapQuery`.
2. Replace sample products and news; add real photos (set `images` on a product to override the vector art).
3. Resolve the `TODO(client)` notes in `src/constants/*`, `src/lib/verticals.ts` and `src/lib/content/default-content.ts`
   (crop calendar, plant-doctor wording, tyre tiers, steel factors).
4. Add the Google Search Console token to `metadata.verification` in `src/app/layout.tsx` and submit the sitemap.

---

## Known limitations

- A nested path under an unknown site (e.g. `/abc/lien-he`, `/abc/san-pham`) returns status 404 with
  `noindex`, but the 404 content is rendered client-side because `notFound()` is thrown from the
  `[site]` layout. Single-segment and `/tin-tuc` paths render the 404 on the server.
- Contact forms are stored in the backend (admin → *Lời nhắn liên hệ*); no e-mail/Zalo notification yet.
- Product, news and testimonial data are placeholders until the client supplies real content.
- The tyre and steel sites are quote-only by design – prices change over time, so none are listed.
- News bodies are rich-text HTML (article editor: H2–H4, alignment, highlight, sub/superscript, tables,
  links, images, YouTube). Images inside an article are inserted **by link** only – the backend has no
  general upload API yet (cover images still upload from the computer). See `docs/NOTES-common-v1.md` §7.
- Backend image links are presigned for 16 min; the website hides them behind permanent `/media/…` links
  (see *Backend integration* and `docs/ANH-MEDIA.md`).
- Mobile Lighthouse performance is 65–86 (LCP 4–6 s on throttled 4G): the hero photo/video is the LCP element.

---

## Quality status (05/12/2026)

Checked on a production build against the real backend:

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` · `npm run lint` · `npm audit` | 0 errors · 0 warnings · 0 vulnerabilities |
| `npm run build` | no warnings (only the expected "NEXT_PUBLIC_SITE_URL not set" notice locally) |
| Browser console (13 public pages × 2 widths, 12 admin pages) | no warnings / errors (besides images the test sandbox cannot reach) |
| Lighthouse desktop (/, /phanbon, product, /lopxe, /tin-tuc) | Performance 96–99 · Accessibility 98–100 · Best practices 96–100 · SEO 100 |
| Lighthouse mobile | Performance 65–86 · Accessibility 98–100 · SEO 100 · CLS 0 |
| Layout | no horizontal overflow at 360 / 768 / 1024 px |
| Security | headers (CSP baseline, HSTS, nosniff, frame-ancestors), no secrets in the repo, rich text sanitized twice, postMessage origin + source checked, login redirect restricted to `/admin…` |

### Checklist – still to do

| # | Item | Who |
| --- | --- | --- |
| 1 | Set `NEXT_PUBLIC_SITE_URL` on Vercel (canonical, sitemap) | Dev / deploy |
| 2 | Generic image upload API → upload photos from the computer into news bodies (today: by link) | Backend |
| 3 | Set `CRON_SECRET` on Vercel, then call `/api/media/warm` once after deploy (pre-resizes every photo) – `docs/ANH-MEDIA.md` | Dev / deploy |
| 4 | Fields still missing in the backend (`TODO(BE)`: brand, SKU, specs, excerpt/author/tags of news…) – list in `docs/BE-GAPS-CHECKLIST.md` | Backend → then un-comment the UI |
| 5 | Real content: phone numbers, address, Zalo/Facebook, map, products, photos, stories (`TODO(client)` in `src/constants/*`, `lib/verticals.ts`, `lib/content/default-content.ts`) | Client |
| 6 | Replace stock Unsplash/Mixkit media with real shop photos; host remote videos locally | Client / dev |
| 7 | Google Search Console token + submit sitemap | Client / dev |
| 8 | "Dịch vụ" page is hidden (`SHOW_PB_SERVICES`) – decide whether to publish | Client |
| 9 | Mobile LCP: lighter hero (poster image first, video later) | Dev (optional) |
| 10 | E-mail/Zalo notification on new contact messages | Backend (optional) |
| 11 | Change the admin password that was shared for testing | Client |
| 12 | Enter the **tax id (MST)** and a real **e-mail** in Admin → Thông tin chung (legal pages show "đang cập nhật" until then) | Client |
| 13 | Legal review of `/chinh-sach-bao-mat` and `/dieu-khoan-su-dung`, then submit the notice on online.gov.vn; paste the confirmation link in Admin → Thông tin chung | Client / lawyer |
| 14 | Backend job that deletes contact messages after 6 months (today: admin button) | Backend |
| 16 | Raise the multipart text-field limit (~490 KB today) or add a shared image-upload API → more images per description/article | Backend |
| 15 | Create the category `thuoc-bao-ve-thuc-vat` in the backend (menu links to it, currently 404) | Client / admin |
