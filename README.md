# Folio

A CV builder that keeps your CV in your browser. Three templates work without signing up — unlimited CVs, unlimited PDF downloads, watermark included. Pro costs €9.99 once and unlocks the other seven templates, every accent colour and watermark-free PDFs. One payment, no subscription, no renewals, no trial clock.

On top of the builder, the Dutch CV-check page (`check.html`) sells a human review: Check €15, Herschrijven €29 or Spoed €39, ordered and delivered on-site through a manual Revolut reference flow.

**Live site:** <https://folio-cv-builder.netlify.app/> — canonical public URL. Accounts there are real: registration, login, logout, the Pro purchase and CV-check orders run on Netlify Functions backed by Netlify Blobs, so there is no external database and no third-party signup. Every account is created with `plan: 'free'`; paying €9.99 once by Revolut or bank transfer and having the admin approve the reference flips it to `plan: 'pro'`. `/api/health` reports `free: false, paid: true, proBundle: 'static'` with the price, so the editor gates the seven premium templates behind real money.

The original self-hosted Python server (`server.py`) is still included and enforces the same accounts, price, Revolut/Pro flow and CV-check orders on SQLite for anyone who wants a single-process build. The public Netlify deployment does not use it. Backend-less static builds (GitHub Pages mirror, unzipped `Start Folio.bat` fallback) detect that no API is reachable and unlock everything locally; the account UI hides itself there because there is nothing to sign in to.

![Folio — Your CV deserves better](assets/og-image.png)

## Quick start

Requirements: Python 3.10+ (standard library only — no pip installs, no build step).

```bash
cd cv-studio
python server.py
```

Open <http://127.0.0.1:8781/>. The server serves the site, the JSON API and the gated Pro bundle from one process, storing accounts, payments and check orders in SQLite at `data/folio.db`.

- **Admin account:** register in the normal auth modal with an email listed in `FOLIO_ADMIN_EMAILS` (set this to your own admin email). The account becomes admin automatically on registration/login and can open `/admin` (also linked from the account menu).
- **Owner account:** emails in `FOLIO_OWNER_EMAILS` (set this to your own email) are automatically set to `plan = 'pro'` on registration/login/refresh — free Pro for the owner without touching payments.
- **Windows launcher:** `Start Folio.bat` starts `server.py` and opens the local URL.
- **Dev tip — auto-approve:** set `FOLIO_REVOLUT_AUTO_CONFIRM=1` before starting to let "I have paid — submit for approval" mark a Pro payment paid and the user Pro immediately. Leave it off in production; a real admin approves each transfer in `/admin`. This flag does not skip the CV-check admin approval step.
- **Reset data:** stop the server and delete `data/folio.db*` (and `data/`). Do not commit `data/`.

Environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `FOLIO_HOST` | `127.0.0.1` | Bind address. Keep loopback when running behind a tunnel/reverse proxy. |
| `FOLIO_PORT` / `PORT` | `8781` | HTTP port. |
| `FOLIO_DATA_DIR` | `./data` | SQLite database directory. |
| `FOLIO_ADMIN_EMAILS` / `ADMIN_EMAILS` | `your-admin@example.com` | Comma-separated admin emails. Accounts with these emails get `role = 'admin'` on registration/login. |
| `FOLIO_OWNER_EMAILS` | `your-owner@example.com` | Comma-separated owner emails that automatically get `plan = 'pro'` for free on registration/login/refresh. |
| `FOLIO_COOKIE_SECURE` | off | Set `1` when served over HTTPS so the session cookie carries `Secure`. |
| `FOLIO_TRUST_PROXY` | off | Set `1` behind cloudflared/nginx so client IPs come from `X-Forwarded-For` for rate limits. |
| `FOLIO_REVOLUT_LINK` | `https://revolut.me/vinced08` | Revolut payment-page link for Pro and CV-check. |
| `FOLIO_REVOLUT_AUTO_CONFIRM` | off | Testing only: confirm marks a Pro payment paid and activates Pro instantly. |

