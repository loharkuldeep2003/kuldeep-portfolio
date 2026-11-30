# Kuldeep Malviya Portfolio — Complete Supabase Setup & Integration Guide

Yeh guide aapko step-by-step batayegi ki aap apne Kuldeep Malviya portfolio website ko Supabase ke saath kaise connect aur configure karenge.

---

## 1. Supabase Project Create Karna

1. [https://supabase.com](https://supabase.com) par jayein aur **Sign in** karein (GitHub ya Email se).
2. Dashboard me **"New Project"** button par click karein.
3. Form fill karein:
   - **Name:** `kuldeep-portfolio` (ya koi bhi name)
   - **Database Password:** Strong password set karein aur ise safe save kar lein.
   - **Region:** Apne paas ka region select karein (jaise `South Asia (Mumbai)` ya `Singapore`).
   - **Pricing Plan:** Free tier select karein.
4. **"Create new project"** par click karein aur 1–2 minute wait karein jab tak project provisioning complete ho jaye.

---

## 2. Project URL aur API Keys Kahan Se Leni Hain

1. Supabase project dashboard me left sidebar me neeche **Project Settings** (Gear icon) par click karein.
2. **API** tab par click karein.
3. Yahan aapko zaroori details milengi:
   - **Project URL:** Format: `https://<project-ref>.supabase.co`
   - **Project API Keys:**
     - **`anon` `public` key:** Frontend aur public API calls ke liye (Row Level Security ke under rehti hai).
     - **`service_role` `secret` key:** Sirf backend server aur database migration ke liye (Secret key — ise kabhi frontend ya public code me mat daaliye).

---

## 3. Frontend Key vs Server Key Ka Rule

| Key Type | Kahan Use Hoti Hai | Purpose | Security Rule |
|---|---|---|---|
| **Anon Public Key** (`SUPABASE_ANON_KEY`) | Frontend / Browser | Publicly published projects, services aur reviews read karne ke liye | RLS policies ensure karti hain ki private data leak na ho |
| **Service Role Secret Key** (`SUPABASE_SECRET_KEY`) | Server (`.env.local`) / Node backend | Admin CMS edits, private data, contact submissions aur media upload ke liye | **Bypass RLS** — ise kabhi browser, frontend HTML ya Git me commit na karein |

---

## 4. SQL Migrations Run Karna (Single-Click Setup)

Humne aapke liye saari tables, constraints, indexes, RLS policies aur initial portfolio data ek single SQL file me ready kar di hai:

📁 File: `supabase/setup_complete.sql`

### Steps to Run:
1. Supabase dashboard me left sidebar me **SQL Editor** par click karein.
2. **"New query"** par click karein.
3. Apne project folder se `supabase/setup_complete.sql` ka pura code copy karein aur SQL Editor me paste kar dein.
4. Neeche right side me green **"Run"** button dabayein.
5. `Success. No rows returned` aane par aapka complete database setup ho gaya!

### Kya Create Hota Hai:
- `admin_profiles` (Admin credentials & TOTP 2FA)
- `projects` (7 complete case studies with gallery and deliverables)
- `services` (6 services with process steps and deliverables)
- `tools` (10 official creative toolkit software)
- `reviews` & `comments` (Moderation workflow)
- `contact_enquiries` (Contact form client inquiries)
- `media_items` (Media library)
- `site_content` (Hero, about, footer, nav, SEO)
- `activity_logs` & `content_revisions` (Audit trail)
- `km_portfolio_state` (Atomic unified document snapshot)

---

## 5. Storage Bucket & Policies Setup

Agar aapne `setup_complete.sql` run kiya hai, toh storage bucket aur policies already create ho chuki hain. Verify karne ke liye:

1. Left sidebar me **Storage** par click karein.
2. Aapko `portfolio-media` naam ka bucket dikhega.
3. Is bucket ka access **Public** hona chahiye taaki public portfolio images render ho sakein.
4. Allowed file types: JPEG, PNG, WebP, GIF, AVIF, SVG, MP4, WebM, MOV.
5. Max file size: 100 MB.

---

## 6. Local Environment File (`.env.local`) Configure Karna

Apne portfolio project root folder me `.env.local` file open karein (ya `.env.example` ko copy karke `.env.local` banayein):

```env
# Server Configuration
PORT=3000
HOST=127.0.0.1
COOKIE_SECURE=0

# First-time Admin setup token
ADMIN_BOOTSTRAP_TOKEN=your-random-secret-token-here

# Datastore Mode: 'supabase' for Cloud Database, 'json' for Local Standalone
DATA_STORE=supabase

# Supabase Credentials (from Project Settings -> API)
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-anon-public-key
SUPABASE_SECRET_KEY=your-service-role-secret-key
```

---

## 7. Migration Script Run Karna (Data Sync & Verification)

Apne local database content ko Supabase me check aur apply karne ke liye migration script run karein:

### Option A — Python se (Agar Node installed nahi hai):
```bash
# 1. Check connection
python scripts/migrate-supabase.py --check

# 2. Preview data counts without making writes
python scripts/migrate-supabase.py --dry-run

# 3. Apply migration (automatic backup banata hai aur Supabase me insert karta hai)
python scripts/migrate-supabase.py --apply
```

### Option B — Node.js se:
```bash
# 1. Connection check
node scripts/migrate-supabase.js --check

# 2. Dry run preview
node scripts/migrate-supabase.js --dry-run

# 3. Apply migration
node scripts/migrate-supabase.js --apply
```

---

## 8. Website Kaise Start / Open Karni Hai

### A. Offline Standalone Website (Zero Dependencies):
- Double click: `open_website.bat`
- Ya direct browser me `index.html` open karein.
- Bina kisi server ya node ke 100% chalegi!

### B. Admin Panel + Full Server (Supabase Mode):
- Double click: `start_admin.bat`
- Browser me open hoga: `http://localhost:3000/admin`
- Public site accessible hogi: `http://localhost:3000`

---

## 9. Read/Write Connection Test Karna

1. **Contact Form Test:**
   - Website par `contact.html` ya `index.html#contact` par form submit karein.
   - Message instant save hoga.
   - Admin panel (`http://localhost:3000/admin`) me **Enquiries** tab par check karein — enquiry date, name, email aur message ke saath appear hogi!
2. **Review Submission Test:**
   - Kisi project page (`project.html?slug=noire#feedback`) par review submit karein.
   - Admin panel ke **Reviews** tab me review `pending` status me aayega.
   - Admin **Approve** click karega toh public page par live show hoga!
3. **Toolkit Test:**
   - Admin panel ke **Toolkit** tab se koi bhi tool edit karein ya naya tool add karein.
   - Homepage ke "The creative toolkit" section me instantly real logo ke saath reflect hoga!

---

## 10. Common Errors & Easy Fixes

| Error | Cause | Fix |
|---|---|---|
| `getaddrinfo failed` / `DNS name does not exist` | Supabase project URL galat hai ya project pause ho gaya hai | Supabase dashboard me jaakar check karein ki project active hai aur URL exact copy karein |
| `HTTP 401 / 403 not allowed by policy` | Wrong API key use ho rahi hai ya RLS table permission block kar rahi hai | Server `.env.local` me `SUPABASE_SECRET_KEY` (service_role) use karein aur `setup_complete.sql` execute karein |
| `Table 'km_portfolio_state' not found` | Migration execute nahi hui | Supabase SQL Editor me `supabase/setup_complete.sql` paste karke **Run** karein |
| `Images must be 20 MB or smaller` | File size limit exceed ho gaya | 20 MB se chhota image ya 100 MB se chhota video upload karein |
| `Cross-origin requests are not allowed` | Request external domain se aayi | API same-origin requests verify karti hai, direct same host se use karein |
