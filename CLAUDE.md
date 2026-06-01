# La Palma — Codebase Guide for AI Assistants

## Project Overview

La Palma is a multi-module Progressive Web App (PWA) system for a restaurant. It consists of five independent single-file web applications sharing the same domain and Firebase backend.

**Language**: Spanish throughout (UI text, comments, variable names).
**Stack**: Vanilla JavaScript + HTML5 + CSS3 — no frameworks, no bundler, no package manager.
**Backend**: Firebase (Firestore, Auth, Cloud Functions, Cloud Messaging, Storage) via CDN.
**Deployment**: Static hosting (Netlify inferred from `_redirects`).

---

## Module Map

| Path | App | Audience | Size |
|---|---|---|---|
| `/index.html` | Online menu & ordering | Customers | ~9,100 lines |
| `/admin/index.html` | Admin dashboard | Restaurant staff | ~4,400 lines |
| `/panel/index.html` | Kitchen order display | Kitchen | ~1,100 lines |
| `/pos/index.html` | Point of Sale | Counter staff | ~3,100 lines |
| `/diamantes/index.html` | Free Fire diamonds store | Customers | ~570 lines |

Each module is self-contained: its own HTML, inline CSS, inline JS, `manifest.json`, and `sw.js`.

---

## Architecture

### Single-file Applications
Each module is one HTML file with embedded CSS (`<style>`) and JavaScript (`<script>`). There is no build step — edits go directly into the HTML file. When editing, preserve the inline structure.

### Firebase Integration
All modules share the same Firebase project `la-palma-v3`. The config is embedded directly in each HTML file and in `firebase-messaging-sw.js`:

```js
{
  apiKey: "AIzaSyCzTX5zfCuEn2hOpGcWe04Zr2NhFvkx56g",
  authDomain: "la-palma-v3.firebaseapp.com",
  projectId: "la-palma-v3",
  storageBucket: "la-palma-v3.firebasestorage.app",
  messagingSenderId: "1037411348846",
  appId: "1:1037411348846:web:fcacdf3fb4ecd82d9b917f"
}
```

Firebase SDK v10.7.0 is loaded from `gstatic.com` CDN. Do not update the SDK version without testing all modules.

### Service Workers
Each module has its own `sw.js`. Cache naming convention: `lapalma-<module>-v<N>`.

**Caching strategy (consistent across all modules):**
- Navigation / HTML: network-first, cache fallback
- Images, fonts, CSS (local and CDN): cache-first, fill on miss
- Firebase Firestore / Auth APIs (`firebaseio.com`, `googleapis.com`): always bypassed — never cached
- Firebase Storage (`firebasestorage.googleapis.com`): cache-first in main app, bypassed in messaging SW

**When to bump the cache version**: increment `CACHE_NAME` version number (`v5` → `v6`) whenever static assets change and a forced cache refresh is needed.

The main app's `firebase-messaging-sw.js` doubles as the service worker for push notifications. It maintains a separate `lp-push-data` cache for storing phone numbers needed by iOS fallback on notification click.

**Important**: `/diamantes` has its own service worker scope. The root `sw.js` explicitly skips URLs starting with `/diamantes`.

---

## UI / CSS Conventions

### Design System (CSS Variables)
Defined at `:root` in each module — keep these consistent across modules:

```css
--bg: #0a0a0a          /* dark background */
--dorado: #f5c842      /* gold — primary accent */
--crema: #f5f0e8       /* cream — primary text */
--verde: #4caf50       /* green — success / active */
--rojo: #f44336        /* red — error / destructive */
```

The diamantes module uses an orange accent (`#FF6B2B`) instead of gold.

### Layout Patterns
- Mobile-first, portrait-optimized
- Grid with `auto-fill` / `minmax()` for product card grids
- `env(safe-area-inset-*)` for notched device support
- Bottom-sheet drawers and modal overlays for multi-step flows
- Toast notifications for transient feedback (auto-dismiss ~3 s)

### Typography
- Font: **Inter** (Google Fonts CDN)
- All text content is in **Spanish**

---

## Firebase / Firestore Conventions

### Collections (inferred from codebase)
- `pedidos` — customer orders
- `menu` — menu items
- `categorias` — menu categories
- Users managed via Firebase Authentication (email/password, admin only)

### Real-time Listeners
Modules use `onSnapshot()` for live updates. Clean up listeners (`unsubscribe()`) when navigating away or closing modals to avoid memory leaks.

### Cloud Functions
Called via `httpsCallable()`. Functions handle order processing, notifications, and payment logic that shouldn't run client-side.

---

## Development Workflow

### No Build Step
There is no `npm install`, no compilation, no bundling. To run locally, serve the repo root with any static server:

```bash
npx serve .
# or
python3 -m http.server 8000
```

### Editing Files
- Open the relevant `index.html` in an editor
- CSS is in the `<style>` block near the top
- JS is in the `<script>` block near the bottom
- Changes take effect immediately on browser refresh (disable cache in DevTools during development)

### Service Worker Updates
After editing a service worker:
1. Bump the `CACHE_NAME` version number
2. Hard-reload the browser (Ctrl+Shift+R) or clear application storage in DevTools to force SW update

### Testing
There is no automated test suite. Test manually by:
1. Opening the module in a browser (Chrome/Edge recommended for PWA DevTools)
2. Using the Application panel in DevTools to inspect SW registration, caches, and Firestore data
3. Testing on a real mobile device or Chrome DevTools device emulation for touch/layout

---

## Git Conventions

- **Main branch**: `master`
- **Feature branches**: `claude/<description>-<id>` (AI-generated) or `feature/<description>`
- Commit messages are in English, imperative mood
- Two commits in history (initial + diamantes sync); keep commits focused

---

## Module-specific Notes

### `/index.html` — Customer Ordering App
- Largest file (~9,100 lines) — the core of the product
- Handles: menu browsing, cart, checkout (name + phone + address/pickup), order tracking via phone number
- Push notifications: requests FCM token, stores it in Firestore; `/?track=<phone>` deep-links to order status
- Notification click in SW opens `/?track=<telefono>` to show order status

### `/admin/index.html` — Admin Dashboard
- Requires Firebase Auth sign-in (email/password)
- CRUD for menu items and categories
- Real-time order queue with status management
- Do not add client-side auth bypass or expose admin routes publicly

### `/panel/index.html` — Kitchen Display
- Read-only order display, no auth required (internal network assumed)
- Sound alerts for new orders
- Minimal UI — keep it simple and fast-loading

### `/pos/index.html` — Point of Sale
- In-store transaction flow
- Manages receipts and reports
- Syncs with Firestore in real time

### `/diamantes/index.html` — Diamonds Store
- Separate business: Free Fire game top-up service
- Orange brand color, separate PWA identity
- Does NOT cache Firestore calls (pricing must always be fresh)
- Linked via `_redirects`: `/diamantes` → `/diamantes/` (301)

---

## What NOT to Do

- **Do not introduce a build system or bundler** unless explicitly requested — the no-build architecture is intentional.
- **Do not add a package.json or npm dependencies** — all libraries are loaded via CDN.
- **Do not cache Firebase API calls** in service workers — real-time data must come fresh from Firestore.
- **Do not split a module into multiple files** — the single-file-per-module structure is deliberate for simplicity and offline caching.
- **Do not add comments explaining what the code does** — only add comments for non-obvious constraints or workarounds.
- **Do not change the Firebase project config** — it points to the live production project.
- **Do not expose auth credentials** beyond what is already in the codebase (the Firebase API key is a public client key, which is normal for Firebase projects).
