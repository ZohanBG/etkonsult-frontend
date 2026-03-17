# etkonsult — Frontend

Next.js 16 frontend за система за управление на застрахователни заявки. Progressive Web App (PWA) с поддръжка за мобилни устройства, real-time нотификации и offline capabilities.

## Технологии

| Технология | Версия | Роля |
|-----------|--------|------|
| Next.js | 16 (App Router) | Framework |
| React | 19 | UI library |
| TypeScript | 5 | Type safety |
| Tailwind CSS | 4 | Styling |
| shadcn/ui | — | UI компоненти |
| Serwist | — | PWA / Service Worker |
| Socket.IO Client | — | Real-time updates |
| pnpm | 9 | Package manager |

---

## Функционалности

- **PWA** — Инсталируемо приложение на мобилни и desktop устройства (manifest, service worker, offline кеш)
- **Push нотификации** — Web Push с VAPID ключове, permission banner
- **Real-time** — WebSocket (Socket.IO) за live updates на заявки и нотификации
- **Автентикация** — Login с email верификация, TOTP 2FA, session timeout предупреждение
- **RBAC** — UI адаптиран спрямо правата на потребителя
- **Заявки** — Създаване, преглед и обработка на застрахователни заявки
- **Превозни средства** — Каталог с търсене, филтри, снимки, собственици
- **Застраховки** — Изтичащи полици, статистики, управление на агенти
- **Ресурси** — Споделени файлове и линкове с drag-and-drop организация
- **Одит лог** — Пълна история на действията
- **Responsive** — Mobile-first дизайн, тествано на телефон и таблет

---

## Локално стартиране

### Изисквания

- Node.js 22+
- pnpm 9+
- Работещ backend (виж [etkonsult-backend](https://github.com/ZohanBG/etkonsult-backend))

### Инсталация

```bash
pnpm install
```

### Environment Variables

```bash
cp .env.example .env.local
```

| Variable | Описание | Default |
|----------|---------|---------|
| `NEXT_PUBLIC_API_URL` | Backend URL | `http://localhost:3001` |
| `NEXT_PUBLIC_APP_NAME` | Име на приложението | `etkonsult` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | VAPID публичен ключ за push нотификации | — |

### Стартиране

```bash
# Development (HTTP)
pnpm dev

# Development (HTTPS) — нужен за PWA тест на телефон
# Изисква localhost+2.pem и localhost+2-key.pem в root директорията (mkcert)
node start-https.mjs

# Production build
pnpm build
pnpm start
```

> За HTTPS локално: инсталирай [mkcert](https://github.com/FiloSottile/mkcert), генерирай сертификати за `localhost 127.0.0.1 192.168.X.X` и ги постави в root директорията.

---

## Структура

```
src/
├── app/                    # Next.js App Router pages
│   ├── layout.tsx          # Root layout (metadata, fonts)
│   ├── page.tsx            # Root redirect
│   ├── login/              # Login страница
│   ├── accounts/           # Управление на потребители
│   ├── roles/              # Управление на роли
│   ├── requests/           # Заявки (всички / моите / нова)
│   ├── vehicles/           # Превозни средства
│   ├── insurance/          # Застраховки (полици / агенти / управление)
│   ├── resources/          # Ресурси
│   ├── notifications/      # Нотификации
│   ├── audit-logs/         # Одит лог
│   ├── error.tsx           # Error boundary
│   ├── not-found.tsx       # 404 страница
│   └── sw.ts               # Service Worker (Serwist)
│
├── components/             # React компоненти
│   ├── ui/                 # shadcn/ui примитиви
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
│   ├── api-client.ts       # HTTP клиент с auth, refresh token, error translation
│   ├── env.ts              # Env vars с validation
│   ├── fingerprint.ts      # Device fingerprint за security
│   ├── socket.ts           # Socket.IO singleton
│   └── utils.ts            # Помощни функции
│
├── hooks/
│   ├── usePushSubscription.ts   # Web Push абониране
│   ├── useNotificationSync.ts   # Real-time нотификации
│   ├── useRequestEvents.ts      # Socket events за заявки
│   ├── usePushNavigate.ts       # Navigation при push click
│   └── useSwipe.ts              # Touch swipe gesture
│
├── contexts/
│   ├── AuthContext.tsx          # Текущ потребител, logout, permissions
│   └── NotificationContext.tsx  # Нотификации state
│
└── types/                  # TypeScript типове (api, auth, request, vehicle, rbac...)
```

---

## PWA

Приложението е инсталируемо като PWA на мобилни и desktop устройства.

**За инсталиране на Android:**
1. Отвори `https://DOMAIN` в Chrome
2. Натисни "Инсталирай приложението" (или менюто → "Add to home screen")

**За инсталиране на iOS:**
1. Отвори в Safari
2. Share бутон → "Add to Home Screen"

Service Worker (Serwist) кешира статичните assets и позволява частично offline използване. Push нотификации изискват потребителят да даде разрешение в браузъра. VAPID публичният ключ трябва да съвпада с ключа конфигуриран в backend-а.

---

## API Client

`src/lib/api-client.ts` предоставя типизиран HTTP клиент:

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

// File upload (FormData — без Content-Type header)
await apiClient.upload('/requests/123/offer', formData);
```

**Features:**
- Автоматично добавя `X-Fingerprint` и `X-CSRF-Token` headers
- При 401 автоматично опитва refresh на токена и retry на заявката
- Грешките се превеждат на български преди да се покажат на потребителя
- 5xx грешки се репортват в audit лога автоматично

---

## Deployment

Виж [`DEPLOYMENT.md`](../DEPLOYMENT.md) за пълно ръководство.

Накратко (Cloudflare Pages):
1. Свържи GitHub repo в Cloudflare Pages
2. Инсталирай adapter: `pnpm add -D @cloudflare/next-on-pages`
3. Build command: `npx @cloudflare/next-on-pages`
4. Output directory: `.vercel/output/static`
5. Env vars в Cloudflare Pages settings:

| Variable | Стойност |
|----------|---------|
| `NEXT_PUBLIC_API_URL` | `https://api.DOMAIN` |
| `NEXT_PUBLIC_APP_NAME` | `etkonsult` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | VAPID публичен ключ от backend |
| `NODE_VERSION` | `22` |

---

## Лиценз

Частен проект — всички права запазени.
