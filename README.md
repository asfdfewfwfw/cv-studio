# Folio

A CV builder that keeps your CV in your browser. Three templates work without signing up — unlimited CVs, unlimited PDF downloads, watermark included. Pro costs €9.99 once and unlocks the other seven templates, every accent colour and watermark-free PDFs. One payment, no subscription, no renewals, no trial clock.

**Live site:** <https://folio-cv-builder.netlify.app/> — canonical public URL. Accounts there are real: registration, login, logout and the Pro purchase run on Netlify Functions backed by Netlify Blobs, so there is no external database and no third-party signup. Every account is created with `plan: 'free'`; paying €9.99 once by Revolut or bank transfer and having the admin approve the reference flips it to `plan: 'pro'`. `/api/health` reports `free: false, paid: true, proBundle: 'static'` with the price, so the editor gates the seven premium templates behind real money.

The original self-hosted Python server (`server.py`) is still included and still enforces the same accounts, price and Revolut/Pro flow on SQLite for anyone who wants a single-process build. The public Netlify deployment does not use it. Backend-less static builds (GitHub Pages mirror, unzipped `Start Folio.bat` fallback) detect that no API is reachable and unlock everything locally; the account UI hides itself there because there is nothing to sign in to.


![Folio — Your CV deserves better](assets/og-image.png)

## Quick start

Requirements: Python 3.10+ (standard library only — no pip installs, no build step).

```bash
cd cv-studio
python server.py
```

Open <http://127.0.0.1:8781/>. The server serves the site, the JSON API and the gated Pro bundle from one process, storing accounts and payments in SQLite at `data/folio.db`.

- **Admin account:** register in the normal auth modal with an email listed in `FOLIO_ADMIN_EMAILS` (default `b727vince@gmail.com`). The account becomes admin automatically on registration/login and can open `/admin` (also linked from the account menu).
- **Owner account:** emails in `FOLIO_OWNER_EMAILS` (default `b727vince@gmail.com`) are automatically set to `plan = 'pro'` on registration/login/refresh — free Pro for the owner without touching payments.
- **Windows launcher:** `Start Folio.bat` starts `server.py` and opens the local URL.
- **Dev tip — auto-approve:** set `FOLIO_REVOLUT_AUTO_CONFIRM=1` before starting to let "I have paid — submit for approval" mark the payment paid and the user Pro immediately. Leave it off in production; a real admin approves each transfer in `/admin`.
- **Reset data:** stop the server and delete `data/folio.db*` (and `data/`). Do not commit `data/`.

Environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `FOLIO_HOST` | `127.0.0.1` | Bind address. Keep loopback when running behind a tunnel/reverse proxy. |
| `FOLIO_PORT` / `PORT` | `8781` | HTTP port. |
| `FOLIO_DATA_DIR` | `./data` | SQLite database directory. |
| `FOLIO_ADMIN_EMAILS` / `ADMIN_EMAILS` | `b727vince@gmail.com` | Comma-separated admin emails. Accounts with these emails get `role = 'admin'` on registration/login. |
| `FOLIO_OWNER_EMAILS` | `b727vince@gmail.com` | Comma-separated owner emails that automatically get `plan = 'pro'` for free on registration/login/refresh. |
| `FOLIO_COOKIE_SECURE` | off | Set `1` when served over HTTPS so the session cookie carries `Secure`. |
| `FOLIO_TRUST_PROXY` | off | Set `1` behind cloudflared/nginx so client IPs come from `X-Forwarded-For` for rate limits. |
| `FOLIO_REVOLUT_LINK` | `https://revolut.me/vinced08` | Revolut payment-page link. |
| `FOLIO_REVOLUT_AUTO_CONFIRM` | off | Testing only: confirm marks the payment paid and activates Pro instantly. |

## Public site backend (Netlify Functions + Blobs)