## Public site backend (Netlify Functions + Blobs)

`netlify/functions/api.mjs` is a single function mapped to `/api/*` by `netlify.toml`. Accounts live in two Netlify Blobs stores: `folio-users` keyed by lowercased email, and `folio-sessions` keyed by the SHA-256 of the session token. Passwords are hashed with `scrypt` (16-byte random salt, 64-byte key) and compared with `timingSafeEqual`. Sessions last 30 days in an HttpOnly, Secure, SameSite=Lax `folio_session` cookie; logout deletes the Blobs record and clears the cookie.

Accounts are stored with `plan: 'free'` until a payment is approved. `plan: 'pro'` is what unlocks the seven premium templates, every accent colour and clean PDFs; the editor reads that flag from `/api/auth/me` and re-checks it on every load, so Pro follows the account across devices and cannot be faked client-side. Signed-out visitors keep the three free templates and the footer watermark. `/api/health` reports `free: false` so the editor gates, and `proBundle: 'static'` so it loads `assets/js/pro-static.js` instead of the server-gated `/api/pro/bundle.js` (which does not exist on Netlify).

Pro payments live in a third Blobs store, `folio-payments`, keyed by the reference (`REV-XXXXXXXX`). The user's record keeps a list of their references, so `/api/billing` can show history without scanning the store.

**CV-check orders** go through the same backend: a signed-in customer picks a package, gets a `REV-XXXXXXXX` reference, pays by hand through Revolut (`https://revolut.me/vinced08`, holder `Vince d`, IBAN `NL78REVO4930565251`, reference in the note), reports the payment on the page, an admin checks it and approves, the customer pastes their CV (and optional vacancy) into the order, and the admin writes the feedback + rewritten CV back so it appears in the customer's account. One active order per account; all of it lives in the `folio-check-orders` Blobs store keyed by reference, and the user record keeps up to 60 order references.

| Method | Path | Auth | Result |
|---|---|---|---|
| GET | `/api/health` | none | `{ok, service:'folio', free:false, accounts:true, paid:true, proBundle:'static', runtime:'netlify', mail:boolean, price:{amountCents:999, currency:'EUR', label:'€9.99'}}` |
| GET | `/api/auth/me` | optional | `200 {user}` or `401` |
| POST | `/api/auth/register` | none | `201 {user}`; `409` duplicate email; `400` validation; `429` throttle |
| POST | `/api/auth/login` | none | `200 {user}`; `401` wrong credentials; `429` throttle |
| POST | `/api/auth/logout` | session | `200 {ok}`, clears the cookie |
| GET | `/api/billing` | session | `{ok, user, price, revolut:{link, bank, holder, iban, label}, payments}` |
| POST | `/api/billing/revolut/start` | session | `200 {reference, link, iban, holder, amountLabel, …}`; `409 already_pro` / `awaiting_approval` |
| POST | `/api/billing/revolut/confirm` | session | `200 {payment, user, pendingApproval:true}`; `400`/`404`/`409` |
| POST | `/api/billing/revolut/cancel` | session | `200 {payment}`; `409` if already paid |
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
| POST | `/api/admin/approve` | `x-folio-admin` | `{reference}` → payment `paid`, user `pro` |
| POST | `/api/admin/reject` | `x-folio-admin` | `{reference}` → payment `canceled` |

Order statuses: `pending` (reference issued, payment not yet reported) → `submitted` (customer reported the payment) → `approved` (admin confirmed the money landed; customer can send the CV) → `delivered` (feedback/rewritten CV visible to the customer). `canceled` (customer, pending only) and `rejected` (admin) close an order; the customer can then start a new one. Customer responses never include `userEmail`/`userId`; admin responses do.

Cross-site POSTs are rejected with `403` (Origin host must match), JSON bodies are capped at 64 KB (`MAX_BODY` in `api.mjs`, `MAX_BODY_BYTES` in `server.py`), and each instance keeps a small in-memory throttle for registration and login. Bundling requires `@netlify/blobs` in `cv-studio/package.json` — without it the function fails with `Cannot find package '@netlify/blobs'`.

