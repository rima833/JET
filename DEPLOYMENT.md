# JUPLEX Engineering Technologies — Production Deployment & Operations Guide

This guide covers provisioning your initial Administrator account, configuring environment variables, deploying to Vercel, connecting a future custom domain, and maintaining security & backups for the **JUPLEX Engineering Technologies** platform.

---

## 1. Architecture Summary

- **Frontend & Server Routes:** Next.js App Router (TypeScript, Tailwind CSS v4, Motion, React Hook Form + Zod, Lucide React)
- **Backend & Database:** Existing Supabase project `jupplex` (`ebvlwhturuwkliiiqjnw`, `eu-west-1`, PostgreSQL 17)
- **Storage Buckets:**
  - `portfolio-images` (public read, staff write, admin delete, 5 MB limit)
  - `service-images` (public read, staff write, admin delete, 5 MB limit)
  - `site-assets` (public read, staff write, admin delete, 5 MB limit)
  - `hero-slides` (public read, admin upload/update/delete, WebP-optimised hero slideshow imagery)
  - `quote-attachments` (private bucket, visitor upload to `submissions/*` only, staff signed-URL download only, 10 MB limit)
- **Realtime:** Enabled on `public.enquiries`, `public.quote_requests`, `public.hero_slides`, and `public.hero_slideshow_settings`
- **Email Integration:** Resend (`src/lib/email.ts`) — optional; forms and database persistence remain 100% functional if `RESEND_API_KEY` is unset.

---

## 2. Provisioning Your First Administrator Account (Required)

Public administrator registration is intentionally disabled for security. Every newly created Supabase Auth user automatically receives the non-privileged `'viewer'` role via the `on_auth_user_created` database trigger.

To provision your first **Admin** account safely:

1. Open your Supabase Dashboard → **Authentication → Users** → **Add user** → **Create new user**.
2. Enter your official administrator email and a strong password, and check **Auto Confirm User**.
3. Open **SQL Editor** in Supabase and promote that specific email to `'admin'`:

```sql
UPDATE public.profiles
SET role = 'admin', full_name = 'JUPLEX Administrator'
WHERE email = 'your-admin-email@example.com';
```

4. Sign in at `/admin/login`.
5. To add an **Editor** (can manage services, portfolio, testimonials, enquiries, and quotes, but cannot delete records or edit website settings), create their user in Supabase Auth and set `role = 'editor'` in `public.profiles`.

> **Security Note:** Roles are enforced strictly via `public.profiles` and `private.is_admin()` / `private.is_staff()` in PostgreSQL RLS — never via `user_metadata`. Users cannot promote themselves.

---

## 3. Environment Variables

Configure the following environment variables in **Vercel → Project Settings → Environment Variables** (and locally in `.env.local`, which is gitignored):

| Variable | Required | Exposure | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Public | `https://ebvlwhturuwkliiiqjnw.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Public | Modern Supabase publishable key (`sb_publishable_...`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional fallback | Public | Legacy anon JWT key if publishable key is omitted |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional (server-only) | **Secret** | Never prefix with `NEXT_PUBLIC_`. Only needed for optional server-side maintenance scripts. |
| `RESEND_API_KEY` | Optional | **Secret** | From https://resend.com/api-keys for transactional email alerts |
| `RESEND_FROM_EMAIL` | Optional | Server | Verified Resend sender e.g. `JUPLEX Engineering <notifications@yourdomain.com>` |
| `COMPANY_NOTIFICATION_EMAIL` | Optional | Server | Defaults to `juplexcreation@gmail.com` |
| `NEXT_PUBLIC_SITE_URL` | Yes (Production) | Public | Leave `http://localhost:3000` locally; set to your Vercel URL (e.g. `https://juplex.vercel.app`) until a custom domain is purchased |

---

## 4. Deploying to Vercel (No Custom Domain Required Yet)

1. Push the repository to GitHub, GitLab, or Bitbucket (verify `.env.local` is **not** committed).
2. Import the repository in [Vercel](https://vercel.com/new).
3. Framework Preset: **Next.js** (auto-detected).
4. Add the environment variables from Section 3.
5. Deploy! Vercel will assign a live `*.vercel.app` HTTPS URL immediately.
6. Update `NEXT_PUBLIC_SITE_URL` in Vercel to that live URL, and add your live URL + `https://<your-app>.vercel.app/auth/callback` under **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs** so password recovery links work in production.

---

## 5. Connecting a Custom Domain Later

When you purchase a domain for JUPLEX Engineering Technologies:

1. In **Vercel → Settings → Domains**, add your apex domain and `www` subdomain and configure the DNS `A` and `CNAME` records at your registrar.
2. Update `NEXT_PUBLIC_SITE_URL` in Vercel to `https://yourdomain.com`.
3. Add `https://yourdomain.com/auth/callback` to **Supabase → Authentication → URL Configuration → Redirect URLs** and set the **Site URL** to `https://yourdomain.com`.
4. Verify your domain in **Resend** and set `RESEND_FROM_EMAIL` to an address on that domain for high email deliverability.

---

## 6. Security & Pre-Launch Checklist

- [ ] Provisioned initial admin user in Supabase Auth and promoted via SQL.
- [ ] Replaced or unpublished the 4 sample portfolio showcases (`is_sample = true`) with real JUPLEX client work in `/admin/portfolio`.
- [ ] Uploaded official JUPLEX logo in `/admin/settings` (if available).
- [ ] Configured Supabase Auth **Site URL** and **Redirect URLs** for password recovery.
- [ ] Verified **Supabase Auth → Providers → Email** settings (disable public signups in Supabase Auth settings if only staff log in!).
- [ ] Confirmed no secret keys (`SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`) appear in client bundles or Git history.
- [ ] Configured `RESEND_API_KEY` if email notifications are desired.

---

## 7. Database Migrations & Backup Recommendations

- All schema, RLS, storage, and seed SQL files are version-controlled under `supabase/migrations/`.
- **Backups:** Enable Supabase Point-in-Time Recovery (PITR) or scheduled daily backups on your Supabase plan, and periodically export logical backups via `pg_dump` before any major content restructure.
- **Monitoring:** Regularly check **Supabase Dashboard → Advisors (Security & Performance)** and **Logs** for unusual traffic or query errors.
