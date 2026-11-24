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

## Turn on AI writing

```
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-sonnet-5-5
```

`/api/generate` writes subject lines and the letter in the hotel's voice. Without a key it returns sample copy.

## Data

Hotel profile, guests and campaign drafts are stored per user in the browser (`localStorage`) for now. Next step: move `lib/profile.ts` and `lib/store.ts` to Firestore.

## Deploy

Push to GitHub, import in Vercel, add the same env vars, and add the Vercel domain to Firebase authorized domains.

## Structure

- `app/page.tsx` landing · `app/blog` blog · `app/login`, `app/signup` auth
- `app/(app)/` signed-in studio: dashboard, campaigns/new, guests, calendar, settings
- `lib/auth.tsx` Firebase + demo auth · `lib/emailHtml.ts` email-client-safe HTML export
