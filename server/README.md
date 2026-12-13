# Dontik Macros API

Discord OAuth2 API for the Windows Electron client. It stores registered accounts, roles, block state, sessions, and role-change history in the project's Neon PostgreSQL database.

## Railway setup

Create a Railway service from this repository and set its **Root Directory** to `/server`. Railway will use `railway.json` in this directory.

Add these variables in Railway (never commit real values):

- `DATABASE_URL`: Neon pooled connection string for the `neondb` database on the `production` branch. Keep it private.
- `DISCORD_CLIENT_ID`: `1581587809624395838`
- `DISCORD_CLIENT_SECRET`: the Discord application's secret, entered directly in Railway.
- `DISCORD_REDIRECT_URI`: `https://YOUR-RAILWAY-DOMAIN/auth/discord/callback`
- `OWNER_DISCORD_ID`: `1026054643433869353`
- `APP_DEEP_LINK`: `dontik-macros://auth`
- `SESSION_DAYS`: optional, defaults to 30.

In Discord Developer Portal, add the exact Railway callback URL to OAuth2 Redirects. Do not use the Neon Auth callback URL for this API flow.

## API

- `GET /health` — health check.
- `GET /auth/discord/start` — starts Discord authorization.
- `GET /auth/discord/callback` — validates one-time OAuth state, exchanges the code, creates/updates the user and redirects to the app with a short-lived one-time code.
- `POST /auth/exchange` — exchanges the one-time code for a revocable app session.
- `GET /api/me` — current account and role.
- `POST /api/logout` — revoke current session.
- `GET /api/admin/users?q=&role=` — admin-only user directory (up to 250 rows).
- `PATCH /api/admin/users/:discordId/role` — admin-only role change with audit record.
- `PATCH /api/admin/users/:discordId/block` — admin-only block/unblock.
- `GET /api/admin/users/:discordId/audit` — role-change history.

The owner Discord ID is bootstrapped as admin on service startup and cannot be demoted or blocked. All admin checks are performed by the API, not by hiding UI controls.

## Notes

- A "registered user" is a Discord account that completed OAuth and redeemed the app's one-time login code; merely downloading/installing the app is not a registration.
- Online status is derived from the last-seen timestamp; the UI should treat a recent heartbeat as online rather than assuming a permanent live connection.
- This service does not use or expose the existing Telegram/Discord bot tokens used for remote macro control.
- The API creates its tables idempotently at startup. Existing `app_users`, `app_role_audit`, and `app_owner_bootstrap` tables are reused.
- The client secret and database URL must exist only in Railway's environment settings.
