# Folio

A CV builder that runs entirely in your browser. Start free with three templates, watch your CV take shape live on a real A4 page, and download it as a PDF. Folio Pro unlocks all ten designs, every accent colour and watermark-free PDFs for one payment. No backend, no tracking, no build step.

**Live:** <https://asfdfewfwfw.github.io/cv-studio/> — static site hosted on GitHub Pages from this repository's `main` branch. The server only serves the files in this folder; your CV and account never leave your browser. The only online check is the license-key verification against the store (Gumroad or Lemon Squeezy).

![Folio — Your CV deserves better](assets/og-image.png)

## Quick start

Double-click `Start Folio.bat` (or open `index.html` directly). The script opens Folio in your default browser. Nothing to install, no build, no internet connection needed.

- Works in modern browsers (Edge, Chrome, Firefox, Safari).
- If Windows shows a security prompt because the file came from the internet, choose **More info → Run anyway**, or simply open `index.html` directly.
- From the landing page, click **Open editor** or **Start free** to enter the builder (`app.html`).
- The first visit loads the sample CV of Alex Morgan (fictional). Click **Start my own CV** or edit any field to make it yours.
- Progress saves automatically in your browser (`localStorage`).

## Pages

| File | What it is |
|---|---|
| `index.html` | Landing page: hero with live CV sheets, stats, highlighted templates, three-step workflow, before/after, Pro band, features, testimonials, FAQ and final CTA. |
| `app.html` | The CV editor: details form, live A4 preview, template and accent selection, PDF print flow, Pro paywall, license-key activation and Revolut transfer fallback. |
| `templates.html` | All ten templates with mini previews, tags, free/Pro labels and direct use buttons. |
| `pricing.html` | Free vs Pro comparison, plan cards, value props, guarantee, billing FAQ and upgrade CTA. |
| `themas.html` / `prijzen.html` | Tiny English redirect stubs kept so old Dutch links land on `templates.html` / `pricing.html`. |

All pages use relative paths and share `assets/css/site.css` for the marketing pages. `assets/css/app.css` holds the editor shell, the ten CV templates, paywall styling and print rules. Every page also loads `assets/js/site.js`: shared theme toggle, navigation, local auth modal, Fenn chat widget, toasts, countdowns and reveal animations.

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

Profile photos are supported by Premium, Modern, Bold, Tech, Executive and Creative. ATS, Minimal and Elegant are intentionally text-only.

## Accounts, Pro & checkout (license keys)

- **Price:** €9.99 one-time — €29 regular price, shown as 66% off during the launch offer. No subscription. Price strings live in `PRO_CONFIG` in `assets/js/app.js` and in the shared copy in `site.js`.
- **Locking:** the seven Pro templates appear in the editor and on `templates.html` with a lock. Clicking one opens the paywall offer.
- **License check:** Pro is unlocked by a **license key**, not a free-for-all confirmation button. Keys are verified online against the store before Pro turns on. Configure `PRO_CONFIG.license` in `assets/js/app.js`:
  - `provider`: `'gumroad'` (default) or `'lemonsqueezy'`.
  - `productId`: your Gumroad product ID. Create the product on Gumroad, enable **license keys** in the product settings, and paste the ID here.
  - `checkoutUrl`: your checkout page, e.g. `https://yourname.gumroad.com/l/folio-pro`. When set, the offer shows **Buy Folio Pro — €9.99** and the Revolut transfer becomes the secondary button.
  - `recheckHours`: how often a stored key is re-verified (default `24`).