`netlify/functions/api.mjs` is a single function mapped to `/api/*` by `netlify.toml`. Accounts live in two Netlify Blobs stores: `folio-users` keyed by lowercased email, and `folio-sessions` keyed by the SHA-256 of the session token. Passwords are hashed with `scrypt` (16-byte random salt, 64-byte key) and compared with `timingSafeEqual`. Sessions last 30 days in an HttpOnly, Secure, SameSite=Lax `folio_session` cookie; logout deletes the Blobs record and clears the cookie.

Accounts are stored with `plan: 'free'` until a payment is approved. `plan: 'pro'` is what unlocks the seven premium templates, every accent colour and clean PDFs; the editor reads that flag from `/api/auth/me` and re-checks it on every load, so Pro follows the account across devices and cannot be faked client-side. Signed-out visitors keep the three free templates and the footer watermark. `/api/health` reports `free: false` so the editor gates, and `proBundle: 'static'` so it loads `assets/js/pro-static.js` instead of the server-gated `/api/pro/bundle.js` (which does not exist on Netlify).

Payments live in a third Blobs store, `folio-payments`, keyed by the reference (`REV-XXXXXXXX`). The user's record keeps a list of their references, so `/api/billing` can show history without scanning the store.

| Method | Path | Auth | Result |
|---|---|---|---|
| GET | `/api/health` | none | `{ok, service:'folio', free:false, accounts:true, paid:true, proBundle:'static', price:{amountCents:999, currency:'EUR', label:'€9.99'}}` |
| GET | `/api/auth/me` | optional | `200 {user}` or `401` |
| POST | `/api/auth/register` | none | `201 {user}`; `409` duplicate email; `400` validation; `429` throttle |
| POST | `/api/auth/login` | none | `200 {user}`; `401` wrong credentials; `429` throttle |
| POST | `/api/auth/logout` | session | `200 {ok}`, clears the cookie |
| GET | `/api/billing` | session | `{ok, user, price, revolut:{link, bank, holder, iban, label}, payments}` |
| POST | `/api/billing/revolut/start` | session | `200 {reference, link, iban, holder, amountLabel, …}`; `409 already_pro` / `awaiting_approval` |
| POST | `/api/billing/revolut/confirm` | session | `200 {payment, user, pendingApproval:true}`; `400`/`404`/`409` |
| POST | `/api/billing/revolut/cancel` | session | `200 {payment}`; `409` if already paid |
| GET | `/api/admin/payments` | `x-folio-admin` | `{ok, price, payments}` (newest first, max 200) |
| GET | `/api/admin/users` | `x-folio-admin` | `{ok, users}` (max 500, newest first) |
| POST | `/api/admin/user` | `x-folio-admin` | `{email, plan}` or `{email, role}` or `{email, delete:true}` |
| POST | `/api/admin/approve` | `x-folio-admin` | `{reference}` → payment `paid`, user `pro` |
| POST | `/api/admin/reject` | `x-folio-admin` | `{reference}` → payment `canceled` |

Cross-site POSTs are rejected with `403` (Origin host must match), JSON bodies are capped at 8 KB, and each instance keeps a small in-memory throttle for registration and login. Bundling requires `@netlify/blobs` in `cv-studio/package.json` — without it the function fails with `Cannot find package '@netlify/blobs'`.

Admin endpoints authenticate with the `x-folio-admin` header matching the `FOLIO_ADMIN_TOKEN` environment variable (constant-time compare, never a query string, so the token stays out of access logs). `/admin` detects a paid Netlify deploy from `/api/health` and switches to token mode: paste the token once, it is kept in `localStorage`, and the panel lists every reference with Approve / Reject. On a self-hosted server the same page uses the SQLite admin session instead.

