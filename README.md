# etkonsult — Frontend

Next.js 16 frontend for an insurance request management system. Progressive Web App (PWA) with mobile support, real-time notifications and offline capabilities.

## Tech Stack

| Technology | Version | Role |
|-----------|--------|------|
| Next.js | 16 (App Router) | Framework |
| React | 19 | UI library |
| TypeScript | 5 | Type safety |
| Tailwind CSS | 4 | Styling |
| shadcn/ui | — | UI components |
| Serwist | — | PWA / Service Worker |
| Socket.IO Client | — | Real-time updates |
| pnpm | 9 | Package manager |

---

## Features

- **PWA** — Installable app on mobile and desktop (manifest, service worker, offline cache)
- **Push notifications** — Web Push with VAPID keys, permission banner
- **Real-time** — WebSocket (Socket.IO) for live request and notification updates
- **Authentication** — Login with email verification, TOTP 2FA, session timeout warning
- **RBAC** — UI adapts based on the current user's permissions
- **Requests** — Create, view and process insurance requests
- **Vehicles** — Catalog with search, filters, photos, owners
- **Insurance** — Expiring policies, statistics, agent management
- **Resources** — Shared files and links with drag-and-drop organisation
- **Audit log** — Full action history
- **Responsive** — Mobile-first design, tested on phone and tablet

---

## Local Development

### Requirements

- Node.js 22+
- pnpm 9+
- Running backend (see [etkonsult-backend](https://github.com/ZohanBG/etkonsult-backend))

### Installation

```bash
pnpm install
```

### Environment Variables

```bash
cp .env.example .env.local
```

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_API_URL` | Backend URL | `http://localhost:3001` |
| `NEXT_PUBLIC_APP_NAME` | Application name | `etkonsult` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | VAPID public key for push notifications | — |

### Running

```bash
# Development (HTTP)
pnpm dev

# Development (HTTPS) — required for PWA testing on a phone
# Requires localhost+2.pem and localhost+2-key.pem in the root directory (mkcert)
node start-https.mjs

# Production build
pnpm build
pnpm start
```

> For local HTTPS: install [mkcert](https://github.com/FiloSottile/mkcert), generate certificates for `localhost 127.0.0.1 192.168.X.X` and place them in the root directory.

---

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── layout.tsx          # Root layout (metadata, fonts)
│   ├── page.tsx            # Root redirect
│   ├── login/              # Login page
│   ├── accounts/           # User management
│   ├── roles/              # Role management
│   ├── requests/           # Requests (all / mine / create)
│   ├── vehicles/           # Vehicles
│   ├── insurance/          # Insurance (policies / agents / manage)
│   ├── resources/          # Resources
│   ├── notifications/      # Notifications
│   ├── audit-logs/         # Audit log
│   ├── error.tsx           # Error boundary
│   ├── not-found.tsx       # 404 page
│   └── sw.ts               # Service Worker (Serwist)
│
├── components/             # React components
│   ├── ui/                 # shadcn/ui primitives
│   ├── layout/             # AppLayout, Sidebar, Header, ProfileMenu
│   ├── shared/             # ConfirmDialog, LoadingSpinner, ErrorBoundary
│   ├── auth/               # EmailVerificationModal, TwoFactorModal, SessionTimeout
│   ├── accounts/           # UserModal, DeleteUserDialog
│   ├── roles/              # RoleModal, DeleteRoleDialog
│   ├── vehicles/           # VehicleTable, VehicleForm, ImageUpload, OwnerSection
│   ├── insurance/          # SpreadsheetManagement, AgentManagement, dialogs
│   ├── resources/          # CreateSection, AddFile, AddLink, UploadFolder dialogs
│   ├── notifications/      # NotificationBell, NotificationPanel, PushPermissionBanner
│   ├── audit/              # AuditLogTable, AuditLogFilters, AuditLogDetailDialog
│   └── pwa/                # PWAInstallPrompt
│
├── lib/
│   ├── api-client.ts       # HTTP client with auth, refresh token, error translation
│   ├── env.ts              # Env vars with validation
│   ├── fingerprint.ts      # Device fingerprint for security
│   ├── socket.ts           # Socket.IO singleton
│   └── utils.ts            # Utility functions
│
├── hooks/
│   ├── usePushSubscription.ts   # Web Push subscription
│   ├── useNotificationSync.ts   # Real-time notifications
│   ├── useRequestEvents.ts      # Socket events for requests
│   ├── usePushNavigate.ts       # Navigation on push click
│   └── useSwipe.ts              # Touch swipe gesture
│
├── contexts/
│   ├── AuthContext.tsx          # Current user, logout, permissions
│   └── NotificationContext.tsx  # Notifications state
│
└── types/                  # TypeScript types (api, auth, request, vehicle, rbac...)
```

---

## PWA

The app is installable as a PWA on mobile and desktop devices.

**Installing on Android:**
1. Open `https://DOMAIN` in Chrome
2. Tap "Install app" (or menu → "Add to home screen")

**Installing on iOS:**
1. Open in Safari
2. Share button → "Add to Home Screen"

The Service Worker (Serwist) caches static assets and enables partial offline use. Push notifications require the user to grant permission in the browser. The VAPID public key must match the key configured in the backend.

---

## API Client

`src/lib/api-client.ts` provides a typed HTTP client:

```typescript
import { apiClient } from '@/lib/api-client';

// GET
const users = await apiClient.get<User[]>('/users');

// POST
const request = await apiClient.post<Request>('/requests', { ... });

// PATCH
await apiClient.patch('/requests/123/status', { status: 'OBRABOTENA' });

// DELETE
await apiClient.delete('/users/456');

// File upload (FormData — no Content-Type header)
await apiClient.upload('/requests/123/offer', formData);
```

**Features:**
- Automatically attaches `X-Fingerprint` and `X-CSRF-Token` headers
- On 401 automatically attempts token refresh and retries the request
- Errors are translated to the user's language before being displayed
- 5xx errors are automatically reported to the audit log

---

## Deployment

See [`DEPLOYMENT.md`](../DEPLOYMENT.md) for the full guide.

Quick summary (Cloudflare Pages):
1. Connect the GitHub repo in Cloudflare Pages
2. Install adapter: `pnpm add -D @cloudflare/next-on-pages`
3. Build command: `npx @cloudflare/next-on-pages`
4. Output directory: `.vercel/output/static`
5. Env vars in Cloudflare Pages settings:

| Variable | Value |
|----------|-------|
| `NEXT_PUBLIC_API_URL` | `https://api.DOMAIN` |
| `NEXT_PUBLIC_APP_NAME` | `etkonsult` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | VAPID public key from backend |
| `NODE_VERSION` | `22` |

---

## License

Private project — all rights reserved.
