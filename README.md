# JUPLEX Engineering Technologies — Web Platform & Admin CMS

Production-ready full-stack corporate website, quotation & enquiry system, and real-time administration CMS for **JUPLEX Engineering Technologies** (Abuja, Nigeria).

## Technology Stack

- **Framework:** Next.js 15 App Router, React 19, TypeScript
- **Styling & Motion:** Tailwind CSS v4, Motion (`motion/react`), Lucide React, Sonner toasts
- **Forms & Validation:** React Hook Form + Zod
- **Backend:** Supabase (PostgreSQL 17, Auth, Row Level Security, Storage, Realtime)
- **Email Notifications:** Resend (optional, gracefully degrades when unconfigured)
- **Testing:** Vitest (`npm run test`)

## Local Development

```bash
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev
```

## Verification Scripts

```bash
npm run typecheck   # TypeScript strict checking
npm run lint        # ESLint
npm run test        # Vitest automated suite
npm run build       # Production Next.js build
```

## Deployment & Admin Provisioning

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Vercel deployment steps, administrator account provisioning via Supabase Auth, custom domain setup, and security checklists.
