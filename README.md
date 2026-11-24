# boutiquehotelscmo

Marketing studio for US boutique and luxury hotels: AI-written guest emails, a US occasion calendar, guest lists and email-safe HTML export.

Built with Next.js 16 (App Router), React 19, TypeScript and Firebase Auth.

## Run locally

```bash
npm install
cp .env.example .env.local   # optional, see below
npm run dev                  # http://localhost:3000
```

Without any keys the app runs in **demo mode**: any email and password signs in on that device, and the email writer shows sample copy.

## Turn on Firebase Auth

1. Create a project at console.firebase.google.com and add a **Web app**.
2. Authentication → Sign-in method: enable **Email/Password** (and **Email link**), plus **Google**.
3. Authentication → Settings → Authorized domains: add `localhost` and your production domain (e.g. `boutiquehotelscmo.com`).
4. Copy the web config into `.env.local`:

```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

Restart the dev server. The demo banner disappears and real accounts are used.

## Writing emails

The studio writes every email from a built-in copy library (`lib/writer.ts`): hand-written text for each US occasion, filled in with the hotel's name, town, highlights, offer, audience and voice. No outside AI service or API key is used. Every word can be edited in the composer.

## Sending emails (Brevo, run by you)

Hotels don't need a Brevo account. They press **Send** and the app sends through your Brevo account:

- **From:** the hotel's name, at `BREVO_SENDER_EMAIL` (or `<hotelname>@BREVO_SENDER_DOMAIN` if you authenticate a domain in Brevo)
- **Reply-To:** the hotel's reply-to email from its profile, so replies land in the hotel's own inbox
- **A copy** of every send goes to the hotel's reply-to email, and the **Campaigns** page shows sent, opened and clicked

Setup:

1. Create a Brevo account and an API key (**SMTP & API → API keys**).
2. Under **Senders, domains & dedicated IPs**, authenticate a sending domain such as `send.boutiquehotelscmo.com` (add the DNS records Brevo shows) and add a sender like `hello@send.boutiquehotelscmo.com`.
3. Set `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` (and optionally `BREVO_SENDER_DOMAIN`) in the server environment.
4. Firebase must be set up: the server verifies the signed-in hotel before every send. Without it, sending is refused (use `SENDING_ALLOW_DEMO=1` only for local testing).

Safety: guests are imported into a list in a per-hotel folder (`hotel-<uid>`), each campaign is tagged with the hotel, hotels confirm consent before sending, and there are per-send and per-day limits. Unsubscribes are handled by Brevo; note that in a single shared account an unsubscribe applies across all hotels. For full isolation per hotel later, use Brevo sub-accounts (Enterprise) or Amazon SES tenants.

Hotels that already use Brevo can still connect their own account under **Hotel profile → Sending → Advanced**.

## Data

Hotel profile, guests and campaign drafts are stored per user in the browser (`localStorage`) for now. Next step: move `lib/profile.ts` and `lib/store.ts` to Firestore.

## Deploy

Push to GitHub, import in Vercel, add the same env vars, and add the Vercel domain to Firebase authorized domains.

## Structure

- `app/page.tsx` landing · `app/blog` blog · `app/login`, `app/signup` auth
- `app/(app)/` signed-in studio: dashboard, campaigns/new, guests, calendar, settings
- `lib/auth.tsx` Firebase + demo auth · `lib/emailHtml.ts` email-client-safe HTML export
