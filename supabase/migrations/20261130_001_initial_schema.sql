-- ============================================================================
-- Kuldeep Malviya Portfolio — Supabase Schema Migration (001)
-- Initial relational schema, constraints, indexes and RLS policies
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper function for updated_at timestamps
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. ADMIN PROFILES
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'editor')),
  password_hash TEXT NOT NULL,
  totp_secret TEXT NOT NULL,
  mfa_enabled BOOLEAN NOT NULL DEFAULT true,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER tr_admin_profiles_updated_at
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. PROJECTS (Portfolio Case Studies)
CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  client TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  short_description TEXT NOT NULL DEFAULT '',
  challenge TEXT NOT NULL DEFAULT '',
  approach TEXT NOT NULL DEFAULT '',
  deliverables TEXT[] NOT NULL DEFAULT '{}',
  outcome TEXT NOT NULL DEFAULT '',
  cover TEXT NOT NULL DEFAULT '',
  cover_alt TEXT NOT NULL DEFAULT '',
  gallery JSONB NOT NULL DEFAULT '[]'::jsonb,
  related_services TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  order_index INTEGER NOT NULL DEFAULT 0,
  archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_slug ON public.projects(slug);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status, archived, order_index);

CREATE TRIGGER tr_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. SERVICES (Offered Design & Development Services)
CREATE TABLE IF NOT EXISTS public.services (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  quote_label TEXT NOT NULL DEFAULT 'Request a quote',
  price_label TEXT NOT NULL DEFAULT '',
  cover TEXT NOT NULL DEFAULT '',
  deliverables TEXT[] NOT NULL DEFAULT '{}',
  ideal_client TEXT NOT NULL DEFAULT '',
  process_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  related_projects TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  order_index INTEGER NOT NULL DEFAULT 0,
  archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_services_slug ON public.services(slug);
CREATE INDEX IF NOT EXISTS idx_services_status ON public.services(status, archived, order_index);

CREATE TRIGGER tr_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4. CREATIVE TOOLKIT (Software & Skills)
CREATE TABLE IF NOT EXISTS public.tools (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'TOOL',
  icon TEXT NOT NULL DEFAULT '',
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tools_order ON public.tools(order_index);

CREATE TRIGGER tr_tools_updated_at
  BEFORE UPDATE ON public.tools
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5. REVIEWS & TESTIMONIALS
CREATE TABLE IF NOT EXISTS public.reviews (
  id TEXT PRIMARY KEY,
  project_slug TEXT NOT NULL,
  project_title TEXT NOT NULL,
  display_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  text TEXT NOT NULL,
  consent BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  moderated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_reviews_status ON public.reviews(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_project ON public.reviews(project_slug, status);

CREATE TRIGGER tr_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. IMAGE COMMENTS
CREATE TABLE IF NOT EXISTS public.comments (
  id TEXT PRIMARY KEY,
  project_slug TEXT NOT NULL,
  project_title TEXT NOT NULL,
  media_url TEXT NOT NULL,
  display_name TEXT NOT NULL,
  text TEXT NOT NULL,
  reply TEXT NOT NULL DEFAULT '',
  consent BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  moderated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_comments_status ON public.comments(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_project ON public.comments(project_slug, status);

-- 7. CONTACT ENQUIRIES (Client Inquiries & Quotes)
CREATE TABLE IF NOT EXISTS public.contact_enquiries (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  service TEXT NOT NULL DEFAULT '',
  budget TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read', 'replied', 'archived')),
  ip TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  replied_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_enquiries_status ON public.contact_enquiries(status, created_at DESC);

-- 8. MEDIA ITEMS (Uploaded Artwork, Portraits, Videos)
CREATE TABLE IF NOT EXISTS public.media_items (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  url TEXT NOT NULL,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  size BIGINT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'image' CHECK (kind IN ('image', 'video')),
  alt TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_media_kind ON public.media_items(kind, created_at DESC);

-- 9. SITE CONTENT (Hero, About, Footer, Nav, SEO, Settings)
CREATE TABLE IF NOT EXISTS public.site_content (
  key TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. ACTIVITY LOGS (Admin Audit Trail)
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  meta TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_created ON public.activity_logs(created_at DESC);

-- 11. CONTENT REVISIONS (Restore / Undo History)
CREATE TABLE IF NOT EXISTS public.content_revisions (
  id TEXT PRIMARY KEY,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  entity_name TEXT NOT NULL,
  actor TEXT NOT NULL,
  before JSONB,
  after JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_revisions_entity ON public.content_revisions(entity, entity_id, created_at DESC);

-- 12. ATOMIC PORTFOLIO STATE (Unified State Document for Zero-Latency Sync)
CREATE TABLE IF NOT EXISTS public.km_portfolio_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  payload JSONB NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.km_portfolio_state ENABLE ROW LEVEL SECURITY;

-- 1. admin_profiles (Private — Service Role Only)
CREATE POLICY "admin_profiles_service_role_all" ON public.admin_profiles
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 2. projects (Public can read published & unarchived; Service role has all)
CREATE POLICY "projects_public_read_published" ON public.projects
  FOR SELECT TO anon, authenticated
  USING (status = 'published' AND archived = false);

CREATE POLICY "projects_service_role_all" ON public.projects
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3. services (Public can read published & unarchived; Service role has all)
CREATE POLICY "services_public_read_published" ON public.services
  FOR SELECT TO anon, authenticated
  USING (status = 'published' AND archived = false);

CREATE POLICY "services_service_role_all" ON public.services
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 4. tools (Public can read all; Service role has all)
CREATE POLICY "tools_public_read_all" ON public.tools
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "tools_service_role_all" ON public.tools
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 5. reviews (Public can read approved; Public can insert with pending status; Service role all)
CREATE POLICY "reviews_public_read_approved" ON public.reviews
  FOR SELECT TO anon, authenticated
  USING (status = 'approved');

CREATE POLICY "reviews_public_insert_pending" ON public.reviews
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'pending');

CREATE POLICY "reviews_service_role_all" ON public.reviews
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 6. comments (Public can read approved; Public can insert with pending status; Service role all)
CREATE POLICY "comments_public_read_approved" ON public.comments
  FOR SELECT TO anon, authenticated
  USING (status = 'approved');

CREATE POLICY "comments_public_insert_pending" ON public.comments
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'pending');

CREATE POLICY "comments_service_role_all" ON public.comments
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 7. contact_enquiries (Public can insert; Public CANNOT read/modify; Service role all)
CREATE POLICY "contact_enquiries_public_insert" ON public.contact_enquiries
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'unread');

CREATE POLICY "contact_enquiries_service_role_all" ON public.contact_enquiries
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 8. media_items (Public can read; Service role all)
CREATE POLICY "media_items_public_read" ON public.media_items
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "media_items_service_role_all" ON public.media_items
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 9. site_content (Public can read public sections; Service role all)
CREATE POLICY "site_content_public_read" ON public.site_content
  FOR SELECT TO anon, authenticated
  USING (key IN ('hero', 'about', 'contact', 'footer', 'nav', 'seo', 'availability'));

CREATE POLICY "site_content_service_role_all" ON public.site_content
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 10. activity_logs (Private — Service Role Only)
CREATE POLICY "activity_logs_service_role_all" ON public.activity_logs
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 11. content_revisions (Private — Service Role Only)
CREATE POLICY "content_revisions_service_role_all" ON public.content_revisions
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 12. km_portfolio_state (Private — Service Role Only)
CREATE POLICY "km_portfolio_state_service_role_all" ON public.km_portfolio_state
  FOR ALL TO service_role USING (true) WITH CHECK (true);
