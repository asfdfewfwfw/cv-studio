# Folio

A CV builder that keeps your CV in your browser. **Everything is free**: all ten templates, every accent colour, unlimited CVs, unlimited watermark-free PDF downloads. No account required, no card field anywhere, no trial clock, no paid tier.

**Live site:** <https://folio-cv-builder.netlify.app/> — canonical public URL. Accounts are optional and real: registration, login and logout run on Netlify Functions backed by Netlify Blobs, so there is no external database and no third-party signup. An account only remembers your name on the site; the CV itself never leaves the browser. `/api/health` reports `free: true, paid: false, proBundle: 'static'`, and the editor unlocks every template unconditionally.

The self-hosted Python server (`server.py`) is still included and serves the same free product on SQLite for anyone who wants a single-process build. The public Netlify deployment does not use it. Backend-less static builds (GitHub Pages mirror, unzipped `Start Folio.bat` fallback) detect that no API is reachable and unlock everything locally; the account UI hides itself there because there is nothing to sign in to.

![Folio — Your CV deserves better](assets/og-image.png)

## Quick start

Requirements: Python 3.10+ (standard library only — no pip installs, no build step).

```bash
cd cv-studio
python server.py
```

Open <http://127.0.0.1:8781/>. The server serves the site, the JSON API and the template bundle from one process, storing optional accounts in SQLite at `data/folio.db`.

- **Admin account:** register in the normal auth modal with an email listed in `FOLIO_ADMIN_EMAILS` (default `b727vince@gmail.com`). The account becomes admin automatically on registration/login and can open `/admin` (also linked from the account menu).
- **Windows launcher:** `Start Folio.bat` starts `server.py` and opens the local URL.
- **Reset data:** stop the server and delete `data/folio.db*` (and `data/`). Do not commit `data/`.

Environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `FOLIO_HOST` | `127.0.0.1` | Bind address. Keep loopback when running behind a tunnel/reverse proxy. |
| `FOLIO_PORT` / `PORT` | `8781` | HTTP port. |
| `FOLIO_DATA_DIR` | `./data` | SQLite database directory. |
| `FOLIO_ADMIN_EMAILS` / `ADMIN_EMAILS` | `b727vince@gmail.com` | Comma-separated admin emails. Accounts with these emails get `role = 'admin'` on registration/login. |
| `FOLIO_OWNER_EMAILS` | `b727vince@gmail.com` | Comma-separated emails that get `plan = 'pro'` automatically. Only matters if a paid tier is switched back on. |
| `FOLIO_COOKIE_SECURE` | off | Set `1` when served over HTTPS so the session cookie carries `Secure`. |
| `FOLIO_TRUST_PROXY` | off | Set `1` behind cloudflared/nginx so client IPs come from `X-Forwarded-For` for rate limits. |

## Public site backend (Netlify Functions + Blobs)

`netlify/functions/api.mjs` is a single function mapped to `/api/*` by `netlify.toml`. Accounts live in two Netlify Blobs stores: `folio-users` keyed by lowercased email, and `folio-sessions` keyed by the SHA-256 of the session token. Passwords are hashed with `scrypt` (16-byte random salt, 64-byte key) and compared with `timingSafeEqual`. Sessions last 30 days in an HttpOnly, Secure, SameSite=Lax `folio_session` cookie; logout deletes the Blobs record and clears the cookie.

Accounts are stored with `plan: 'free'`. Nothing on the site reads that flag any more — the editor sets `FREE_FOR_ALL` in `assets/js/app.js` and unlocks every template, every accent and clean PDFs for every visitor, signed in or not. The plan plumbing, the payments store and the admin approval endpoints are all still present and dormant, so a paid tier can be switched back on without rebuilding the editor.

**CV-check orders** go through the same backend: a signed-in customer picks a package, gets a `REV-XXXXXXXX` reference, pays by hand through Revolut (`https://revolut.me/vinced08`, holder `Vince d`, IBAN `NL78REVO4930565251`, reference in the note), reports the payment on the page, an admin checks it and approves, the customer pastes their CV (and optional vacancy) into the order, and the admin writes the feedback + rewritten CV back so it appears in the customer's account. One active order per account; all of it lives in the `folio-check-orders` Blobs store keyed by reference.

