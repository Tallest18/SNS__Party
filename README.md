# SNS Website: tickets, party pages, admin and door scanner

This is the **website** of the SNS (Sugar & Secrets) platform: everything people see and tap. Guests use it to find
a party and buy tickets; the host and her team use it to run parties from their phones; the door team uses it to scan
tickets. All the rules, records and secret keys live in the backend
([SNS_backend](https://github.com/Tallest18/SNS_backend)), which this website talks to.

> **Not technical?** Read the first half ("What it is" to "Words you might see"). It's a plain-language tour.
> The second half, "For developers", is for whoever installs and runs it.

---

## Contents

1. [What it is](#what-it-is)
2. [A tour for guests](#a-tour-for-guests)
3. [Buying a ticket in under a minute](#buying-a-ticket-in-under-a-minute)
4. [A tour for the host and team (admin)](#a-tour-for-the-host-and-team-admin)
5. [The door scanner](#the-door-scanner)
6. [How the website fits with the backend](#how-the-website-fits-with-the-backend)
7. [Safety and privacy, in plain words](#safety-and-privacy-in-plain-words)
8. [The look](#the-look)
9. [Words you might see](#words-you-might-see)
10. [For developers](#for-developers)

---

## What it is

**SNS (Sugar & Secrets)** runs themed, adults-only house parties in Lagos. Most guests arrive from a WhatsApp
status or Instagram on their phone. This website is built for that moment: it opens fast on a phone, shows the party,
and gets the guest a QR ticket on WhatsApp within a minute. It is also the host's control room and the door team's
scanner, all in one place.

It has three parts:

| Part | Address | Who uses it |
|---|---|---|
| **Public site** | `/`, `/events`, `/e/<party>`… | Guests and anyone curious |
| **Admin** | `/admin` | The host, admins and promoters (sign-in with two-step login) |
| **Door scanner** | `/scan` | Door staff, on their phones (can be installed like an app) |

## A tour for guests

| Page | What's there |
|---|---|
| **Home** (`/`) | The next party with a countdown and "Get tickets", other upcoming parties, a "get first access on WhatsApp" sign-up (box unticked unless the guest ticks it), what past guests said, recent photos and sponsor logos. |
| **Events** (`/events`) and **Past editions** (`/past`) | Every upcoming party, and the parties that already happened. |
| **Party page** (`/e/<party>`) | Flyer, date and time, area (the exact address can stay hidden until shortly before), ticket types with prices and how many are left, dress code, rules, share buttons, and "Notify me" when sold out. |
| **Checkout** (`/e/<party>/checkout`) | Choose tickets, enter name and WhatsApp number (and friends' details if buying for them), apply a promo code, pay on Paystack. |
| **My account** (`/account/…`) | Sign in with a 6-digit code sent on WhatsApp (no password). *My tickets* (QR codes, pass a ticket to a friend, invite friends), *Rewards* (points and tier), *Photos of me*, *Messages & privacy* (stop messages, ask for data deletion). |
| **Gallery** (`/gallery`) | Party photos to view and download. Anyone can ask for a photo to be taken down. |
| **Check a ticket** (`/verify`) | Paste a ticket code to see if it's real and unused, before buying one from someone. |
| **Partner with us** (`/partner`) | Brand partnerships, sponsorship and private bookings. |
| **About** and **Privacy** (`/about`, `/privacy`) | Who SNS is; what data is kept, why, and the guest's rights. |

## Buying a ticket in under a minute

1. Tap the link on a WhatsApp status → the party page opens.
2. Tap **Get tickets**, choose how many, type name and WhatsApp number.
3. Tap **Pay** → Paystack opens (card, bank transfer or USSD).
4. Back on the site: "You're in!" The QR ticket is on the screen **and** arrives on WhatsApp.
5. At the door, show the QR. It works once.

The ticket is only created after the backend has confirmed the payment with Paystack, so there are no "paid but no
ticket" or "ticket but not paid" surprises.

## A tour for the host and team (admin)

Everything works on a phone. The menu only shows what the person's role allows.

| Section | What you can do |
|---|---|
| **Overview** | Money today, this week, this month (gross, Paystack fees, refunds, net), tickets sold, check-in rate, a 30-day sales chart, upcoming parties, and a list of things waiting for you. |
| **Compare editions** | How each party did against the others: tickets, money, share sold, check-ins, returning guests, conversion. |
| **Events** | Create and edit parties and ticket types, upload the flyer, publish, pause sales instantly, assign the door team, see *All the numbers* (sales over time, where buyers came from with WhatsApp broken out, the visit → checkout → paid funnel, promo codes, referrers), print the **guest list** (PDF) or download it (CSV), the waitlist, share images for WhatsApp status. |
| **Orders** | Find any order, resend tickets, refund, give free (comp) tickets. |
| **Gallery** and **Feedback** | Upload photos (watermarked automatically), tag guests, answer take-down requests, read feedback and choose testimonials for the home page. |
| **Audience** | Past guests (numbers masked), groups ("came to 2+ parties", "bought VIP"…), import and export, privacy requests. |
| **Broadcasts** | Write a message, pick a group, preview, send a test, send now or schedule; see delivered, read and clicked. |
| **Promo codes**, **Referrals**, **Loyalty** | Discount and secret-ticket codes; friends' referral rewards and flagged cases; loyalty points, tiers, member prices and early access. |
| **Enquiries** | Messages from the partner/booking form. |
| **Settings** | WhatsApp number, Instagram, domain, **look** (colours, headline font, logo), sponsors, referral reward, who pays the card fee, and which outside services are connected. |
| **Staff** (Owner) | Invite people, change roles, switch accounts off, sign someone out everywhere. |
| **Activity** | Who did what and when, in plain words. Nobody can edit or delete it. |

Promoters see only **My sales**: their link, codes, sales and commission.

## The door scanner

Door staff open `/scan` on their phone and sign in. The first time, they name the phone ("Door 1"). Then:

- Point the camera at a QR: a big **green VALID** (let them in), **red ALREADY USED** (with when and at which door),
  or **INVALID**.
- Search by name if someone's phone died (numbers are masked).
- Live counts: how many are in, per ticket type.
- **Works offline.** If the venue's internet drops, the phone keeps checking tickets from a protected list it
  downloaded earlier, then syncs when the connection is back. If two phones let the same ticket in while offline,
  the host is alerted.

## How the website fits with the backend

```
   Guest / host / door phone
              │
              ▼
   ┌─────────────────────────────┐
   │  WEBSITE  (this repository) │   pages, forms, buttons, the scanner camera
   └─────────────────────────────┘
              │  secure requests, only through one file: src/lib/api.ts
              ▼
   ┌─────────────────────────────┐
   │  BACKEND  (SNS_backend)     │   the rules, the records, the secret keys,
   └─────────────────────────────┘   payments, WhatsApp, the database
```

The website holds **no secret keys** and never reads the database. Its only settings are public ones (the site
address, the backend's address, the WhatsApp number and the public bot-check key). Every request is checked again by
the backend, so changing something in the browser (a price, a role) achieves nothing.

## Safety and privacy, in plain words

- **Official site warning.** The footer says SNS only sells tickets on this site and the official WhatsApp, and
  `/verify` lets anyone check a ticket before buying it second-hand.
- **QR codes that can't be copied usefully.** In *My tickets* the QR changes every 30 seconds, so a screenshot
  posted online stops working. Each ticket gets in once.
- **Strong staff sign-in.** Password plus an authenticator app for the host and admins; refunds, exports and
  broadcasts ask for a fresh code.
- **Bots kept out.** Cloudflare's "are you human?" check on checkout, sign-in codes and forms.
- **Privacy.** Marketing boxes are never pre-ticked; every message can be stopped; guests can ask for their data to
  be deleted. Staff see masked numbers (`+234 803 *** 4521`). Visit counting uses one random number per browser tab,
  no cookies and no IP address, and is skipped for browsers that ask not to be tracked.
- **Browser protections.** Strict security headers (no framing, content security policy, HTTPS only) are set in
  `next.config.ts`, and links that send people away after payment only go to allowed addresses.

The full list of threats, defences and the automated test that proves each one is in
[SECURITY.md](https://github.com/Tallest18/SNS_backend/blob/master/SECURITY.md), and every judgement call with its
reason is in [DECISIONS.md](https://github.com/Tallest18/SNS_backend/blob/master/DECISIONS.md) (both in the backend
repository, as they cover the whole platform).

## The look

Black background, hot **pink** and **blue** from the SNS flyers, a brush-style headline font (Knewave) and a clean
body font (Inter). Every colour comes from one list of brand tokens (`src/app/globals.css`), and their contrast is
tested so text stays readable (WCAG AA). The host can change the main colours, the headline font and the logo in
**Admin → Settings → Look**; the site adjusts the shades so text stays readable whatever she picks.

## Words you might see

| Word | Meaning |
|---|---|
| **Frontend / website** | This project: what people see and tap. |
| **Backend / API** | The server project that does the work and keeps the records. The website asks it for everything. |
| **Page / route** | An address on the site, like `/events` or `/admin/orders`. |
| **Environment variables** | Settings given to the website when it starts (here only public ones, like the site's address). |
| **Paystack** | The Nigerian payment service that takes cards, bank transfers and USSD. |
| **QR code** | The square barcode on each ticket that the door scanner reads. |
| **2FA** | Two-step sign-in: password plus a 6-digit code from an authenticator app. |
| **PWA** | A website that can be installed on a phone's home screen and work offline (the door scanner). |
| **Deploy** | Put a new version online (this site is meant for Vercel). |

---

## For developers

### Built with

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS 4 · TanStack Query · React Hook Form +
Zod · Vitest · npm. Node.js 22.12+ (24 recommended).

> **Next.js 16 has breaking changes** from older versions. Read [AGENTS.md](AGENTS.md) and the guides in
> `node_modules/next/dist/docs/` before changing framework-level code.

### Folder map

```
frontend/
├── src/
│   ├── app/
│   │   ├── (public)/          the public site: home, events, party pages, checkout, account, gallery, verify, partner, privacy
│   │   ├── admin/             sign-in, invite, and the dashboard screens under admin/(dashboard)/
│   │   ├── scan/              the door scanner (installable, works offline)
│   │   ├── share-card/        WhatsApp share images for a guest's ticket
│   │   ├── status-pack/       status images for the host (flyer, countdown, "almost gone")
│   │   ├── layout.tsx         fonts, providers
│   │   ├── globals.css        brand colour tokens (the only place hex colours live)
│   │   └── sitemap.ts, robots.ts, opengraph-image.tsx
│   ├── components/            ui/ (buttons, cards, fields, toasts), site/, checkout/, account/, tickets/,
│   │                          gallery/, feedback/, scan/, admin/ (incl. charts and analytics)
│   ├── lib/
│   │   ├── api.ts             THE ONLY file that talks to the backend
│   │   ├── public-data.ts     server-side loaders for public pages
│   │   ├── validators.ts      form rules (mirroring the backend's)
│   │   ├── theme.ts, visit.ts, analytics.ts, checkout.ts, scanner/ …
│   │   └── *.test.ts          unit tests next to the code
│   ├── types/api.ts           the shapes of the backend's answers
│   └── proxy.ts               sends signed-out visitors of /admin to the sign-in page
├── public/                    brand images, flyers, the scanner's offline worker and app manifest
├── next.config.ts             security headers and content security policy, allowed image hosts
├── tailwind.config.ts         maps brand tokens to classes like bg-brand-pink
└── .env.example               every setting, documented
```

### Run it on your computer

Start the backend first (see the SNS_backend README); it listens on `http://localhost:4000`.

```bash
npm install
cp .env.example .env.local     # the defaults point at a local backend
npm run dev                    # http://localhost:3000
```

Open `http://localhost:3000` for the public site and `http://localhost:3000/admin/login` for the admin. The sample
logins are in the backend README (they come from its `npm run db:seed`). The first compile can take a minute.

### Settings (environment variables)

All four are **public** (sent to the browser). Never put a secret in this project.

| Variable | What it is | Example |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | The site's own address (links, share previews) | `https://sns.ng` |
| `NEXT_PUBLIC_API_URL` | The backend's address | `https://api.sns.ng` |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | SNS WhatsApp number for the chat button | `+2349030669440` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile **site** key (pairs with the backend's secret key) | `1x00000000000000000000AA` (test key) |

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generates route types, then TypeScript checks |
| `npm test` | Unit tests (Vitest) |
| `npm run build` · `npm start` | Production build and run (port 3000) |

### Tests

`npm test` runs the unit tests: brand colour contrast, money and Lagos-time formatting, form rules, the API client
(token refresh, errors), checkout helpers, the scanner's offline QR check (tested against the backend's own
signatures), offline sync and conflicts, referral links, share-card URLs, visit counting rules (public pages only,
Do Not Track), dashboard number formats, the theme guard (only plain `#RRGGBB` colours reach the page) and the admin
menu per role. On Windows, run them from PowerShell or cmd, not Git Bash.

The full browser journey (buy a ticket → scan it at the door) is a separate Playwright project that runs both apps
together.

### Rules for anyone changing the code

- The website talks to the backend **only** through `src/lib/api.ts`. No database access, no secret keys.
- **Never hard-code hex colours** in components: use the brand classes (`bg-brand-pink`, `text-brand-grey`…) or
  `var(--brand-*)`. New colours go in `globals.css` and must pass the contrast test.
- Every form gets loading, empty, error and success (toast) states, and labels screen readers can read.
- Check everything on a phone-sized screen first; the host runs parties from her phone.
- Show times in Lagos time and money from kobo (`formatNaira`).

### Automatic checks on GitHub

Every push to `master` and every pull request runs these checks (*Actions* tab); a red cross means something needs
fixing before it goes live:

| Check | What it does | File |
|---|---|---|
| **CI** | Code style, type checks, all unit tests, a scan of the libraries for known security holes (`npm audit`), and a production build | `.github/workflows/ci.yml` |
| **Secret scanning** | Looks through every commit for passwords or keys committed by mistake (gitleaks) | `.github/workflows/ci.yml`, `.gitleaks.toml` |
| **Dependabot** | Opens a pull request each week when a library has an update | `.github/dependabot.yml` |
| **OWASP ZAP** | Every Monday (or on demand) looks at the staging website for missing security headers, unsafe cookies and leaks. Set the repository variable `STAGING_SITE_URL` first | `.github/workflows/zap.yml`, `.zap/rules.tsv` |

The backend has the same checks in its own repository.

### Putting it online (Vercel)

1. Import the repository in Vercel.
2. Add the four `NEXT_PUBLIC_*` variables (production values: your domain and the backend's `https://api.…`
   address, and the live Turnstile site key).
3. Add the domain, with Cloudflare in front (SSL "Full (strict)").
4. Deploy. Each push to `master` deploys again.

Then check: the home page loads on a phone, a party page shows tickets, `/admin/login` works with two-step login, and
`/scan` installs on a door phone.

### Troubleshooting

| Problem | Fix |
|---|---|
| Pages say they can't load events | The backend isn't running or `NEXT_PUBLIC_API_URL` is wrong. |
| "Book on WhatsApp" instead of checkout | Online checkout turns on when the backend has Paystack keys. |
| Build fails downloading Google Fonts | `next build` downloads the fonts once; retry on a steady connection. |
| Port 3000 is busy | Another copy is running; stop it or run `npx next dev --port 3001`. |
| The bot check always fails locally | Use Cloudflare's test site key `1x00000000000000000000AA` with the backend's matching test secret. |
| Tests fail with "Vitest failed to find the runner" on Windows | Run them from PowerShell or cmd. |
