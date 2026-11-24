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

## Sending with Brevo

Each hotel connects its own Brevo account in **Hotel profile → Sending** (or from the composer's **Send with Brevo** button):

1. In Brevo, create an API key under **SMTP & API → API keys**.
2. Verify the hotel's sender email under **Senders, domains & dedicated IPs**.
3. Paste the key in the app and pick the sender.

When sending, the app creates a list in a `boutiquehotelscmo` folder, imports the guests, uploads the email photos to the Brevo image gallery, creates the campaign and sends it (or schedules it). Brevo handles unsubscribes and tracking. Test emails go through Brevo's transactional API.

Photos are handed to Brevo by URL, so the site must be reachable on the internet (it is on Hostinger). Set `PUBLIC_URL` if the address isn't detected correctly.

## Data

Hotel profile, guests and campaign drafts are stored per user in the browser (`localStorage`) for now. Next step: move `lib/profile.ts` and `lib/store.ts` to Firestore.

## Deploy

Push to GitHub, import in Vercel, add the same env vars, and add the Vercel domain to Firebase authorized domains.

## Structure

- `app/page.tsx` landing · `app/blog` blog · `app/login`, `app/signup` auth
- `app/(app)/` signed-in studio: dashboard, campaigns/new, guests, calendar, settings
- `lib/auth.tsx` Firebase + demo auth · `lib/emailHtml.ts` email-client-safe HTML export
