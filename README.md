# Garden Restaurant — cafe ops

Staff-only phone app for **Garden Restaurant** (Lazimpat, Kathmandu).

## Enter

Tap a role on `/` (Owner · Staff · Kitchen). No passwords — the server sets an httpOnly role cookie; `proxy` gates protected routes.

| Role | Home |
| --- | --- |
| Owner | `/admin` — dash, bills, payables, expenses, reports, stock, attendance |
| Staff | `/employee` — order → kitchen, stock, shift, bills |
| Kitchen | `/kitchen` — live board + stock alerts |

Owner can open Floor and Kitchen. Demo data in **NPR**, timezone **Asia/Kathmandu**, client state in `localStorage` (`garden-restaurant-ops-v5`).

## Free-tier ops addons

| Feature | Env | Notes |
| --- | --- | --- |
| Email alerts (Resend) | `RESEND_API_KEY`, optional `RESEND_FROM_EMAIL` | Owner → More → Email alerts. Low stock + optional day-close sales. No-op when unset. |
| Error tracking | `SENTRY_DSN` (Sentry or GlitchTip) | Light client+server capture. No-op when unset. |
| Uptime | — | `GET /api/health` → 200 + DB ping (point Better Stack here). |

Passcode auth stays (no Clerk/Auth0). Postgres via Cursor (`DATABASE_URL`).

## Scripts

```bash
npm run dev
npm run build
npm start
```