Netlify environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `FOLIO_ADMIN_TOKEN` | — | Required for `/api/admin/*` and the `/admin` panel on Netlify. Generate a long random string. |
| `FOLIO_OWNER_EMAILS` | `b727vince@gmail.com` | Comma-separated emails that get `plan = 'pro'` for free on registration and on every refresh. |
| `FOLIO_PRICE_CENTS` | `999` | Price in cents. |
| `FOLIO_REVOLUT_LINK` | `https://revolut.me/vinced08` | Revolut payment page. |
| `FOLIO_REVOLUT_IBAN` | `NL78REVO4930565251` | Bank transfer fallback. |
| `FOLIO_REVOLUT_HOLDER` | `Vince d` | Account holder shown in the paywall. |
| `RESEND_API_KEY` | — | Optional. When set, approving a payment mails the buyer "Folio Pro is active". Without it the editor still unlocks itself by polling. |
| `FOLIO_MAIL_FROM` | `Folio <onboarding@resend.dev>` | Sender for that mail. Resend only delivers to arbitrary addresses from a verified domain. |

## Pages & files

| File | What it is |
|---|---|
| `index.html` | Landing page: hero, workflow, templates, before/after, free band, features, testimonials, FAQ. |
| `app.html` | The CV editor: details form, live A4 preview, template and accent selection, PDF print flow. |
| `templates.html` | All ten templates with mini previews, tags, free/Pro labels and direct use buttons. |
| `pricing.html` | Free (€0) vs Pro (€9.99 once), what each unlocks, how payment works, FAQ. |
| `admin.html` | Admin panel: approves/rejects Revolut references, grants/revokes Pro, deletes accounts. Token mode on Netlify, session mode on the self-hosted server. Noindex. |
| `netlify/functions/api.mjs` | Netlify Function powering the public site: health, auth, billing, admin. Uses Netlify Blobs. |
| `themas.html` / `prijzen.html` | English redirect stubs for old Dutch URLs. |
| `server.py` | Python stdlib backend: static server + JSON API + SQLite + gated Pro bundle. **Never publish this file.** |
| `protected/pro.js` | Private Pro template bundle, served only at `/api/pro/bundle.js` to signed-in Pro accounts. **Never publish this file.** |
| `assets/js/pro-static.js` | Public static mirror of the Pro bundle, used only when no Folio backend is reachable (Netlify/GitHub Pages/static zip). The Python server blocks this path with 404. |
| `robots.txt` / `sitemap.xml` | Crawler rules and canonical sitemap for `https://folio-cv-builder.netlify.app/`. |

All pages share `assets/css/site.css` (tokens, marketing, auth modal, Fenn chat), `assets/css/app.css` (editor shell, all ten templates, paywall, print rules, dark mode) and `assets/js/site.js` (sprite, theme, nav, auth, refresh, Fenn). The editor adds `assets/js/app.js`; the admin panel adds `assets/js/admin.js` and `assets/css/admin.css`.

The seven Pro template styles live in `assets/css/app.css` (class names `cv-modern`, `cv-bold`, etc.); in self-hosted server mode their HTML generators live in `protected/pro.js` and are fetched at runtime as `/api/pro/bundle.js` only when the server says `plan === 'pro'`. On the free public site and other backend-less builds `assets/js/app.js` loads the public mirror `assets/js/pro-static.js` instead and treats every template as unlocked.

## Templates

| Template | Tier | Style |
|---|---|---|
| Premium | Free | Dark sidebar, optional profile photo, roomy main column |
| Editorial | Free | Warm and classic, centred header, numbered sections |
| ATS | Free | Single column, plain, CV-parser friendly, no photo |
| Modern | Pro | Light sidebar, round photo, fresh accents and skill chips |
| Bold | Pro | Strong dark header, gold rule, timeline for experience |
| Minimal | Pro | Lots of whitespace, centred header, subtle rules |
| Elegant | Pro | Classic serif, ornaments, italic accents |
| Tech | Pro | Terminal-inspired header, monospaced labels, separate rail |
| Executive | Pro | Wide navy band, serif name, corporate rail with skills and certifications |
| Creative | Pro | Colourful hero block, round photo, soft cards for skills |