| Method | Path | Auth | Result |
|---|---|---|---|
| GET | `/api/health` | none | `{ok, service:'folio', free:true, accounts:true, paid:false, proBundle:'static', runtime:'netlify', mail:boolean}` |
| GET | `/api/auth/me` | optional | `200 {user}` or `401` |
| POST | `/api/auth/register` | none | `201 {user}`; `409` duplicate email; `400` validation; `429` throttle |
| POST | `/api/auth/login` | none | `200 {user}`; `401` wrong credentials; `429` throttle |
| POST | `/api/auth/logout` | session | `200 {ok}`, clears the cookie |
| GET | `/api/billing` | session | `{ok, free:true, user, payments}` — no price, because there is nothing to buy |
| POST | `/api/billing/revolut/*` | session | `410` "Folio is free — there is nothing to buy." |
| GET | `/api/check/packages` | none | `{ok, packages, revolut, limits}` — Check €15, Herschrijven €29, Spoed €39 |
| GET | `/api/check/orders` | session | `{ok, packages, revolut, orders}` — the customer's own orders |
| POST | `/api/check/start` | session | `{package}` → `201 {ok, order, revolut}`; reuses/updates a `pending` order (`200 {reused:true}`); `409 {code:'open_order'}` while one is `submitted`/`approved` |
| POST | `/api/check/confirm` | session | `{reference, payerName?, payNote?}` → order `submitted`; already submitted returns `{already:true}` |
| POST | `/api/check/submit` | session | `{reference, cvText, vacancyText?, intakeNote?}` → only while `approved`; stores CV intake (`cvText` ≥ 30 chars, ≤ 12000) |
| POST | `/api/check/cancel` | session | `{reference}` → only while `pending`; status becomes `canceled` |
| GET | `/api/admin/payments` | `x-folio-admin` | `{ok, price, payments}` (newest first, max 200) |
| GET | `/api/admin/users` | `x-folio-admin` | `{ok, users}` (max 500, newest first) |
| GET | `/api/admin/check-orders` | `x-folio-admin` | `{ok, orders}` — every CV-check order plus `userId`/`userEmail`/`userName` |
| POST | `/api/admin/check-orders/approve` | `x-folio-admin` | `{reference}` → only `submitted` → `approved` |
| POST | `/api/admin/check-orders/reject` | `x-folio-admin` | `{reference}` → `pending`/`submitted`/`approved` → `rejected` |
| POST | `/api/admin/check-orders/deliver` | `x-folio-admin` | `{reference, feedback?, rewritten?}` (one required) → only `approved`/`delivered` → `delivered` |
| POST | `/api/admin/user` | `x-folio-admin` | `{email, plan}` or `{email, role}` or `{email, delete:true}` |
| POST | `/api/admin/mail-test` | `x-folio-admin` | Sends a probe mail to `FOLIO_MAIL_TO`; `{ok, to, from, mail}` |
| POST | `/api/admin/approve` | `x-folio-admin` | `{reference}` → payment `paid`, user `pro` (dormant) |
| POST | `/api/admin/reject` | `x-folio-admin` | `{reference}` → payment `canceled` (dormant) |

Order statuses: `pending` (reference issued, payment not yet reported) → `submitted` (customer reported the payment) → `approved` (admin confirmed the money landed; customer can send the CV) → `delivered` (feedback/rewritten CV visible to the customer). `canceled` (customer, pending only) and `rejected` (admin) close an order; the customer can then start a new one. Customer responses never include `userEmail`/`userId`; admin responses do.

Cross-site POSTs are rejected with `403` (Origin host must match), JSON bodies are capped at 64 KB, and each instance keeps a small in-memory throttle for registration and login. Bundling requires `@netlify/blobs` in `cv-studio/package.json` — without it the function fails with `Cannot find package '@netlify/blobs'`.

Admin endpoints authenticate with the `x-folio-admin` header matching the `FOLIO_ADMIN_TOKEN` environment variable (constant-time compare, never a query string, so the token stays out of access logs). `/admin` detects a Netlify deploy from `/api/health` (`runtime: 'netlify'`) and switches to token mode: paste the token once, it is kept in `localStorage`, and the panel lists accounts with Grant Pro / Set Free / Delete. Because the product is free, the payments card and the approval-mail card stay hidden there. The **CV-check orders** card stays visible in every mode and runtime: it lists every order with customer, package, status, payment note and CV/vacancy, and offers Approve payment, Reject, and Write/Deliver result (paste feedback and/or rewritten CV → the customer sees it in their account). On a self-hosted server the same page uses the SQLite admin session instead.

Netlify environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `FOLIO_ADMIN_TOKEN` | — | Required for `/api/admin/*` and the `/admin` panel on Netlify. Generate a long random string. |
| `FOLIO_OWNER_EMAILS` | — | Comma-separated emails that get `plan = 'pro'` for free. Dormant while the site is free. |
| `FOLIO_PRICE_CENTS` | `999` | Price in cents. Only used if a paid tier is switched back on. |
| `FOLIO_REVOLUT_LINK` | `https://revolut.me/vinced08` | Revolut payment page. Dormant. |
| `FOLIO_REVOLUT_IBAN` | `NL78REVO4930565251` | Bank transfer fallback. Dormant. |
| `FOLIO_REVOLUT_HOLDER` | `Vince d` | Account holder. Dormant. |
| `RESEND_API_KEY` | — | Optional. Enables the "Pro is active" approval mail and the admin mail probe. |
| `FOLIO_MAIL_FROM` | `Folio <onboarding@resend.dev>` | Sender for that mail. Resend only delivers to arbitrary recipients from a verified domain. |
| `FOLIO_MAIL_TO` | — | Fallback inbox for the admin mail probe. |