- **Verification:** `verifyLicenseKey()` POSTs to `https://api.gumroad.com/v2/licenses/verify` (or Lemon Squeezy's `https://api.lemonsqueezy.com/v1/licenses/validate`) straight from the browser — both APIs send `Access-Control-Allow-Origin: *`, so no backend is needed. Unknown, refunded, chargebacked, disputed, expired or disabled keys are rejected. The verified key, email, product ID and timestamp are stored under `folio.pro.v1` and mirrored to the local account.
- **Re-check:** on load and before opening the print dialog, a key older than `recheckHours` is re-verified. A refunded/chargebacked key revokes Pro automatically. A network failure never revokes Pro — it keeps the local unlock and retries later.
- **Before Gumroad is configured:** `productId` and `checkoutUrl` are empty, so license verification reports "not configured" and only the support code works. Fill in both in `PRO_CONFIG.license` to switch on automatic payments and license delivery.
- **Revolut transfer (manual fallback):** `PRO_CONFIG.payment` holds `bank: 'Revolut'`, `holder: 'Vince d'`, `iban: 'NL78REVO4930565251'` and `link: 'https://revolut.me/vinced08'`. **Pay by Revolut transfer** shows the Revolut payment-page button, IBAN, generated reference `FOLIO-XXXXXX` (stored under `folio.order.ref.v1`) and the support email `PRO_CONFIG.transferEmail` (`support@folio.cv`). The buyer pays and emails their receipt; you reply with a license key from the store and they activate it. There is no untrusted self-unlock button.
- **Pro codes:** in the paywall, choose **I have a license key** and enter a license key or support code. Support codes (`PRO_CONFIG.codes`, currently `FOLIO-PRO-2026`) activate without a network check. They are deliberately not shown in page copy, Fenn chat or marketing; like any client-side unlock they are visible in the JS source and are not a security boundary.
- **Honest security note:** GitHub Pages is a static host. The UI no longer offers a one-click unlock, and keys are checked against the store, so casual bypass is gone — but code that runs in the browser can still be modified by a determined user (DevTools / localStorage). Do not put secrets in this repo; the Gumroad product ID and checkout URL are public by design.
- **Local accounts:** visitors can register and log in from the nav (email, name, password). Accounts live in `localStorage` under `folio.users.v1`; the session is `folio.session.v1`. Registering is optional, and an account with Pro keeps Pro across logins on the same browser.
- **Pro storage:** `folio.pro.v1` stores `{ pro, code, license: { key, provider, productId, email, verifiedAt, purchaseAt }, since }`; older `cvstudio.pro.v1` values are migrated on read.
- **Managing Pro:** **Pro active** in the top bar opens the manage view, which shows the masked license key and email, and lets you turn Pro off on this device. CV data is untouched; a Pro-only template falls back to Premium.
- **Watermark:** the free version prints a small footer watermark (`Made with Folio · free version`). Pro removes it and the print dialog confirms Pro is active.
- **URL parameters:** `app.html?upgrade=1` (or `?pro=1`) opens the paywall, `app.html?template=<id>` selects a template (opening the paywall first if it is Pro-only), `app.html?code=<code>` applies a support code, `app.html?license=<key>` verifies a license key automatically and `app.html?paid=1` opens the offer with the key form ready (it never unlocks anything by itself). Parameters are stripped from the URL afterwards.

## What it does

- **Ten templates** — three free, seven with Pro, all rendered from the same data on A4.
- **Live preview** — every keystroke updates the A4 page. The header tells you whether the CV fits on one page; the counter turns orange when it spills onto a second.
- **Accent colour** — six palette swatches plus a custom colour picker.
- **Sections** — personal details and profile photo, profile summary, experience, education, skills, languages, tools, certifications and extras.
- **Backups** — export the CV as a JSON file and import it later, on another device or browser. Folio also accepts older `cv-studio` backup files.
- **Mobile & tablet** — the editor switches to separate **Edit** and **Preview** tabs on small screens, with a sticky top bar.
- **Themes** — light and dark mode via the sun/moon button; the CV paper itself stays white for print. Preference is stored under `folio.theme.v1`.
- **Fenn** — the built-in fox assistant answers questions about templates, pricing, Pro, PDFs, privacy, accounts and checkout from a fixed local playbook. No network calls.
- **Paywall and local auth** — registration, login, logout, license-key verification, Revolut transfer fallback and Pro management are interactive and stored locally. There is no backend.

## Saving a PDF

1. Click **Download PDF** in the top right.
2. Click **Open print window**.
3. In the print dialog choose:
   - Destination: **Save as PDF**
   - Paper size: **A4**
   - Margins: **None**
   - **Background graphics** on (for dark sidebars and colour blocks)
4. Click **Save**.

Most browsers remember these settings, so next time is quicker. `Ctrl+P` also works: the print stylesheet hides the editor, modals, chat and toasts and prints only the CV.

> Keep the CV to one A4 page where you can. The counter above the preview turns orange as soon as it gets longer; trim text or switch to a more compact template.

## Privacy

- All CV data, account records, Pro status, license record and the checkout reference stay in your browser's `localStorage`. The web server only serves the static site files — your CV is never uploaded to it, stored on it, or sent anywhere.
- The site loads no external fonts, scripts, images or trackers. The only network requests are the license-key check against Gumroad/Lemon Squeezy (when you activate or re-check a key) and the payment page you choose to open; without those it works fully offline.
- Storage is per browser and per device. Clearing browser data removes your CV, account and Pro status — export a backup first from the bottom of the editor.
- Profile photos are resized locally and stored as a data URL in the same browser storage. Oversized photos are dropped gracefully without losing the rest of the CV.
- Checkout never asks for card details on this site. Card, Apple Pay, iDEAL and Revolut payments happen on the store's hosted checkout page, or by bank transfer to the Revolut IBAN with the generated reference.

## Deploying

The folder is a plain static site. It is deployed on **GitHub Pages**:

- Repository: <https://github.com/asfdfewfwfw/cv-studio> (branch `main`, folder `/root`)
- Public URL: <https://asfdfewfwfw.github.io/cv-studio/>

To publish a change, commit and push to `main`; Pages rebuilds automatically. `og:image`, `og:url` and `canonical` tags point at the GitHub Pages address; update them if you move to another host. All app paths are relative, so the site also works in a subfolder or on a custom domain.

Other static hosts (Netlify Drop, Cloudflare Pages, Vercel) work without changes, as long as the host serves static files only. License verification runs directly against the store's CORS-enabled API, so no server is required; if you later want the Pro content itself served only after a server-side check, that would need a backend or edge function (for example a Cloudflare Worker).

## Project structure

```text
cv-studio/
├── index.html                     Landing page
├── app.html                       CV editor shell with paywall and print modal
├── templates.html                 All 10 templates with previews
├── pricing.html                   Free vs Pro, value props and FAQ
├── themas.html / prijzen.html     Redirect stubs for old Dutch URLs
├── Start Folio.bat                Double-click launcher for Windows
├── assets/
│   ├── css/app.css                Editor shell, 10 CV templates, paywall, dark mode, print rules
│   ├── css/site.css               Marketing pages, auth modal, Fenn chat, theme tokens
│   ├── js/app.js                  Data, editor, preview, storage, backup, Pro and Revolut checkout
│   ├── js/site.js                 Shared layer: sprite, nav, theme, auth, Fenn, countdowns, toasts
│   ├── favicon.svg                Gold fox mark on navy
│   └── og-image.png               1200×630 social preview
└── README.md
```

No dependencies, no build tool. Marketing pages load `app.css` (shared tokens and template swatches) then `site.css`; `app.html` loads `site.css` then `app.css` and both scripts (`site.js` before `app.js`).

## Customising

- **App colours and base styles:** edit the variables in `:root` at the top of `assets/css/app.css`. The marketing theme lives in `assets/css/site.css`; dark shell overrides sit at the bottom of `app.css`.
- **Sample data:** the `DEMO` object near the top of `assets/js/app.js` holds the fictional Alex Morgan CV used as the starting preview.
- **Templates:** CV markup lives in `assets/css/app.css` under the `CV-TEMPLATES` banner; the HTML is generated by the `*Template()` functions in `assets/js/app.js` (`premiumTemplate`, `editorialTemplate`, `atsTemplate`, `modernTemplate`, `boldTemplate`, `minimalTemplate`, `elegantTemplate`, `techTemplate`, `executiveTemplate`, `creativeTemplate`). To add one, extend `TEMPLATE_META`, write the renderer and add the CSS.
- **Paywall, codes & payments:** price, regular price, discount, payment details, license store config and codes are in `PRO_CONFIG` in `assets/js/app.js`. `license.provider`, `license.productId` and `license.checkoutUrl` drive online license-key verification and the Buy button; `payment.link` holds `https://revolut.me/vinced08`, `payment.iban` the Revolut IBAN, `payment.holder` the account-holder name and `transferEmail` the receipt email for transfer buyers. Activation lives in `verifyLicenseKey`, `revalidateLicense`, `activatePro` and `deactivatePro`. Paywall copy is in `paywallOfferHTML()`, `paywallCheckoutHTML()`, `paywallSuccessHTML()` and `paywallManageHTML()`. Keep Fenn's payment reply in `assets/js/site.js` in sync if the flow changes.
- **Accounts:** auth logic and storage keys are in `assets/js/site.js` (`folio.users.v1`, `folio.session.v1`), exposed as `window.FolioAuth`. Note this is a local auth layer, not a security boundary.
- **Your own data:** fill it in through the editor. CV data is stored under `folio.cv.v1`; Pro status and license record under `folio.pro.v1`; checkout reference under `folio.order.ref.v1`.

## Tips

- Keep skills short and concrete (8–10 strong ones), and start each experience bullet with a verb and a result.
- Export a backup before clearing browser data or switching devices.
- To test the Pro flow without triggering a transfer, open `app.html?code=FOLIO-PRO-2026`, or use **I already have a Pro code** in the upgrade window. The checkout can be inspected without paying by closing the window before confirming.