Admin endpoints authenticate with the `x-folio-admin` header matching the `FOLIO_ADMIN_TOKEN` environment variable (constant-time compare, never a query string, so the token stays out of access logs). `/admin` detects a Netlify deploy from `/api/health` (`runtime: 'netlify'`) and switches to token mode: paste the token once, it is kept in `localStorage`, and the panel lists accounts with Grant Pro / Set Free / Delete. The **Revolut payments** card approves/rejects Pro payments and shows the mail probe; the **CV-check orders** card lists every check order with customer, package, status, payment note and CV/vacancy, and offers Approve payment, Reject, and Write/Deliver result (paste feedback and/or rewritten CV → the customer sees it in their account). On a self-hosted server the same page uses the SQLite admin session instead.

Netlify environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `FOLIO_ADMIN_TOKEN` | — | Required for `/api/admin/*` and the `/admin` panel on Netlify. Generate a long random string. |
| `FOLIO_OWNER_EMAILS` | — | Comma-separated emails that get `plan = 'pro'` for free on registration and on every refresh. |
| `FOLIO_PRICE_CENTS` | `999` | Price in cents. |
| `FOLIO_REVOLUT_LINK` | `https://revolut.me/vinced08` | Revolut payment page. |
| `FOLIO_REVOLUT_IBAN` | `NL78REVO4930565251` | Bank transfer fallback. |
| `FOLIO_REVOLUT_HOLDER` | `Vince d` | Account holder shown in the paywall. |
| `RESEND_API_KEY` | — | Optional. When set, approving a Pro payment mails the buyer "Folio Pro is active" and the admin mail probe works. Without it the editor still unlocks itself by polling. |
| `FOLIO_MAIL_FROM` | `Folio <onboarding@resend.dev>` | Sender for that mail. Resend only delivers to arbitrary recipients from a verified domain. |
| `FOLIO_MAIL_TO` | — | Fallback inbox for the admin mail probe. |

## What is in the box

| File | Role |
|---|---|
| `index.html` | Marketing landing page: hero, template wall, how it works, Free vs Pro band, FAQ, footer. |
| `templates.html` | Gallery of all ten templates with previews, Free/Pro tags and CTAs. |
| `pricing.html` | Free (€0) vs Pro (€9.99 once), what each unlocks, how payment works, FAQ. |
| `check.html` | Dutch CV-check page (€15 / €29 / €39): account-backed order flow — choose package, pay by hand via Revolut with your `REV-XXXXXXXX` reference, report payment, submit CV/vacancy, read feedback + rewritten CV in your account. |
| `app.html` | The editor: CV form, live A4 preview, template switcher, accent picker, PDF export. |
| `admin.html` | Admin panel: CV-check orders (approve/reject/deliver), Revolut Pro payments (approve/reject, mail probe), account management. Token mode on Netlify, session mode on the self-hosted server. Noindex. |
| `assets/js/app.js` | Editor logic: state, rendering, save/load, print, template bundle, paywall and plan plumbing. |
| `assets/js/site.js` | Marketing behaviour: theme, nav, scroll reveal, auth modal, Fenn chat, newsletter. |
| `assets/js/check.js` | CV-check order client: package buttons, order panel, pay-confirm, CV intake, result view, history. |
| `assets/js/auth.js` | Optional account client shared by the site and the editor. |
| `assets/js/templates.js` | Template metadata (name, subtitle, tier). |
| `assets/js/pro-static.js` | The seven premium layouts, bundled as a plain asset. |
| `assets/css/*.css` | Design system: tokens, site styles, editor styles, admin styles. |
| `server.py` | Self-hosted reference server: static files, JSON API, SQLite, admin panel. |
| `netlify/functions/api.mjs` | The whole Netlify backend in one function. |
| `netlify.toml` | Publish root, function mapping, `/admin` redirects, headers. |

## Feature tour