`Pro` means a Folio account with `plan: 'pro'` — €9.99 once. Registration is free and stays free; the seven premium templates, the full accent palette and clean PDFs unlock only after a payment is approved. Owner emails (`FOLIO_OWNER_EMAILS`) skip the payment.

Profile photos are supported by Premium, Modern, Bold, Tech, Executive and Creative. ATS, Minimal and Elegant are text-only.

## Accounts, Pro & payments (self-hosted Python server)

Both backends implement the same model; only the storage and the admin auth differ. Netlify uses Blobs plus the `x-folio-admin` token; `python server.py` uses SQLite plus a logged-in admin role. The public site is the Netlify build.

**The server decides Pro.** `users.plan` (`free` | `pro`) is the only source of truth. The client never stores or trusts a Pro flag.

**Static builds have no accounts.** When `/api/health` is missing or not JSON (GitHub Pages, a plain file server), the site sets `html[data-mode="static"]`, loads `assets/js/pro-static.js`, unlocks every feature locally and hides the login/register UI. No request ever reaches a non-existent `/api`, so the register form cannot fail with a server error.

- **Accounts:** `POST /api/auth/register` (name, email, password ≥ 8 chars), `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`. Passwords are hashed with PBKDF2-HMAC-SHA256 (240,000 iterations, per-user salt). Sessions are random 256-bit tokens stored in SQLite; the `folio_session` cookie is `HttpOnly`, `SameSite=Lax`, `Path=/`, 30-day TTL (plus `Secure` when `FOLIO_COOKIE_SECURE=1`). Failed logins are rate-limited (8 per 5 min per IP+email); registration is capped per IP.
- **What the server stores:** account name/email/password hash, plan, role, session metadata and payment records. **CV data stays in your browser** (`localStorage`), never uploaded.
- **Price:** €9.99 one-time. No subscription, no renewals, no launch window and no rising price — `LAUNCH_PRICE_CENTS` and `REGULAR_PRICE_CENTS` are both 999 so the figure on the page and the amount charged can never disagree. `plan_renews_at` stays `NULL` for Pro.
- **Pay flow (Revolut + manual approval):**
  1. In the editor, the user opens the paywall (locked Pro template, accent, Upgrade button, or `?upgrade=1`). Signed-out visitors are sent to the login modal; Pro requires an account.
  2. `POST /api/billing/revolut/start` creates a `pending` payment with a server-generated reference (`REV-…`) and returns the Revolut link `https://revolut.me/vinced08`, holder `Vince d`, IBAN `NL78REVO4930565251`, the €9.99 amount and the reference. If a payment is already `submitted`, the server returns `409 awaiting_approval` with its reference.
  3. The checkout view shows the Revolut link, IBAN, amount and reference (copy buttons), then the user pays and clicks **I have paid — submit for approval**. Optional payer name / note are collected for matching.
  4. `POST /api/billing/revolut/confirm` moves `pending → submitted` (or with `FOLIO_REVOLUT_AUTO_CONFIRM=1` marks it paid and sets the account to Pro). It always requires the signed-in owner's reference.
  5. The editor shows **Awaiting approval**. It polls `/api/auth/me` every 20 seconds while that view is open, so Pro switches on by itself once the admin approves — the **Refresh status** button is there for an impatient click. `POST /api/billing/revolut/cancel` cancels a `pending` payment; a submitted one must be rejected by the admin.
  6. In `/admin`, the admin sees submitted payments and clicks **Approve → Pro** or **Reject**. Approve sets the payment to `paid` with `paidAt`, switches the user to `plan = 'pro'` and (with `RESEND_API_KEY`) mails the buyer. Reject sets it to `canceled`.
  7. Back in the editor, **Refresh status** calls `/api/auth/me` + `/api/billing`. Once `plan === 'pro'`, the client loads `/api/pro/bundle.js`, unlocks all templates/accents, and the user continues building. Any custom accent and any Pro template are kept only while the server reports Pro.
