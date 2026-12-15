# Relay — Deployment Notes

## Architecture

- **Web (Next.js 16):** Vercel — https://relay-azure-beta.vercel.app
- **API (Express 4):** Render — https://relay-e2eg.onrender.com
- **Database:** Neon Postgres (managed)
- **Media:** LiveKit Cloud
- **Translation agent:** Python LiveKit worker (run locally or as a background worker)
- **Bot bridge:** Vexa hosted API (https://api.cloud.vexa.ai)
- **Email:** Resend in production; Mailpit for local development

## Branches

Deploy from `deploy-ready`. The Vercel project's **Production Branch** must also be set to
`deploy-ready`; otherwise the old rewrite configuration is built instead.

## Web build (Vercel)

- Import repo `ahmzd21/relay`, branch `deploy-ready`.
- Root directory: `apps/web` (import as a single project, not a multi-service project).
- Framework: Next.js.
- `next.config.ts` reads `API_ORIGIN` at **build time** to rewrite `/api/:path*` to the API.
  After changing it, redeploy.
- `NEXT_PUBLIC_API_URL` must be the Vercel URL so browser calls stay same-origin and cookies work.

## API build (Render)

- Root directory: repo root.
- Build: `pnpm install --frozen-lockfile && pnpm --filter @relay/shared db:generate && pnpm --filter relay-api build`
- Start: `node apps/api/dist/index.js`
- Health check: `/api/health`
- `PORT` is injected by Render; do not set it manually.

## Environment variables

Server-only (Render API): `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`, `EMAIL_PROVIDER=resend`,
`RESEND_API_KEY`, `RESEND_FROM`, `GOOGLE_CLIENT_ID`, `CLOUDINARY_URL`, `LIVEKIT_URL`,
`LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `DEEPGRAM_API_KEY`, `DEEPL_API_KEY`, `GEMINI_API_KEY`,
`ELEVENLABS_API_KEY`, `VEXA_API_URL`, `VEXA_API_KEY`, `FIREBASE_PROJECT_ID`,
`FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`.

Web (Vercel): `JWT_SECRET` (same value as API), `API_ORIGIN`, `NEXT_PUBLIC_API_URL`,
`NEXT_PUBLIC_GOOGLE_CLIENT_ID`, and the `NEXT_PUBLIC_FIREBASE_*` variables plus
`NEXT_PUBLIC_FIREBASE_VAPID_KEY`.

No `.env` files are committed. Never put database URLs, private keys or provider API keys in
the repository.

## External setup steps

- Add `https://relay-azure-beta.vercel.app` to Google OAuth **Authorized JavaScript origins**
  and to Firebase **Authentication → Authorized domains**.
- Resend's `onboarding@resend.dev` sender can only send to verified recipient addresses until a
  custom domain is verified.
- Run `pnpm db:push` against the Neon `DATABASE_URL` once when setting up the database.

## Verification

1. `https://relay-azure-beta.vercel.app/api/health` must return JSON `{"status":"ok",...}`.
2. Sign up with a verified Resend recipient, verify the email, then log in.
3. Create a native meeting and join from two browsers; the Python translation agent must be
   connected to the same LiveKit Cloud project.