## What is in the box

| File | Role |
|---|---|
| `index.html` | Marketing landing page: hero, template wall, how it works, FAQ, footer. |
| `templates.html` | Gallery of all ten templates with previews, tags and CTAs. |
| `pricing.html` | The free page: one plan, no price, FAQ about accounts and privacy. |
| `check.html` | Dutch CV-check page (€15 / €29 / €39): account-backed order flow — choose package, pay by hand via Revolut with your `REV-XXXXXXXX` reference, report payment, submit CV/vacancy, read feedback + rewritten CV in your account. |
| `app.html` | The editor: CV form, live A4 preview, template switcher, accent picker, PDF export. |
| `admin.html` | Admin panel: CV-check orders (approve/reject/deliver) plus account management. Token mode on Netlify, session mode on the self-hosted server. Noindex. |
| `assets/js/app.js` | Editor logic: state, rendering, save/load, print, template bundle, plan plumbing. |
| `assets/js/site.js` | Marketing behaviour: theme, nav, scroll reveal, auth modal, Fenn chat, newsletter. |
| `assets/js/check.js` | CV-check order client: package buttons, order panel, pay-confirm, CV intake, result view, history. |
| `assets/js/auth.js` | Optional account client shared by the site and the editor. |
| `assets/js/templates.js` | Template metadata (name, subtitle, tier). |
| `assets/js/pro-static.js` | The seven premium layouts, bundled as a plain asset. |
| `assets/css/*.css` | Design system: tokens, site styles, editor styles. |
| `server.py` | Self-hosted reference server: static files, JSON API, SQLite, admin panel. |
| `netlify/functions/api.mjs` | The whole Netlify backend in one function. |
| `netlify.toml` | Publish root, function mapping, `/admin` redirects, headers. |

## Feature tour

- **Editor** — single-column form with collapsible sections, live A4 preview, auto-save to `localStorage`, undo-safe dirty tracking, JSON export/import, "clear all" with confirmation.
- **Ten templates** — Premium, Editorial, ATS, Modern, Bold, Minimal, Elegant, Tech, Executive, Creative. Same data, ten layouts, instant switching. All free.
- **Accent colours** — eight presets plus a custom tint. All free.
- **PDF export** — a print stylesheet renders the CV at 210mm with exact colours. No watermark, no footer mark, no payment.
- **Dark mode** — light/dark toggle persisted across pages, painted before the stylesheet lands so there is no flash.
- **Optional accounts** — registration, login, logout. An account remembers your name; it is never required and the CV never leaves the browser.
- **Fenn** — a keyword-matched chat assistant that answers pricing, template, PDF, privacy and account questions.
- **Mobile** — the editor splits into Edit and Preview tabs below the tablet breakpoint.

## Privacy

- **CV data:** `localStorage` only. No analytics, no tracking pixels, no upload — unless you deliberately submit it for a paid CV-check order.
- **Public site accounts:** name, email and a salted `scrypt` password hash in Netlify Blobs (`folio-users`, `folio-sessions`). No payment data is collected because there is no payment.
- **CV-check orders:** package, reference, amount, payer name/note, the CV text + optional vacancy/note you submit, and the feedback/rewritten CV delivered back, in Netlify Blobs (`folio-check-orders`). Visible to the signed-in customer and the admin panel only. Payment itself happens in Revolut; Folio stores no card or bank credentials.
- **Self-hosted:** the same fields in SQLite at `data/folio.db`.

## Deploying to Netlify

1. Push the repo.
2. Create a Netlify site from it. `netlify.toml` already sets the publish directory (repo root) and the functions directory.
3. Set `FOLIO_ADMIN_TOKEN` to a long random string, then redeploy so the function picks it up.
4. Run `npm install` in `cv-studio/` so `@netlify/blobs` is present for the bundled function.

`netlify.toml` redirects `/admin` and `/admin/` to `/admin.html`, and `/api/*` to the single function.

## Notes

- **Template bundle:** `assets/js/pro-static.js` is loaded as a plain asset and is public. That is intentional — the templates are free.
- **Search engines:** `robots.txt`, `sitemap.xml`, canonical tags, Open Graph and Twitter cards are all in place. Indexing itself needs Google Search Console verification with the site owner's account.
- **No subscriptions:** there is no card field anywhere in the HTML. The only money on the site is the optional
  human CV-check on `check.html` (Check €15 / Herschrijven €29 / Spoed €39), paid by hand through Revolut with your
  reference code — the builder itself stays free.
- **Free mirror:** the repo is also published by GitHub Pages at <https://asfdfewfwfw.github.io/cv-studio/>.
  It serves the same static site with no functions, so accounts hide themselves and every template is unlocked.
  That mirror costs nothing and keeps working even if the Netlify account is out of deploy credits.