- **Editor** — single-column form with collapsible sections, live A4 preview, auto-save to `localStorage`, undo-safe dirty tracking, JSON export/import, "clear all" with confirmation.
- **Ten templates** — Premium, Editorial, ATS, Modern, Bold, Minimal, Elegant, Tech, Executive, Creative. Same data, ten layouts, instant switching. Three are free without an account; Pro unlocks all ten.
- **Accent colours** — eight presets plus a custom tint. Gold is free; the full palette and custom tint are Pro.
- **PDF export** — a print stylesheet renders the CV at 210mm with exact colours. Free PDFs carry a small footer mark; Pro prints watermark-free.
- **Dark mode** — light/dark toggle persisted across pages, painted before the stylesheet lands so there is no flash.
- **Accounts** — free registration, login, logout. Pro is tied to the account so it follows you across devices; the CV itself never leaves the browser. On static builds the account UI hides itself.
- **Pro checkout** — €9.99 once by Revolut or normal bank transfer with a server-generated reference, submitted for manual admin approval; editor polls for activation.
- **CV-check** — €15 Check / €29 Herschrijven / €39 Spoed, ordered in the Dutch check page with the same manual Revolut reference flow and on-site CV intake + delivered result.
- **Fenn** — a keyword-matched chat assistant that answers pricing, template, PDF, privacy and account questions.
- **Mobile** — the editor splits into Edit and Preview tabs below the tablet breakpoint.

## Privacy

- **CV data:** `localStorage` only. No analytics, no tracking pixels, no upload — unless you deliberately submit it for a paid CV-check order.
- **Public site accounts:** name, email, salted `scrypt` password hash, plan, session records and Pro payment references in Netlify Blobs (`folio-users`, `folio-sessions`, `folio-payments`). Payment details never include a card number — the transfer happens in Revolut or the buyer's bank.
- **CV-check orders:** package, reference, amount, payer name/note, the CV text + optional vacancy/note you submit, and the feedback/rewritten CV delivered back, in Netlify Blobs (`folio-check-orders`). Visible to the signed-in customer and the admin panel only. Payment itself happens in Revolut; Folio stores no card or bank credentials.
- **Self-hosted:** the same fields in SQLite at `data/folio.db`.
- **No third-party trackers:** the site loads no external fonts, scripts, images or analytics. The only outbound link is the Revolut payment page, and only inside checkout after a payment request is started.

## Deploying to Netlify

1. Push the repo.
2. Create a Netlify site from it. `netlify.toml` already sets the publish directory (repo root) and the functions directory.
3. Set `FOLIO_ADMIN_TOKEN` (and optionally `FOLIO_OWNER_EMAILS`) to long values, then redeploy so the function picks them up.
4. Run `npm install` in `cv-studio/` so `@netlify/blobs` is present for the bundled function.

`netlify.toml` redirects `/admin` and `/admin/` to `/admin.html`, and `/api/*` to the single function.

## Notes

- **Template bundle:** `assets/js/pro-static.js` is loaded as a plain asset and is public; the plan gate in the editor is what locks the seven Pro layouts on the paid Netlify build. Self-hosted `server.py` blocks `assets/js/pro-static.js` and serves `protected/pro.js` at `/api/pro/bundle.js` only to Pro accounts.
- **Search engines:** `robots.txt`, `sitemap.xml`, canonical tags, Open Graph and Twitter cards are all in place. Indexing itself needs Google Search Console verification with the site owner's account.
- **Two paid lanes:** builder Pro is €9.99 once (all 10 templates, every accent + custom tint, watermark-free PDFs); the optional human CV-check on `check.html` is €15 / €29 / €39, paid by hand through Revolut with your reference code. Both use the same manual reference-and-approval flow and neither is a subscription.
- **Free mirror:** the repo is also published by GitHub Pages at <https://asfdfewfwfw.github.io/cv-studio/>. It serves the same static site with no functions, so accounts hide themselves and every template is unlocked. That mirror costs nothing and keeps working even if the Netlify account is out of deploy credits.