- **Pro bundle gating:** `GET /api/pro/bundle.js` returns `401` signed out, `403` signed in but not Pro, and `200` only when `plan === 'pro'`. Responses are `Cache-Control: no-store`, `Vary: Cookie`. `protected/pro.js` itself is blocked from static serving (`PRIVATE_TOP`) so it cannot be fetched directly.
- **Free vs Pro in the editor:** Free gets the 3 free templates, the default gold accent, full editor, live A4 preview, JSON backup export/import, and PDF export with the small footer watermark (`Made with Folio · free version`). Pro adds all 10 templates, every palette accent + custom colour picker, and watermark-free PDF export. `enforcePlan()` strips a Pro template or non-default accent when no server Pro is active (e.g. after logout, downgrade, or importing a backup), falling back to Premium + gold.
- **Managing Pro / downgrade:** Pro users see a Pro active view with payment history from `/api/billing` and a **Download receipt** button that opens a printable receipt (reference, amount, date, buyer, seller, IBAN) in a new tab. Downgrades are admin-only (in `/admin`, set the user to Free) — the client has no self-deactivate switch.
- **URL parameters:** `app.html?upgrade=1` (or `?pro=1`) opens the paywall; `app.html?template=<id>` selects a template (opening the paywall if Pro-only); `app.html?paid=1` is a return marker that reopens the awaiting/payment view after login; parameters are stripped from the URL afterwards. There are no licence-key or support-code parameters.
- **Admin panel (`/admin`):** shows totals (users, Pro, Free, revenue, awaiting payments), filters payments and accounts, approves/rejects submitted payments, grants/revokes Pro, toggles admin role, and deletes accounts (their sessions and payments cascade). All endpoints under `/api/admin/*` require a logged-in `role = 'admin'`; the last-admin guard prevents removing the final admin, and admins cannot demote/delete themselves through the panel. The overview, approve, reject, plan, role and delete responses all come from the server; the client only displays them.
- **Security notes:** the API validates `Origin`/`Host` on state-changing requests, limits JSON bodies to 32 KB, requires `Content-Type: application/json` for POSTs, sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin` and `Permissions-Policy`. State-changing actions return JSON errors with 4xx codes. The backend must run over HTTPS (via a tunnel or reverse proxy) before exposing it publicly; do not commit `server.py`, `protected/`, or `data/`.

### API reference

| Method | Path | Auth | Result |
|---|---|---|---|
| GET | `/api/health` | none | `{ok, service, time, revolutAutoConfirm}` |
| GET | `/api/auth/me` | optional | `200 {user}` or `401` |
| POST | `/api/auth/register` | none | `201 {ok, user}`; 409 duplicate email; 429 rate limit |
| POST | `/api/auth/login` | none | `200 {ok, user}`; 401 wrong credentials; 429 rate limit |
| POST | `/api/auth/logout` | session | `200 {ok}`; clears cookie |
| GET | `/api/billing` | session | `{ok, user, payments, revolut}` |
| POST | `/api/billing/revolut/start` | session | `200 {ok, url, bank, holder, iban, reference, payment, …}`; 409 `already_pro` / `awaiting_approval` |
| POST | `/api/billing/revolut/confirm` | session | `200 {ok, payment, user, message}` (pending approval, or paid when auto-confirm); 400/404/409 |
| POST | `/api/billing/revolut/cancel` | session | `200 {ok, message}`; 409 if not pending |
| GET | `/api/pro/bundle.js` | Pro only | `200` JS bundle; 401/403 otherwise |
| GET | `/api/admin/overview` | admin | stats, users, payments |
| POST | `/api/admin/payments/<id>/approve` | admin | payment → paid, user → pro |
| POST | `/api/admin/payments/<id>/reject` | admin | payment → canceled |
| POST | `/api/admin/users/<id>/plan` | admin | `{plan: 'free'|'pro'}` |
| POST | `/api/admin/users/<id>/role` | admin | `{role: 'admin'|'user'}` |
| POST | `/api/admin/users/<id>/delete` | admin | `{confirm: true}` |

## What it does

- **Ten templates** — three free without an account, all ten with Pro (€9.99 once); every template renders from the same data on A4.
- **Live preview** — every keystroke updates the A4 page. The page counter turns orange when the CV spills onto a second page.
- **Accent colour** — six palette swatches plus a custom colour picker; gold is free, the full palette is part of Pro.
- **Sections** — personal details and profile photo, summary, experience, education, skills, languages, tools, certifications and extras.
- **Backups** — export the CV as a JSON file and import it later, on another device or browser. Older `cv-studio` backup files are accepted; backups are re-checked against the account plan on import.
- **Mobile & tablet** — the editor switches to separate **Edit** and **Preview** tabs on small screens with a sticky top bar.
- **Themes** — follows the operating system by default and updates live when the OS switches; the theme button overrides it and stores the choice under `folio.theme.v1`. A small inline script sets the theme before CSS paints, so dark mode never flashes light. CV paper stays white for print.
- **Fenn** — the built-in fox assistant answers questions about templates, PDFs, privacy and accounts from a fixed local playbook. No network calls.
- **Accounts** — optional free registration, login and logout. On the public site they run on Netlify Functions + Blobs, with Pro attached to the account; on the self-hosted server they run on SQLite with the same payment flow.
- **Receipt** — Pro accounts can download a printable receipt for their one-time payment from the Pro panel (and right after activation).

## Saving a PDF

1. Click **Download PDF** in the top right.
2. Click **Open print window**.
3. In the print dialog choose:
   - Destination: **Save as PDF**
   - Paper size: **A4**
   - Margins: **None**
   - **Background graphics** on (for dark sidebars and colour blocks)
4. Click **Save**.

`Ctrl+P` also works: the print stylesheet hides the editor, modals, chat and toasts and prints only the CV. Signed out or on Free, the PDF carries a small `Made with Folio · free version` footer; Pro prints it clean. The self-hosted server uses the same watermark split.

## Privacy

- **CV data stays in your browser:** CV fields, photo and backup data live in `localStorage` (`folio.cv.v1`, legacy `cvstudio.v1`). They are never uploaded to the server.
- **Public site accounts:** name, email, salted `scrypt` password hash, plan, session records and payment references are stored in Netlify Blobs (`folio-users`, `folio-sessions`, `folio-payments`). Payment details never include a card number — the transfer happens in Revolut or the buyer's bank. No card number ever reaches the site — payment happens in Revolut or the user's own bank. Logging out deletes the session record. The CV itself is never uploaded.
- **Self-hosted accounts and payments:** name, email, password hash, plan, role, session token metadata and Revolut payment records are stored in `data/folio.db`. Logging out ends the session; deleting the account in `/admin` removes its sessions and payment rows too.
- **No third-party trackers:** the site loads no external fonts, scripts, images or analytics. The only outbound link is the Revolut payment page, and only inside the paywall after a payment request is started.
- **Per-browser CV storage:** clearing browser data removes your saved CV — export a backup first from the bottom of the editor. Your Folio account stays on the server, so Pro follows you across devices after logging in.

## Deploying

### Netlify (public site, real accounts, paid Pro) — folio-cv-builder.netlify.app

The canonical public site is <https://folio-cv-builder.netlify.app/>, deployed from the public-only build (never the private server directory). `netlify.toml` publishes the site root and bundles `netlify/functions/api.mjs` as `/api/*`; Netlify Blobs supplies storage for accounts, sessions and payments, so there is no external database. Set `FOLIO_ADMIN_TOKEN` and `FOLIO_OWNER_EMAILS` in the Netlify UI before the first paid deploy — without the token `/api/admin/*` answers `403` and no payment can be approved.

Deploy from `cv-studio/` so the config and function directory are picked up:

```bash
npx netlify-cli deploy --prod --dir <static-build-dir> --site fa2c7611-330b-4507-b09e-8b7c10443468
```

`@netlify/blobs` must be installed in `cv-studio/` (`npm install @netlify/blobs`) or the function bundle fails. Never deploy `server.py`, `protected/`, `data/`, `.git/`, `node_modules/` or the Python `admin.html` backend. `robots.txt` and `sitemap.xml` make the public pages crawlable.

### GitHub Pages / plain static (all features unlocked, no accounts)

The public repository's `main` branch mirrors the pages at <https://asfdfewfwfw.github.io/cv-studio/>. There is no API there, so `assets/js/app.js` probes `/api/health`, sees no Folio backend, sets static mode and unlocks all 10 templates, every accent + custom colour and watermark-free PDFs locally. `site.js` hides the account UI instead of letting the register form hit a missing endpoint. `server.py`, `protected/` and `data/` stay ignored by `.gitignore` and must never be pushed to the public repo or Pages output.

### Full app (accounts, payments, admin, Pro) — private server

Run `python server.py` behind HTTPS:

- **Local network / testing:** bind `127.0.0.1:8781` and use it directly (or a tunnel).
- **Internet:** run the server on a VPS or local machine and expose it through a reverse proxy (Caddy/nginx) or `cloudflared tunnel`. Set `FOLIO_COOKIE_SECURE=1` and `FOLIO_TRUST_PROXY=1`, and keep `FOLIO_HOST=127.0.0.1` when a local proxy forwards to it.
- **Admin:** sign up with the email in `FOLIO_ADMIN_EMAILS` (default `b727vince@gmail.com`), open `/admin`, and approve each Revolut payment after checking the reference against the Revolut account. Keep `FOLIO_REVOLUT_AUTO_CONFIRM` unset in production.
- Update `og:image`, `og:url` and `canonical` tags if the public URL changes.

## Project structure

```text
cv-studio/
├── index.html                     Landing page
├── app.html                       CV editor shell with print modal
├── templates.html                 All 10 templates with previews
├── pricing.html                   Free €0 vs Pro €9.99 once, FAQ
├── admin.html                     Admin panel shell: token mode on Netlify, session mode on the server (noindex)
├── netlify.toml                   Netlify config: publish root, functions dir, headers
├── netlify/functions/api.mjs      Public site API: health, auth, billing, admin (Netlify Blobs)
├── package.json                   @netlify/blobs dependency for the function bundle
├── server.py                      Python backend: static + API + SQLite + Pro gating (private)
├── protected/pro.js               Pro template bundle, served only to Pro accounts (private)
├── data/                          SQLite database (created at runtime, private)
├── Start Folio.bat                Windows launcher (starts server, opens browser)
├── assets/
│   ├── css/site.css               Tokens, marketing, auth modal, Fenn chat
│   ├── css/app.css                Editor shell, 10 CV template styles, paywall, print, dark mode
│   ├── css/admin.css              Admin panel styles
│   ├── js/site.js                 Shared layer: sprite, nav, theme, auth, Fenn, toasts
│   ├── js/app.js                  Editor, preview, backups, paywall and Pro bundle loader
│   ├── js/pro-static.js           Public Pro mirror for backend-less static mode (blocked by server.py)
│   ├── js/admin.js                Admin panel logic (payments, users, token/server modes)
│   ├── favicon.svg                Gold fox mark on navy
│   └── og-image.png               1200×630 social preview
├── .gitignore
└── README.md
```

No build step for the site itself. Marketing pages load `app.css` then `site.css`; `app.html` loads `site.css` then `app.css` and both scripts (`site.js` before `app.js`). `admin.html` loads `site.css` then `admin.css` and `admin.js`. The only Node dependency is `@netlify/blobs`, used solely when Netlify bundles `netlify/functions/api.mjs`.

## Customising

- **Plan modes:** `isPro()` is `staticFree || authUser.plan === 'pro'`. A backend-less build (GitHub Pages, unzipped zip) sets `staticFree` and unlocks everything locally. A paid backend (`free:false`) keeps the gate on the account plan. `serverFree` (health says `free:true`, no paid flag) loads the public bundle and hides the price copy for self-hosters who give Pro away. `assets/js/site.js` reads the same health payload to relabel the account menu.
- **Public accounts:** endpoints live in `netlify/functions/api.mjs`; session TTL, body cap, email regex and throttle windows are constants at the top of that file. Blob store names are `folio-users` and `folio-sessions`.
- **Prices, Revolut details, admin/owner emails, session TTL:** constants and env vars at the top of `server.py` (`LAUNCH_PRICE_CENTS`, `REGULAR_PRICE_CENTS`, `REVOLUT_IBAN`, `REVOLUT_HOLDER`, `REVOLUT_LINK`, `SESSION_TTL`, `FOLIO_ADMIN_EMAILS`, `FOLIO_OWNER_EMAILS`) and at the top of `netlify/functions/api.mjs` (`PRICE_CENTS`, `PRICE_LABEL`, `REVOLUT`, `ADMIN_TOKEN`, `OWNER_EMAILS`). Display fallbacks live in `assets/js/app.js` (`PRO_PRICE`, `REVOLUT_FALLBACK`) and shared copy in `assets/js/site.js`. Change the price in all three places or the page and the charge drift.
- **Templates (free):** `premiumTemplate`, `editorialTemplate`, `atsTemplate` in `assets/js/app.js`; CSS under the `CV-TEMPLATES` banners in `assets/css/app.css`.
- **Templates (Pro):** `protected/pro.js` exports `window.FolioProBundle = { templates }` keyed `modern`, `bold`, `minimal`, `elegant`, `tech`, `executive`, `creative`. Each function receives `{ state, esc, has, lines, period, initials, LEVELS, contactItems, jobsHTML, educationHTML, certsHTML, slugify }` and returns HTML. Add a template by extending `TEMPLATE_META` in `app.js`, writing its generator in `pro.js` and adding CSS in `app.css`.
- **Accounts & auth:** the public site uses `netlify/functions/api.mjs`; the self-hosted server uses `/api/auth/*` in `server.py`. Client calls live in `assets/js/site.js` (`window.FolioAuth` with `currentUser`, `refresh`, `register`, `login`, `logout`, `open`, `close`, `ready`).
- **Payments & admin:** payment/approval handlers in `server.py`; paywall views (`paywallOfferHTML`, `paywallCheckoutHTML`, `paywallSubmittedHTML`, `paywallSuccessHTML`, `paywallManageHTML`) in `assets/js/app.js`; admin UI in `admin.html` + `assets/js/admin.js` + `assets/css/admin.css`. Keep Fenn's payment replies in `assets/js/site.js` in sync if the flow changes.
- **Your own data:** CV data is under `folio.cv.v1` (legacy `cvstudio.v1`); theme under `folio.theme.v1`. Legacy `folio.pro.v1` / `cvstudio.pro.v1` / `folio.order.ref.v1` keys are no longer read or written.

## Testing the self-hosted Pro flow locally

1. Start with `FOLIO_REVOLUT_AUTO_CONFIRM=1 python server.py` (or leave it off and approve manually in `/admin`).
2. Open <http://127.0.0.1:8781/app.html>, click a locked Pro template (e.g. Modern) → paywall → create account → **Continue to Revolut payment** → pay/reference screen shows `REV-…`, IBAN and link → **I have paid — submit for approval**.
3. Auto-confirm on: Pro activates immediately, the bundle loads, all 10 templates + accents unlock, PDF prints clean. Auto-confirm off: status shows Awaiting approval; sign in at `/admin` as the admin email, approve the payment, return to the editor and click **Refresh status**.
4. Lock check: log out (or set the user to Free in `/admin`) and reload `app.html` — a Pro template falls back to Premium, custom accent returns to gold, and `/api/pro/bundle.js` returns 401/403.
