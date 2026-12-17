# Hostinger Deployment Guide — MH Motor Necessities

This project has been configured to run smoothly on **Hostinger** across all three Hostinger hosting tiers:

1. **Hostinger Node.js Web App / Cloud Hosting (Recommended — Full Stack)**
2. **Hostinger VPS Hosting with PM2 + Nginx + PostgreSQL (Full Stack)**
3. **Hostinger Shared Web Hosting (`public_html` Static Upload)**

---

## Option 1: Hostinger Managed Node.js Hosting (hPanel)

Hostinger's Node.js Web App runner typically defaults to Node 20 LTS or Node 22 LTS and proxies traffic to your app port.

### 1. Database Setup (PostgreSQL)
Connect a PostgreSQL database (Hostinger VPS PostgreSQL, Neon, Supabase, or Railway) and set either:
- `DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require"`
- **OR** individual variables `SQL_HOST`, `SQL_PORT=5432`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_SSL=true`.

### 2. Environment Variables in Hostinger hPanel
Copy `.env.example` values into Hostinger's Environment Variables panel (or `.env` on the server):
- `NODE_ENV=production`
- `APP_URL=https://your-hostinger-domain.com`
- `DATABASE_URL=...` (or `SQL_HOST` / `SQL_DB_NAME` / `SQL_USER` / `SQL_PASSWORD`)
- `VITE_GOOGLE_MAPS_API_KEY=...` (must be set **before** `npm run build` so Vite embeds it in the client bundle)
- `RAZORPAY_KEY_ID=...` and `RAZORPAY_KEY_SECRET=...` (optional for Live INR payments; Sandbox works without them)
- `FIREBASE_SERVICE_ACCOUNT_JSON=...` (optional JSON or base64 service account for Admin RBAC if deploying outside Google Cloud)
- `ADMIN_BOOTSTRAP_EMAILS=your-admin-email@gmail.com`

### 3. Build & Start Commands in Hostinger
- **Node.js Version**: `20.x` or `22.x`
- **Build Command**:
  ```bash
  npm install && npm run build:hostinger
  ```
  This builds the Vite SPA into `dist/` (including `.htaccess` and static assets) **and** compiles `server.ts` into Node 20/22-compatible `dist/server.mjs`.
- **Database Schema Push (run once after setting DB vars)**:
  ```bash
  npx drizzle-kit push --config=src/db/drizzle.config.ts
  ```
- **Start Command**:
  ```bash
  npm run start:hostinger
  ```
  *(On Node 22+, `npm start` also runs `node server.ts` directly.)*

---

## Option 2: Hostinger VPS (Ubuntu / Debian + PM2 + Nginx)

1. Upload or `git clone` the project onto your VPS (e.g. `/var/www/mh-motor-necessities`).
2. Create `.env` from `.env.example` and install PostgreSQL locally or point `DATABASE_URL` to your managed DB.
3. Run:
   ```bash
   npm install
   npx drizzle-kit push --config=src/db/drizzle.config.ts
   npm run build:hostinger
   pm2 start ecosystem.config.cjs
   pm2 save
   ```
4. Proxy your Hostinger domain in Nginx to `http://127.0.0.1:3000` with `X-Forwarded-Proto` headers enabled (`server.ts` already sets `app.set('trust proxy', 1)`).

---

## Option 3: Hostinger Shared Hosting (`public_html` Static Mode)

If your Hostinger plan only supports static files (`public_html` without Node.js):

1. Build locally:
   ```bash
   npm install
   npm run build
   ```
2. Upload the **entire contents** of `dist/` (making sure hidden file `.htaccess` is uploaded!) into Hostinger's `public_html/` folder.
3. `public/.htaccess` automatically configures Apache/LiteSpeed HTTPS redirection, static caching, and React Router SPA fallback (`index.html`).
4. Public catalogue pages automatically read from `mh-motor-necessities-data.json` when no `/api` backend is running.
5. **Important limitation of Shared Static Hosting**: Submitting enquiries to PostgreSQL, Razorpay checkout, live order tracking updates, and `/admin` database editing require Option 1 or Option 2 (Node.js + PostgreSQL).

---

## Post-Deployment Domain Checklist

1. **Firebase Auth**: Open Firebase Console → Authentication → Settings → **Authorized domains**, and add your Hostinger domain (e.g. `yourdomain.com` and `www.yourdomain.com`) so Admin Google Sign-In works.
2. **Google Maps**: Restrict `VITE_GOOGLE_MAPS_API_KEY` in Google Cloud Console to your Hostinger domain (`https://yourdomain.com/*`).
3. **SEO**: Verify `https://yourdomain.com/sitemap.xml` and `https://yourdomain.com/robots.txt`, then submit to Google Search Console.
