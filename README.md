# NGDA Members

A private member-records web app for **North Gujarat Doctors' Association, Surat**: about 300 doctors' details, photos and documents in one place, searchable in seconds, with member profiles downloadable as PDFs laid out like the association's paper membership form.

**Live:** [ngda-members.vercel.app](https://ngda-members.vercel.app) (login required; access is limited to the association's records keeper)

## What it does

- **Member records** with every field from the paper form: degrees, specialization, native place, clinic and residence addresses, phones, spouse and children, one-time membership fee and payment method, photo, spouse photo and certificate copies
- **Search and filters** by name, ID, mobile, district, taluka, blood group (optionally including spouses, for emergency blood requests), degree, specialization, payment method and status
- **PDF export** for selected members in three layouts:
  - *Member profile*: a one-page PDF that mirrors the association's printed form (red title, photo boxes, "Label:- ____" lines)
  - *Directory*: a table with only the chosen columns
  - *Profile with documents*: the form page followed by the member's uploaded certificates (images and PDFs merged)
  - A field picker with presets ("Public contact", "Blood donor list") so private details are never shared by accident
- **Excel import and export** for monthly backups and bulk loading (the initial ~300 members were imported from a legacy PDF report)
- **Dashboard** with members by district and blood group, recent members, and members missing documents
- **Change history** per member and a 90-day trash with restore
- Images are **compressed in the browser** before upload, so 300 members with photos and four documents each fit comfortably in free-tier storage

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Database, auth, storage | Supabase (Postgres, email/password auth, private storage bucket) |
| PDFs | `@react-pdf/renderer` (layouts), `pdf-lib` (merging uploaded PDF documents) |
| Excel | `exceljs` |
| Hosting | Vercel, with a daily Vercel Cron keep-alive so the free Supabase project never pauses |

Everything runs on free tiers.

## Security model

The site is public, so all access control lives in the database:

- **Row level security** on every table: only signed-in users whose email is in `allowed_users` can read or write (`is_allowed()` security-definer function).
- **Sign-ups are disabled**; accounts are created by the owner in the Supabase dashboard.
- Photos and documents sit in a **private** storage bucket and are shown through short-lived signed URLs.
- Automatic logout after 30 minutes without activity.
- The only keys in the frontend are Supabase's public URL and publishable key, which are designed to be exposed.

## Project structure

```
src/
  app/
    (app)/            signed-in pages: dashboard, members, add/edit, import-export, settings
    login/            email + password login, forgot password
    reset-password/   set a new password from the email link
    api/keepalive/    daily ping called by Vercel Cron
  components/         app shell, member form, PDF dialog, shared UI
  lib/
    store.ts          Supabase data layer (members, files, settings)
    auth.ts           auth, idle logout
    pdfForm.tsx       PDF that mirrors the paper form
    pdf.tsx           directory and profile-with-documents PDFs
    excel.ts          Excel import/export
    options.ts        degree, specialization and other option lists
supabase/setup.sql    tables, row level security, storage bucket and policies
```

## Running it yourself

1. Create a Supabase project and run `supabase/setup.sql` in the SQL Editor (put your email in the last section).
2. Create your user under Authentication → Users and turn off sign-ups.
3. Add `.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
   ```
4. `npm install` and `npm run dev`, then open http://localhost:3000.

Deploy with `npx vercel deploy --prod` after adding the same two variables to the Vercel project.
