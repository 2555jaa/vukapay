# Vuka Pay Admin Panel Setup

## Admin URLs

- `/admin/login`
- `/admin/dashboard`
- `/admin/users`
- `/admin/wallets`
- `/admin/transactions`
- `/admin/audit-logs`
- `/admin/settings`

## Roles

`admin`
- View users
- View transactions
- Freeze and unfreeze wallets
- Freeze, enable, and disable user accounts

`super_admin`
- Full admin access
- Manage admins
- Manage system settings
- View audit logs

## Environment

Required:

```bash
JWT_SECRET=replace-with-a-long-random-secret
ADMIN_EMAIL=owner@example.com
ADMIN_PASSWORD=replace-with-a-strong-password
```

Optional:

```bash
ADMIN_NAME="Vuka Pay Super Admin"
ADMIN_JWT_EXPIRES_IN=2h
LARGE_TRANSACTION_THRESHOLD=1000000
CORS_ORIGIN=http://localhost:5173
DATABASE_PATH=./vukapay.sqlite
```

## Create the first super admin

```bash
npm run admin:seed
```

The command is idempotent. If the admin email already exists, it exits without changing the account.

## Run locally

```bash
npm run dev
```

Open `http://localhost:5173/admin/login`.

## Backend APIs

All admin APIs are mounted under `/api/admin`.

- `POST /api/admin/login`
- `POST /api/admin/logout`
- `GET /api/admin/me`
- `GET /api/admin/dashboard`
- `GET /api/admin/users`
- `GET /api/admin/users/:id`
- `PATCH /api/admin/users/:id/status`
- `GET /api/admin/wallets`
- `GET /api/admin/wallets/:id/history`
- `PATCH /api/admin/wallets/:id/status`
- `GET /api/admin/transactions`
- `GET /api/admin/transactions/:id`
- `GET /api/admin/transactions/export.csv`
- `GET /api/admin/transactions/export.xls`
- `GET /api/admin/notifications`
- `PATCH /api/admin/notifications/:id`
- `GET /api/admin/audit-logs`
- `GET /api/admin/settings`
- `PATCH /api/admin/settings`
- `GET /api/admin/admins`
- `POST /api/admin/admins`
- `PATCH /api/admin/admins/:id`

Mutating admin requests require:

```http
Authorization: Bearer <admin-jwt>
x-admin-csrf-token: <csrf-token-from-login>
```

## Database Updates

Startup migration adds:

- `users.role`
- `users.account_status`
- `users.wallet_status`
- `users.last_login_at`
- `users.created_at`
- `admins`
- `audit_logs`
- `admin_notifications`
- `system_settings`

## Folder Structure

```text
scripts/
  seed-admin.mjs
src/
  admin/
    AdminApp.jsx
vuka-pay-backend/
  routes/
    admin.js
    routesMiddleware/
      requireAdmin.js
  src/
    controllers/
      adminController.js
    middleware/
      security.js
database.js
```

## Security Notes

- Admin and user JWTs are separated by token claims and server-side table lookup.
- Admin sessions expire through `ADMIN_JWT_EXPIRES_IN`.
- Helmet, CORS, JSON body limits, and rate limiting are enabled.
- Admin login has stricter rate limiting than general admin API calls.
- State-changing admin actions require a CSRF header.
- Wallet/account freezes are enforced in the transfer controller, not only in the UI.
- Sensitive admin actions are written to `audit_logs` with action, admin, timestamp, target, metadata, and IP address.
