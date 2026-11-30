-- ============================================================================
-- Kuldeep Malviya Portfolio — Complete Supabase Setup
-- Execute this single SQL file in your Supabase SQL Editor to initialize:
-- 1. All relational tables, indexes, constraints and RLS policies
-- 2. Storage bucket 'portfolio-media' with public read & service-role write
-- 3. Idempotent seed data for all 7 projects, 6 services, 10 tools & content
-- ============================================================================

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


-- ============================================================================
-- Kuldeep Malviya Portfolio — Supabase Storage Migration (002)
-- Setup for 'portfolio-media' bucket and Storage RLS policies
-- ============================================================================

-- 1. Create or update the storage bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'portfolio-media',
  'portfolio-media',
  true,
  104857600, -- 100 MB max file size for images and project showcase videos
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
    'image/svg+xml',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 104857600,
  allowed_mime_types = ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
    'image/svg+xml',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ];

-- 2. Storage RLS Policies for 'portfolio-media' bucket

-- Public can view/download all media files in the public bucket
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects'
      AND schemaname = 'storage'
      AND policyname = 'Public Access to portfolio-media'
  ) THEN
    CREATE POLICY "Public Access to portfolio-media"
      ON storage.objects FOR SELECT
      TO public
      USING (bucket_id = 'portfolio-media');
  END IF;
END $$;

-- Service role has full permissions to upload, replace and delete media
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects'
      AND schemaname = 'storage'
      AND policyname = 'Service Role Upload portfolio-media'
  ) THEN
    CREATE POLICY "Service Role Upload portfolio-media"
      ON storage.objects FOR INSERT
      TO service_role
      WITH CHECK (bucket_id = 'portfolio-media');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects'
      AND schemaname = 'storage'
      AND policyname = 'Service Role Update portfolio-media'
  ) THEN
    CREATE POLICY "Service Role Update portfolio-media"
      ON storage.objects FOR UPDATE
      TO service_role
      USING (bucket_id = 'portfolio-media')
      WITH CHECK (bucket_id = 'portfolio-media');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects'
      AND schemaname = 'storage'
      AND policyname = 'Service Role Delete portfolio-media'
  ) THEN
    CREATE POLICY "Service Role Delete portfolio-media"
      ON storage.objects FOR DELETE
      TO service_role
      USING (bucket_id = 'portfolio-media');
  END IF;
END $$;


-- ============================================================================
-- Kuldeep Malviya Portfolio — Supabase Seed Data Migration (003)
-- Idempotent seed data for Projects, Services, Tools, Content and Admins
-- ============================================================================

-- 1. Seed Projects
INSERT INTO public.projects (id, slug, title, subtitle, client, category, year, short_description, challenge, approach, deliverables, outcome, cover, cover_alt, gallery, related_services, status, order_index, archived)
VALUES ('prj_2ca7603d-900d-40b0-979b-73eeaa7035a4', 'noire', 'Noiré', '3D Product Visualization', 'Noiré', '3D Visualization', '2026', 'A cinematic product world for a premium fragrance brand.', 'A fragrance launch needed imagery that felt considered and premium without relying on photography. The bottle had to read as the hero across campaign crops and packaging placements.', 'The bottle was rendered in obsidian fluted glass perched on hand-chiselled slate plinths, surrounded by atmospheric mist and restrained lime lighting reflections. Camera angles and lighting were built as a repeatable set rather than one-off frames.', '{"12 camera angles","4K render output","Lighting and material study"}', '', 'assets/projects/noire.jpg', 'Noiré fragrance bottle rendered in black glass on a dark stone plinth', '[]'::jsonb, '{}', 'published', 1, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, title = EXCLUDED.title, subtitle = EXCLUDED.subtitle,
  client = EXCLUDED.client, category = EXCLUDED.category, year = EXCLUDED.year,
  short_description = EXCLUDED.short_description, challenge = EXCLUDED.challenge,
  approach = EXCLUDED.approach, deliverables = EXCLUDED.deliverables,
  outcome = EXCLUDED.outcome, cover = EXCLUDED.cover, cover_alt = EXCLUDED.cover_alt,
  gallery = EXCLUDED.gallery, related_services = EXCLUDED.related_services,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;
INSERT INTO public.projects (id, slug, title, subtitle, client, category, year, short_description, challenge, approach, deliverables, outcome, cover, cover_alt, gallery, related_services, status, order_index, archived)
VALUES ('prj_6377f24a-e885-4c5f-96d8-d611699cf8aa', 'mo-zone-naturals', 'MO Zone Naturals', 'Brand Identity', 'MO Zone Naturals', 'Brand Identity', '2025', 'A natural, trustworthy identity system for a daily essentials brand.', 'A daily essentials brand needed to look trustworthy on shelf and consistent across packaging, retail and digital touchpoints.', 'Built an identity around organic geometry, a calm typographic hierarchy and a packaging suite that scales from sachets to cartons without losing recognition.', '{"Logo and mark system","Typography and colour system","Packaging suite","Brand guidelines"}', '', 'assets/projects/mo-zone.jpg', 'MO Zone Naturals brand identity — packaging and visual system', '[]'::jsonb, '{}', 'published', 2, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, title = EXCLUDED.title, subtitle = EXCLUDED.subtitle,
  client = EXCLUDED.client, category = EXCLUDED.category, year = EXCLUDED.year,
  short_description = EXCLUDED.short_description, challenge = EXCLUDED.challenge,
  approach = EXCLUDED.approach, deliverables = EXCLUDED.deliverables,
  outcome = EXCLUDED.outcome, cover = EXCLUDED.cover, cover_alt = EXCLUDED.cover_alt,
  gallery = EXCLUDED.gallery, related_services = EXCLUDED.related_services,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;
INSERT INTO public.projects (id, slug, title, subtitle, client, category, year, short_description, challenge, approach, deliverables, outcome, cover, cover_alt, gallery, related_services, status, order_index, archived)
VALUES ('prj_bebdd976-3b48-4452-89c6-83c3868d1214', 'terrax-pumps', 'TERRAX Pumps', 'Industrial Web Platform & Layout System', 'TERRAX Pumps', 'Web Platform', '2025', 'A confident industrial web presence built around product clarity.', 'A wide industrial pump catalogue had to stay readable and easy to navigate for dealers and technical buyers.', 'Designed a product-led layout system with clear technical specifications, consistent comparison patterns and a dealer lookup flow, then handed off a documented responsive component set.', '{"Responsive page system","Product and spec templates","Dealer lookup flow","Design handoff documentation"}', '', 'assets/projects/terrax.jpg', 'TERRAX Pumps industrial web platform and technical layout system', '[]'::jsonb, '{}', 'published', 3, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, title = EXCLUDED.title, subtitle = EXCLUDED.subtitle,
  client = EXCLUDED.client, category = EXCLUDED.category, year = EXCLUDED.year,
  short_description = EXCLUDED.short_description, challenge = EXCLUDED.challenge,
  approach = EXCLUDED.approach, deliverables = EXCLUDED.deliverables,
  outcome = EXCLUDED.outcome, cover = EXCLUDED.cover, cover_alt = EXCLUDED.cover_alt,
  gallery = EXCLUDED.gallery, related_services = EXCLUDED.related_services,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;
INSERT INTO public.projects (id, slug, title, subtitle, client, category, year, short_description, challenge, approach, deliverables, outcome, cover, cover_alt, gallery, related_services, status, order_index, archived)
VALUES ('prj_6cd46804-cf09-4679-887b-e5c655644c35', 'organic-food', 'Organic Food', 'Fresh Produce E-commerce Store', 'Organic Food', 'E-commerce', '2024', 'A product-led commerce experience for an organics manufacturer.', 'Direct-to-consumer ordering had to feel simple on mobile while making produce quality and nutrition information easy to trust.', 'Structured the storefront around product photography, short nutrition summaries and a short checkout path, with a mobile-first layout that keeps categories scannable.', '{"Storefront UI","Product templates","Mobile checkout flow"}', '', 'assets/projects/organic-food.jpg', 'Organic Food fresh produce e-commerce store homepage', '[]'::jsonb, '{}', 'published', 4, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, title = EXCLUDED.title, subtitle = EXCLUDED.subtitle,
  client = EXCLUDED.client, category = EXCLUDED.category, year = EXCLUDED.year,
  short_description = EXCLUDED.short_description, challenge = EXCLUDED.challenge,
  approach = EXCLUDED.approach, deliverables = EXCLUDED.deliverables,
  outcome = EXCLUDED.outcome, cover = EXCLUDED.cover, cover_alt = EXCLUDED.cover_alt,
  gallery = EXCLUDED.gallery, related_services = EXCLUDED.related_services,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;
INSERT INTO public.projects (id, slug, title, subtitle, client, category, year, short_description, challenge, approach, deliverables, outcome, cover, cover_alt, gallery, related_services, status, order_index, archived)
VALUES ('prj_898628ce-c44f-42cd-a706-c4cfcf3b3e1b', 'vlare-fashion', 'VLAIRE Fashion', 'High-Fashion Editorial Lookbook & Brand', 'VLAIRE', 'Editorial & Brand', '2024', 'A magazine-led storefront where imagery leads the narrative.', 'A fashion label needed a digital presence that behaved like an editorial spread rather than a standard catalogue.', 'Built an image-first layout with generous pacing, oversized type and restrained navigation so lookbook imagery carries the story while shopping stays reachable.', '{"Editorial layout system","Lookbook templates","Brand art direction"}', '', 'assets/projects/vlare.jpg', 'VLAIRE Fashion high-fashion editorial lookbook and brand system', '[]'::jsonb, '{}', 'published', 5, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, title = EXCLUDED.title, subtitle = EXCLUDED.subtitle,
  client = EXCLUDED.client, category = EXCLUDED.category, year = EXCLUDED.year,
  short_description = EXCLUDED.short_description, challenge = EXCLUDED.challenge,
  approach = EXCLUDED.approach, deliverables = EXCLUDED.deliverables,
  outcome = EXCLUDED.outcome, cover = EXCLUDED.cover, cover_alt = EXCLUDED.cover_alt,
  gallery = EXCLUDED.gallery, related_services = EXCLUDED.related_services,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;
INSERT INTO public.projects (id, slug, title, subtitle, client, category, year, short_description, challenge, approach, deliverables, outcome, cover, cover_alt, gallery, related_services, status, order_index, archived)
VALUES ('prj_3382d01e-3a4b-45f4-bcdd-5bcd9c4d7e99', 'creative-journal', 'The Creative Journal', 'Editorial Publication Layout System', 'The Creative Journal', 'Publication', '2024', 'A flexible editorial framework for stories, collections and launches.', 'A publication needed one layout framework flexible enough for long-form essays, interviews and visual galleries.', 'Defined a modular grid, a small set of article templates and consistent typographic rules so editors can assemble issues without breaking the visual language.', '{"Modular grid","Article templates","Typographic system"}', '', 'assets/projects/creative-journal.jpg', 'The Creative Journal editorial design system and article layout', '[]'::jsonb, '{}', 'published', 6, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, title = EXCLUDED.title, subtitle = EXCLUDED.subtitle,
  client = EXCLUDED.client, category = EXCLUDED.category, year = EXCLUDED.year,
  short_description = EXCLUDED.short_description, challenge = EXCLUDED.challenge,
  approach = EXCLUDED.approach, deliverables = EXCLUDED.deliverables,
  outcome = EXCLUDED.outcome, cover = EXCLUDED.cover, cover_alt = EXCLUDED.cover_alt,
  gallery = EXCLUDED.gallery, related_services = EXCLUDED.related_services,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;
INSERT INTO public.projects (id, slug, title, subtitle, client, category, year, short_description, challenge, approach, deliverables, outcome, cover, cover_alt, gallery, related_services, status, order_index, archived)
VALUES ('prj_c41608a7-a859-4b8d-b06e-b9449f07c9cd', 'aurix-headphones', 'Aurix Headphones', '3D Audio Hardware Visualization & Lighting', 'Aurix', '3D Visualization', '2026', 'Material, light and form studies for a personal audio product.', 'An audio hardware concept needed visuals that communicated material quality before a physical prototype existed.', 'Explored acoustic form, tactile memory-foam ear cushions and anodised aluminium earcups through material and lighting studies, rendering each surface so it reads clearly at product-shot scale.', '{"Material and lighting study","Product renders","Form exploration"}', '', 'assets/projects/aurix.jpg', 'Aurix Headphones 3D audio hardware visualization and lighting study', '[]'::jsonb, '{}', 'published', 7, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, title = EXCLUDED.title, subtitle = EXCLUDED.subtitle,
  client = EXCLUDED.client, category = EXCLUDED.category, year = EXCLUDED.year,
  short_description = EXCLUDED.short_description, challenge = EXCLUDED.challenge,
  approach = EXCLUDED.approach, deliverables = EXCLUDED.deliverables,
  outcome = EXCLUDED.outcome, cover = EXCLUDED.cover, cover_alt = EXCLUDED.cover_alt,
  gallery = EXCLUDED.gallery, related_services = EXCLUDED.related_services,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;

-- 2. Seed Services
INSERT INTO public.services (id, slug, name, summary, description, quote_label, price_label, cover, deliverables, ideal_client, process_steps, related_projects, status, order_index, archived)
VALUES ('srv_599c1153-4871-4a42-ae43-104d3214ef1c', 'identity-systems', 'Identity Systems', 'Logos, typography, colour and guidelines built as one scalable system.', 'Brand identity work that starts with positioning and ends with a system your team can actually use. Marks, type scales, colour, layout rules and asset libraries are designed together so every touchpoint feels like the same brand.', 'Request a quote', 'Request a quote', 'assets/projects/mo-zone.jpg', '{}', '', '[]'::jsonb, '{"mo-zone-naturals"}', 'published', 1, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, name = EXCLUDED.name, summary = EXCLUDED.summary,
  description = EXCLUDED.description, quote_label = EXCLUDED.quote_label,
  price_label = EXCLUDED.price_label, cover = EXCLUDED.cover,
  deliverables = EXCLUDED.deliverables, ideal_client = EXCLUDED.ideal_client,
  process_steps = EXCLUDED.process_steps, related_projects = EXCLUDED.related_projects,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;
INSERT INTO public.services (id, slug, name, summary, description, quote_label, price_label, cover, deliverables, ideal_client, process_steps, related_projects, status, order_index, archived)
VALUES ('srv_5b9aae57-09cb-4a44-b44f-76422f36c3cd', 'digital-design', 'Digital Design', 'Websites, product interfaces and responsive design systems.', 'Web and interface design built around clarity: structure first, then visual language, then responsive behaviour. Deliverables are documented so development handoff stays predictable.', 'Request a quote', 'Request a quote', 'assets/projects/terrax.jpg', '{}', '', '[]'::jsonb, '{"terrax-pumps","organic-food"}', 'published', 2, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, name = EXCLUDED.name, summary = EXCLUDED.summary,
  description = EXCLUDED.description, quote_label = EXCLUDED.quote_label,
  price_label = EXCLUDED.price_label, cover = EXCLUDED.cover,
  deliverables = EXCLUDED.deliverables, ideal_client = EXCLUDED.ideal_client,
  process_steps = EXCLUDED.process_steps, related_projects = EXCLUDED.related_projects,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;
INSERT INTO public.services (id, slug, name, summary, description, quote_label, price_label, cover, deliverables, ideal_client, process_steps, related_projects, status, order_index, archived)
VALUES ('srv_f8db995e-34fe-4c2c-9549-e1b244859273', 'packaging-print', 'Packaging & Print', 'Dielines, label systems and production-ready artwork.', 'Packaging and print design prepared properly for production: correct dielines, print-ready artwork, material notes and clear specifications so what ships matches what was designed.', 'Request a quote', 'Request a quote', 'assets/projects/mo-zone.jpg', '{}', '', '[]'::jsonb, '{"mo-zone-naturals"}', 'published', 3, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, name = EXCLUDED.name, summary = EXCLUDED.summary,
  description = EXCLUDED.description, quote_label = EXCLUDED.quote_label,
  price_label = EXCLUDED.price_label, cover = EXCLUDED.cover,
  deliverables = EXCLUDED.deliverables, ideal_client = EXCLUDED.ideal_client,
  process_steps = EXCLUDED.process_steps, related_projects = EXCLUDED.related_projects,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;
INSERT INTO public.services (id, slug, name, summary, description, quote_label, price_label, cover, deliverables, ideal_client, process_steps, related_projects, status, order_index, archived)
VALUES ('srv_fe79bd7e-cb5e-43ad-b43a-0109b1afe3bd', '3d-visualization', '3D Product Visualization', 'Product worlds, material studies and lighting built for campaigns.', '3D visualisation for products that need to look real before they exist. Models, materials, lighting and camera sets are built as a repeatable scene so campaign imagery stays consistent.', 'Request a quote', 'Request a quote', 'assets/projects/noire.jpg', '{}', '', '[]'::jsonb, '{"noire","aurix-headphones"}', 'published', 4, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, name = EXCLUDED.name, summary = EXCLUDED.summary,
  description = EXCLUDED.description, quote_label = EXCLUDED.quote_label,
  price_label = EXCLUDED.price_label, cover = EXCLUDED.cover,
  deliverables = EXCLUDED.deliverables, ideal_client = EXCLUDED.ideal_client,
  process_steps = EXCLUDED.process_steps, related_projects = EXCLUDED.related_projects,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;
INSERT INTO public.services (id, slug, name, summary, description, quote_label, price_label, cover, deliverables, ideal_client, process_steps, related_projects, status, order_index, archived)
VALUES ('srv_ea1ee71e-0288-4d81-ad3e-22bab4fc56a7', 'creative-direction', 'Creative Direction', 'One clear visual language across campaign, brand and product.', 'Creative direction that keeps a project coherent: concept, references, art direction and a defined visual language that everyone can work from.', 'Request a quote', 'Request a quote', 'assets/projects/vlare.jpg', '{}', '', '[]'::jsonb, '{"vlare-fashion","creative-journal"}', 'published', 5, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, name = EXCLUDED.name, summary = EXCLUDED.summary,
  description = EXCLUDED.description, quote_label = EXCLUDED.quote_label,
  price_label = EXCLUDED.price_label, cover = EXCLUDED.cover,
  deliverables = EXCLUDED.deliverables, ideal_client = EXCLUDED.ideal_client,
  process_steps = EXCLUDED.process_steps, related_projects = EXCLUDED.related_projects,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;
INSERT INTO public.services (id, slug, name, summary, description, quote_label, price_label, cover, deliverables, ideal_client, process_steps, related_projects, status, order_index, archived)
VALUES ('srv_97a1a96f-e947-416b-a501-4a456537c670', 'graphic-design', 'Graphic & Editorial Design', 'Layout systems, publications and day-to-day brand design.', 'Graphic design for publications, editorial layouts and brand collateral. The focus is a reusable layout system rather than one-off artwork, so future issues and pages stay consistent.', 'Request a quote', 'Request a quote', 'assets/projects/creative-journal.jpg', '{}', '', '[]'::jsonb, '{"creative-journal","vlare-fashion"}', 'published', 6, false)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug, name = EXCLUDED.name, summary = EXCLUDED.summary,
  description = EXCLUDED.description, quote_label = EXCLUDED.quote_label,
  price_label = EXCLUDED.price_label, cover = EXCLUDED.cover,
  deliverables = EXCLUDED.deliverables, ideal_client = EXCLUDED.ideal_client,
  process_steps = EXCLUDED.process_steps, related_projects = EXCLUDED.related_projects,
  status = EXCLUDED.status, order_index = EXCLUDED.order_index, archived = EXCLUDED.archived;

-- 3. Seed Creative Toolkit
INSERT INTO public.tools (id, name, category, icon, order_index)
VALUES ('tool_figma', 'Figma', 'UI/UX', 'assets/tools/figma.svg', 1)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, icon = EXCLUDED.icon, order_index = EXCLUDED.order_index;
INSERT INTO public.tools (id, name, category, icon, order_index)
VALUES ('tool_illustrator', 'Adobe Illustrator', 'BRAND', 'assets/tools/illustrator.svg', 2)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, icon = EXCLUDED.icon, order_index = EXCLUDED.order_index;
INSERT INTO public.tools (id, name, category, icon, order_index)
VALUES ('tool_photoshop', 'Adobe Photoshop', 'BRAND', 'assets/tools/photoshop.svg', 3)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, icon = EXCLUDED.icon, order_index = EXCLUDED.order_index;
INSERT INTO public.tools (id, name, category, icon, order_index)
VALUES ('tool_after_effects', 'After Effects', '3D', 'assets/tools/after-effects.svg', 4)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, icon = EXCLUDED.icon, order_index = EXCLUDED.order_index;
INSERT INTO public.tools (id, name, category, icon, order_index)
VALUES ('tool_blender', 'Blender', '3D', 'assets/tools/blender.svg', 5)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, icon = EXCLUDED.icon, order_index = EXCLUDED.order_index;
INSERT INTO public.tools (id, name, category, icon, order_index)
VALUES ('tool_cinema_4d', 'Cinema 4D', '3D', 'assets/tools/cinema-4d.svg', 6)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, icon = EXCLUDED.icon, order_index = EXCLUDED.order_index;
INSERT INTO public.tools (id, name, category, icon, order_index)
VALUES ('tool_indesign', 'InDesign', 'BRAND', 'assets/tools/indesign.svg', 7)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, icon = EXCLUDED.icon, order_index = EXCLUDED.order_index;
INSERT INTO public.tools (id, name, category, icon, order_index)
VALUES ('tool_lightroom', 'Lightroom', 'BRAND', 'assets/tools/lightroom.svg', 8)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, icon = EXCLUDED.icon, order_index = EXCLUDED.order_index;
INSERT INTO public.tools (id, name, category, icon, order_index)
VALUES ('tool_principle', 'Principle', 'UI/UX', 'assets/tools/principle.svg', 9)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, icon = EXCLUDED.icon, order_index = EXCLUDED.order_index;
INSERT INTO public.tools (id, name, category, icon, order_index)
VALUES ('tool_spline', 'Spline', '3D', 'assets/tools/spline.svg', 10)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, icon = EXCLUDED.icon, order_index = EXCLUDED.order_index;

-- 4. Seed Site Content Sections
INSERT INTO public.site_content (key, payload)
VALUES ('hero', '{"eyebrow": "Graphic Design Portfolio", "titleLead": "Distinctive", "titleBreak": "by", "titleAccent": "design.", "lede": "Graphic designer creating identities, digital experiences and visual systems.", "primaryCtaLabel": "Explore selected work", "primaryCtaHref": "/#work", "secondaryCtaLabel": "Let''s talk", "secondaryCtaHref": "/#contact", "stats": [{"value": "45+", "label": "Projects delivered"}, {"value": "5+", "label": "Years of experience"}, {"value": "900+", "label": "Design assets created"}]}'::jsonb)
ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW();
INSERT INTO public.site_content (key, payload)
VALUES ('about', '{"label": "About", "titleLead": "The person behind the", "titleAccent": "pixels.", "lede": "I''m Kuldeep Malviya, a graphic designer who helps brands look sharp, feel consistent and communicate clearly. I work across brand identity, web design and 3D visualization, turning ideas into thoughtful, high-quality visual experiences.", "quote": "Good design is quiet until it matters. I build systems that stay coherent long after the launch.", "signature": "Kuldeep Malviya", "note": "Graphic designer \u00b7 Udaipur", "based": "Udaipur, Rajasthan", "focus": "Identity & digital", "status": "Available"}'::jsonb)
ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW();
INSERT INTO public.site_content (key, payload)
VALUES ('contact', '{"heading": "Have a project in mind?", "copy": "Tell me what you''re building, where it needs to go and what would make it successful.", "email": "kuldeep@malviya.design", "location": "Udaipur, Rajasthan", "responseTime": "Within 48 hours", "availability": "Available for new projects", "note": "Currently booking Q1 \u2014 2026"}'::jsonb)
ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW();
INSERT INTO public.site_content (key, payload)
VALUES ('footer', '{"description": "Independent graphic designer creating identities, digital experiences and visual systems.", "location": "Udaipur, Rajasthan", "statementLead": "Distinctive by", "statementAccent": "design.", "statementNote": "Graphic design \u00b7 Digital \u00b7 3D", "copyright": "\u00a9 2026 Kuldeep Malviya \u2014 All rights reserved", "builtNote": "Designed & built in Udaipur, Rajasthan"}'::jsonb)
ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW();
INSERT INTO public.site_content (key, payload)
VALUES ('nav', '{"primary": [{"label": "Work", "href": "/#work"}, {"label": "Services", "href": "/#services"}, {"label": "Client reviews", "href": "/reviews"}, {"label": "About", "href": "/#about"}, {"label": "Contact", "href": "/#contact"}], "footer": [{"title": "Navigate", "links": [{"label": "Work", "href": "/#work"}, {"label": "Capabilities", "href": "/#capabilities"}, {"label": "Services", "href": "/#services"}, {"label": "Client reviews", "href": "/reviews"}, {"label": "About", "href": "/#about"}, {"label": "Contact", "href": "/#contact"}]}, {"title": "Elsewhere", "links": [{"label": "Instagram", "href": "https://www.instagram.com/"}, {"label": "Behance", "href": "https://www.behance.net/"}, {"label": "LinkedIn", "href": "https://www.linkedin.com/"}]}, {"title": "Contact", "links": [{"label": "kuldeep@malviya.design", "href": "mailto:kuldeep@malviya.design"}, {"label": "Start a project", "href": "/#contact"}, {"label": "R\u00e9sum\u00e9 / PDF", "href": "/assets/resume.pdf"}]}]}'::jsonb)
ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW();
INSERT INTO public.site_content (key, payload)
VALUES ('seo', '{"title": "Kuldeep Malviya \u2014 Graphic Designer \u00b7 Distinctive by design.", "description": "Kuldeep Malviya is an independent graphic designer creating identities, digital experiences and visual systems. Distinctive by design.", "shareImage": "assets/projects/noire.jpg", "canonicalBase": "", "noindex": false}'::jsonb)
ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW();

-- 5. Seed Initial Admin Profile
INSERT INTO public.admin_profiles (id, email, role, password_hash, totp_secret, mfa_enabled)
VALUES ('adm_a4c503bf-3704-4c72-8c28-c17f51099d72', 'loharkuldeep2003@gmail.com', 'owner', 'scrypt$16384$8$1$rg8c+S48eVDl6tCMV9z5Fg==$C1MGM1pD2mVkvMI6S1bt+yA+Jba+nTEto7rTGBt/sI4=', '4BTF6TK6F7ZOB67YQ6C6FD65GUXRS2SR', true)
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email, role = EXCLUDED.role, password_hash = EXCLUDED.password_hash,
  totp_secret = EXCLUDED.totp_secret, mfa_enabled = EXCLUDED.mfa_enabled;

-- 6. Seed km_portfolio_state Snapshot
INSERT INTO public.km_portfolio_state (id, payload, revision)
VALUES (1, '{"version": 1, "createdAt": "2026-11-27T08:59:56.081Z", "admins": [{"id": "adm_a4c503bf-3704-4c72-8c28-c17f51099d72", "email": "loharkuldeep2003@gmail.com", "role": "owner", "passwordHash": "scrypt$16384$8$1$rg8c+S48eVDl6tCMV9z5Fg==$C1MGM1pD2mVkvMI6S1bt+yA+Jba+nTEto7rTGBt/sI4=", "totpSecret": "4BTF6TK6F7ZOB67YQ6C6FD65GUXRS2SR", "mfaEnabled": true, "createdAt": "2026-11-27T15:18:15.714Z", "updatedAt": "2026-11-27T15:18:15.714Z", "lastLoginAt": "2026-11-27T15:18:15.714Z", "pendingTotpSecret": null}], "sessions": [], "mfaChallenges": [], "attempts": [], "projects": [{"id": "prj_2ca7603d-900d-40b0-979b-73eeaa7035a4", "slug": "noire", "title": "Noir\u00e9", "subtitle": "3D Product Visualization", "client": "Noir\u00e9", "category": "3D Visualization", "year": "2026", "shortDescription": "A cinematic product world for a premium fragrance brand.", "challenge": "A fragrance launch needed imagery that felt considered and premium without relying on photography. The bottle had to read as the hero across campaign crops and packaging placements.", "approach": "The bottle was rendered in obsidian fluted glass perched on hand-chiselled slate plinths, surrounded by atmospheric mist and restrained lime lighting reflections. Camera angles and lighting were built as a repeatable set rather than one-off frames.", "deliverables": ["12 camera angles", "4K render output", "Lighting and material study"], "outcome": "", "tags": ["Fragrance", "Art direction", "3D render"], "cover": "assets/projects/noire.jpg", "coverAlt": "Noir\u00e9 fragrance bottle rendered in black glass on a dark stone plinth", "gallery": [], "services": ["3d-visualization"], "facts": [{"value": "12", "label": "Camera angles"}, {"value": "4K", "label": "Render output"}, {"value": "6 wk", "label": "Concept to delivery"}], "seoTitle": "Noir\u00e9 \u2014 3D Product Visualization | Kuldeep Malviya", "seoDescription": "Cinematic 3D product visualization and art direction for the Noir\u00e9 fragrance launch.", "status": "published", "order": 1, "archived": false, "createdAt": "2026-11-27T08:59:56.081Z", "updatedAt": "2026-11-27T08:59:56.081Z"}, {"id": "prj_6377f24a-e885-4c5f-96d8-d611699cf8aa", "slug": "mo-zone-naturals", "title": "MO Zone Naturals", "subtitle": "Brand Identity", "client": "MO Zone Naturals", "category": "Brand Identity", "year": "2025", "shortDescription": "A natural, trustworthy identity system for a daily essentials brand.", "challenge": "A daily essentials brand needed to look trustworthy on shelf and consistent across packaging, retail and digital touchpoints.", "approach": "Built an identity around organic geometry, a calm typographic hierarchy and a packaging suite that scales from sachets to cartons without losing recognition.", "deliverables": ["Logo and mark system", "Typography and colour system", "Packaging suite", "Brand guidelines"], "outcome": "", "tags": ["Identity", "Packaging", "Guidelines"], "cover": "assets/projects/mo-zone.jpg", "coverAlt": "MO Zone Naturals brand identity \u2014 packaging and visual system", "gallery": [], "services": ["identity-systems", "packaging-print"], "facts": [], "seoTitle": "MO Zone Naturals \u2014 Brand Identity | Kuldeep Malviya", "seoDescription": "Identity system and packaging design for MO Zone Naturals daily essentials.", "status": "published", "order": 2, "archived": false, "createdAt": "2026-11-27T08:59:56.081Z", "updatedAt": "2026-11-27T08:59:56.081Z"}, {"id": "prj_bebdd976-3b48-4452-89c6-83c3868d1214", "slug": "terrax-pumps", "title": "TERRAX Pumps", "subtitle": "Industrial Web Platform & Layout System", "client": "TERRAX Pumps", "category": "Web Platform", "year": "2025", "shortDescription": "A confident industrial web presence built around product clarity.", "challenge": "A wide industrial pump catalogue had to stay readable and easy to navigate for dealers and technical buyers.", "approach": "Designed a product-led layout system with clear technical specifications, consistent comparison patterns and a dealer lookup flow, then handed off a documented responsive component set.", "deliverables": ["Responsive page system", "Product and spec templates", "Dealer lookup flow", "Design handoff documentation"], "outcome": "", "tags": ["Web", "Industrial", "Layout system"], "cover": "assets/projects/terrax.jpg", "coverAlt": "TERRAX Pumps industrial web platform and technical layout system", "gallery": [], "services": ["digital-design"], "facts": [], "seoTitle": "TERRAX Pumps \u2014 Industrial Web Platform | Kuldeep Malviya", "seoDescription": "Industrial web platform and responsive layout system for TERRAX Pumps.", "status": "published", "order": 3, "archived": false, "createdAt": "2026-11-27T08:59:56.081Z", "updatedAt": "2026-11-27T08:59:56.081Z"}, {"id": "prj_6cd46804-cf09-4679-887b-e5c655644c35", "slug": "organic-food", "title": "Organic Food", "subtitle": "Fresh Produce E-commerce Store", "client": "Organic Food", "category": "E-commerce", "year": "2024", "shortDescription": "A product-led commerce experience for an organics manufacturer.", "challenge": "Direct-to-consumer ordering had to feel simple on mobile while making produce quality and nutrition information easy to trust.", "approach": "Structured the storefront around product photography, short nutrition summaries and a short checkout path, with a mobile-first layout that keeps categories scannable.", "deliverables": ["Storefront UI", "Product templates", "Mobile checkout flow"], "outcome": "", "tags": ["Ecommerce", "UI", "Storefront"], "cover": "assets/projects/organic-food.jpg", "coverAlt": "Organic Food fresh produce e-commerce store homepage", "gallery": [], "services": ["digital-design"], "facts": [], "seoTitle": "Organic Food \u2014 E-commerce Store | Kuldeep Malviya", "seoDescription": "Product-led e-commerce storefront design for an organics manufacturer.", "status": "published", "order": 4, "archived": false, "createdAt": "2026-11-27T08:59:56.081Z", "updatedAt": "2026-11-27T08:59:56.081Z"}, {"id": "prj_898628ce-c44f-42cd-a706-c4cfcf3b3e1b", "slug": "vlare-fashion", "title": "VLAIRE Fashion", "subtitle": "High-Fashion Editorial Lookbook & Brand", "client": "VLAIRE", "category": "Editorial & Brand", "year": "2024", "shortDescription": "A magazine-led storefront where imagery leads the narrative.", "challenge": "A fashion label needed a digital presence that behaved like an editorial spread rather than a standard catalogue.", "approach": "Built an image-first layout with generous pacing, oversized type and restrained navigation so lookbook imagery carries the story while shopping stays reachable.", "deliverables": ["Editorial layout system", "Lookbook templates", "Brand art direction"], "outcome": "", "tags": ["Fashion", "Editorial", "Brand"], "cover": "assets/projects/vlare.jpg", "coverAlt": "VLAIRE Fashion high-fashion editorial lookbook and brand system", "gallery": [], "services": ["creative-direction", "graphic-design"], "facts": [], "seoTitle": "VLAIRE Fashion \u2014 Editorial Lookbook & Brand | Kuldeep Malviya", "seoDescription": "High-fashion editorial lookbook and brand art direction for VLAIRE.", "status": "published", "order": 5, "archived": false, "createdAt": "2026-11-27T08:59:56.081Z", "updatedAt": "2026-11-27T08:59:56.081Z"}, {"id": "prj_3382d01e-3a4b-45f4-bcdd-5bcd9c4d7e99", "slug": "creative-journal", "title": "The Creative Journal", "subtitle": "Editorial Publication Layout System", "client": "The Creative Journal", "category": "Publication", "year": "2024", "shortDescription": "A flexible editorial framework for stories, collections and launches.", "challenge": "A publication needed one layout framework flexible enough for long-form essays, interviews and visual galleries.", "approach": "Defined a modular grid, a small set of article templates and consistent typographic rules so editors can assemble issues without breaking the visual language.", "deliverables": ["Modular grid", "Article templates", "Typographic system"], "outcome": "", "tags": ["Editorial", "Design system", "Publication"], "cover": "assets/projects/creative-journal.jpg", "coverAlt": "The Creative Journal editorial design system and article layout", "gallery": [], "services": ["graphic-design", "creative-direction"], "facts": [], "seoTitle": "The Creative Journal \u2014 Editorial Layout System | Kuldeep Malviya", "seoDescription": "Editorial publication layout system and typographic framework for The Creative Journal.", "status": "published", "order": 6, "archived": false, "createdAt": "2026-11-27T08:59:56.081Z", "updatedAt": "2026-11-27T08:59:56.081Z"}, {"id": "prj_c41608a7-a859-4b8d-b06e-b9449f07c9cd", "slug": "aurix-headphones", "title": "Aurix Headphones", "subtitle": "3D Audio Hardware Visualization & Lighting", "client": "Aurix", "category": "3D Visualization", "year": "2026", "shortDescription": "Material, light and form studies for a personal audio product.", "challenge": "An audio hardware concept needed visuals that communicated material quality before a physical prototype existed.", "approach": "Explored acoustic form, tactile memory-foam ear cushions and anodised aluminium earcups through material and lighting studies, rendering each surface so it reads clearly at product-shot scale.", "deliverables": ["Material and lighting study", "Product renders", "Form exploration"], "outcome": "", "tags": ["3D", "Product render", "Lighting"], "cover": "assets/projects/aurix.jpg", "coverAlt": "Aurix Headphones 3D audio hardware visualization and lighting study", "gallery": [], "services": ["3d-visualization"], "facts": [], "seoTitle": "Aurix Headphones \u2014 3D Product Visualization | Kuldeep Malviya", "seoDescription": "3D audio hardware visualization, material and lighting study for Aurix headphones.", "status": "published", "order": 7, "archived": false, "createdAt": "2026-11-27T08:59:56.081Z", "updatedAt": "2026-11-27T08:59:56.081Z"}], "services": [{"id": "srv_599c1153-4871-4a42-ae43-104d3214ef1c", "slug": "identity-systems", "name": "Identity Systems", "summary": "Logos, typography, colour and guidelines built as one scalable system.", "description": "Brand identity work that starts with positioning and ends with a system your team can actually use. Marks, type scales, colour, layout rules and asset libraries are designed together so every touchpoint feels like the same brand.", "included": ["Logo and mark system", "Typography and colour system", "Brand guidelines", "Asset library and templates"], "idealFor": "Founders and teams launching or repositioning a brand that needs to scale across print and digital.", "process": [{"title": "Discover & audit", "description": "Understand the business, audience and existing visual equity."}, {"title": "Strategy & positioning", "description": "Define the direction and the story the identity has to carry."}, {"title": "Design & exploration", "description": "Explore marks, type and colour as a connected system."}, {"title": "Refinement & systems", "description": "Test the system across real touchpoints and document the rules."}, {"title": "Delivery & handover", "description": "Deliver files, guidelines and a clean handoff."}], "relatedProjects": ["mo-zone-naturals"], "cover": "assets/projects/mo-zone.jpg", "coverAlt": "MO Zone Naturals identity and packaging system", "priceLabel": "Request a quote", "ctaLabel": "Start a project", "ctaHref": "/#contact", "seoTitle": "Brand Identity Systems \u2014 Kuldeep Malviya", "seoDescription": "Identity design, logo systems, typography, colour and brand guidelines by Kuldeep Malviya.", "status": "published", "order": 1, "archived": false, "createdAt": "2026-11-27T08:59:56.081Z", "updatedAt": "2026-11-27T08:59:56.081Z"}, {"id": "srv_5b9aae57-09cb-4a44-b44f-76422f36c3cd", "slug": "digital-design", "name": "Digital Design", "summary": "Websites, product interfaces and responsive design systems.", "description": "Web and interface design built around clarity: structure first, then visual language, then responsive behaviour. Deliverables are documented so development handoff stays predictable.", "included": ["UX structure and flows", "UI design", "Responsive page systems", "Design-to-development handoff"], "idealFor": "Businesses that need a clearer website, product interface or a reusable responsive system.", "process": [{"title": "Audit & structure", "description": "Map content, journeys and the pages that matter most."}, {"title": "Wireframe direction", "description": "Settle hierarchy and layout before visual detail."}, {"title": "Interface design", "description": "Design the visual system and key screens."}, {"title": "Responsive build-out", "description": "Define tablet and mobile behaviour for every component."}, {"title": "Handoff", "description": "Deliver components, states and documentation."}], "relatedProjects": ["terrax-pumps", "organic-food"], "cover": "assets/projects/terrax.jpg", "coverAlt": "TERRAX Pumps industrial web platform layout", "priceLabel": "Request a quote", "ctaLabel": "Start a project", "ctaHref": "/#contact", "seoTitle": "Web & UI/UX Design \u2014 Kuldeep Malviya", "seoDescription": "Responsive website and interface design, UX structure and design systems by Kuldeep Malviya.", "status": "published", "order": 2, "archived": false, "createdAt": "2026-11-27T08:59:56.082Z", "updatedAt": "2026-11-27T08:59:56.082Z"}, {"id": "srv_f8db995e-34fe-4c2c-9549-e1b244859273", "slug": "packaging-print", "name": "Packaging & Print", "summary": "Dielines, label systems and production-ready artwork.", "description": "Packaging and print design prepared properly for production: correct dielines, print-ready artwork, material notes and clear specifications so what ships matches what was designed.", "included": ["Packaging design", "Dielines", "Label systems", "Pre-press and print specification"], "idealFor": "Consumer brands moving from concept to shelf, or teams preparing a print run.", "process": [{"title": "Brief & constraints", "description": "Understand format, material and production limits."}, {"title": "Structure", "description": "Define the dieline, hierarchy and information layout."}, {"title": "Artwork", "description": "Design the final visual treatment across variants."}, {"title": "Pre-press", "description": "Prepare print-ready files and specifications."}, {"title": "Production support", "description": "Review proofs and answer printer queries."}], "relatedProjects": ["mo-zone-naturals"], "cover": "assets/projects/mo-zone.jpg", "coverAlt": "MO Zone Naturals packaging and label system", "priceLabel": "Request a quote", "ctaLabel": "Start a project", "ctaHref": "/#contact", "seoTitle": "Packaging & Print Design \u2014 Kuldeep Malviya", "seoDescription": "Packaging design, dielines, label systems and print-ready artwork by Kuldeep Malviya.", "status": "published", "order": 3, "archived": false, "createdAt": "2026-11-27T08:59:56.082Z", "updatedAt": "2026-11-27T08:59:56.082Z"}, {"id": "srv_fe79bd7e-cb5e-43ad-b43a-0109b1afe3bd", "slug": "3d-visualization", "name": "3D Product Visualization", "summary": "Product worlds, material studies and lighting built for campaigns.", "description": "3D visualisation for products that need to look real before they exist. Models, materials, lighting and camera sets are built as a repeatable scene so campaign imagery stays consistent.", "included": ["3D modelling", "Lighting and materials", "Product renders", "Camera and scene sets"], "idealFor": "Product brands that need campaign or catalogue imagery without a full photo production.", "process": [{"title": "Reference & direction", "description": "Agree the look, materials and shot list."}, {"title": "Blockout", "description": "Model and frame the product before surfacing."}, {"title": "Materials & light", "description": "Build surfaces and lighting that read correctly."}, {"title": "Review renders", "description": "Refine against the agreed shot list."}, {"title": "Final delivery", "description": "Deliver final renders at agreed resolutions."}], "relatedProjects": ["noire", "aurix-headphones"], "cover": "assets/projects/noire.jpg", "coverAlt": "Noir\u00e9 fragrance bottle 3D render with dark lighting", "priceLabel": "Request a quote", "ctaLabel": "Start a project", "ctaHref": "/#contact", "seoTitle": "3D Product Visualization \u2014 Kuldeep Malviya", "seoDescription": "3D product visualisation, materials, lighting and render direction by Kuldeep Malviya.", "status": "published", "order": 4, "archived": false, "createdAt": "2026-11-27T08:59:56.082Z", "updatedAt": "2026-11-27T08:59:56.082Z"}, {"id": "srv_ea1ee71e-0288-4d81-ad3e-22bab4fc56a7", "slug": "creative-direction", "name": "Creative Direction", "summary": "One clear visual language across campaign, brand and product.", "description": "Creative direction that keeps a project coherent: concept, references, art direction and a defined visual language that everyone can work from.", "included": ["Concept development", "Campaign direction", "Visual language", "Creative strategy"], "idealFor": "Projects with multiple contributors that need a single, consistent visual point of view.", "process": [{"title": "Immersion", "description": "Understand the brand, market and ambition."}, {"title": "Concept", "description": "Define the central idea and references."}, {"title": "Direction", "description": "Set art direction for imagery, type and layout."}, {"title": "Guiding production", "description": "Direct execution so the idea survives delivery."}, {"title": "Final review", "description": "Check consistency across every output."}], "relatedProjects": ["vlare-fashion", "creative-journal"], "cover": "assets/projects/vlare.jpg", "coverAlt": "VLAIRE Fashion editorial art direction", "priceLabel": "Request a quote", "ctaLabel": "Start a project", "ctaHref": "/#contact", "seoTitle": "Creative Direction \u2014 Kuldeep Malviya", "seoDescription": "Creative direction, art direction and visual language for brands and campaigns.", "status": "published", "order": 5, "archived": false, "createdAt": "2026-11-27T08:59:56.082Z", "updatedAt": "2026-11-27T08:59:56.082Z"}, {"id": "srv_97a1a96f-e947-416b-a501-4a456537c670", "slug": "graphic-design", "name": "Graphic & Editorial Design", "summary": "Layout systems, publications and day-to-day brand design.", "description": "Graphic design for publications, editorial layouts and brand collateral. The focus is a reusable layout system rather than one-off artwork, so future issues and pages stay consistent.", "included": ["Editorial layout systems", "Publication templates", "Brand collateral", "Typography direction"], "idealFor": "Publishers, studios and brands producing recurring editorial or marketing material.", "process": [{"title": "Content audit", "description": "Review the content types the system must support."}, {"title": "Grid & type", "description": "Set the grid, hierarchy and typographic rules."}, {"title": "Templates", "description": "Build the pages and article patterns."}, {"title": "Production check", "description": "Test with real content and edge cases."}, {"title": "Handover", "description": "Deliver templates and usage notes."}], "relatedProjects": ["creative-journal", "vlare-fashion"], "cover": "assets/projects/creative-journal.jpg", "coverAlt": "The Creative Journal editorial layout system", "priceLabel": "Request a quote", "ctaLabel": "Start a project", "ctaHref": "/#contact", "seoTitle": "Graphic & Editorial Design \u2014 Kuldeep Malviya", "seoDescription": "Editorial layout systems, publication design and graphic design by Kuldeep Malviya.", "status": "published", "order": 6, "archived": false, "createdAt": "2026-11-27T08:59:56.082Z", "updatedAt": "2026-11-27T08:59:56.082Z"}], "reviews": [], "comments": [], "media": [{"id": "med_d0e77468-a2f6-47d6-8e48-f2d3413c1bf2", "filename": "mwz4ncwg-f80521749d680a84.jpg", "url": "/uploads/mwz4ncwg-f80521749d680a84.jpg", "mime": "image/jpeg", "size": 217679, "alt": "", "collection": "", "createdAt": "2026-11-27T15:19:29.298Z", "updatedAt": "2026-11-27T15:19:29.298Z"}, {"id": "med_075dc3fa-51f3-43bb-9d00-d3dd9e4a7167", "filename": "mwz4mg9o-c59766115157e565.png", "url": "/uploads/mwz4mg9o-c59766115157e565.png", "mime": "image/png", "size": 652915, "alt": "", "collection": "", "createdAt": "2026-11-27T15:18:47.005Z", "updatedAt": "2026-11-27T15:18:47.005Z"}], "content": {"hero": {"eyebrow": "Graphic Design Portfolio", "titleLead": "Distinctive", "titleBreak": "by", "titleAccent": "design.", "lede": "Graphic designer creating identities, digital experiences and visual systems.", "primaryCtaLabel": "Explore selected work", "primaryCtaHref": "/#work", "secondaryCtaLabel": "Let''s talk", "secondaryCtaHref": "/#contact", "stats": [{"value": "45+", "label": "Projects delivered"}, {"value": "5+", "label": "Years of experience"}, {"value": "900+", "label": "Design assets created"}]}, "about": {"label": "About", "titleLead": "The person behind the", "titleAccent": "pixels.", "lede": "I''m Kuldeep Malviya, a graphic designer who helps brands look sharp, feel consistent and communicate clearly. I work across brand identity, web design and 3D visualization, turning ideas into thoughtful, high-quality visual experiences.", "quote": "Good design is quiet until it matters. I build systems that stay coherent long after the launch.", "signature": "Kuldeep Malviya", "note": "Graphic designer \u00b7 Udaipur", "based": "Udaipur, Rajasthan", "focus": "Identity & digital", "status": "Available"}, "contact": {"heading": "Have a project in mind?", "copy": "Tell me what you''re building, where it needs to go and what would make it successful.", "email": "kuldeep@malviya.design", "location": "Udaipur, Rajasthan", "responseTime": "Within 48 hours", "availability": "Available for new projects", "note": "Currently booking Q1 \u2014 2026"}, "footer": {"description": "Independent graphic designer creating identities, digital experiences and visual systems.", "location": "Udaipur, Rajasthan", "statementLead": "Distinctive by", "statementAccent": "design.", "statementNote": "Graphic design \u00b7 Digital \u00b7 3D", "copyright": "\u00a9 2026 Kuldeep Malviya \u2014 All rights reserved", "builtNote": "Designed & built in Udaipur, Rajasthan"}, "availabilityBadge": "Available for projects"}, "nav": {"primary": [{"label": "Work", "href": "/#work"}, {"label": "Services", "href": "/#services"}, {"label": "Client reviews", "href": "/reviews"}, {"label": "About", "href": "/#about"}, {"label": "Contact", "href": "/#contact"}], "footer": [{"title": "Navigate", "links": [{"label": "Work", "href": "/#work"}, {"label": "Capabilities", "href": "/#capabilities"}, {"label": "Services", "href": "/#services"}, {"label": "Client reviews", "href": "/reviews"}, {"label": "About", "href": "/#about"}, {"label": "Contact", "href": "/#contact"}]}, {"title": "Elsewhere", "links": [{"label": "Instagram", "href": "https://www.instagram.com/"}, {"label": "Behance", "href": "https://www.behance.net/"}, {"label": "LinkedIn", "href": "https://www.linkedin.com/"}]}, {"title": "Contact", "links": [{"label": "kuldeep@malviya.design", "href": "mailto:kuldeep@malviya.design"}, {"label": "Start a project", "href": "/#contact"}, {"label": "R\u00e9sum\u00e9 / PDF", "href": "/assets/resume.pdf"}]}]}, "seo": {"title": "Kuldeep Malviya \u2014 Graphic Designer \u00b7 Distinctive by design.", "description": "Kuldeep Malviya is an independent graphic designer creating identities, digital experiences and visual systems. Distinctive by design.", "shareImage": "assets/projects/noire.jpg", "canonicalBase": "", "noindex": false}, "activity": [{"id": "log_71e3570f-79ea-4e04-ac02-91db5cbed7e6", "at": "2026-11-27T15:19:29.298Z", "actor": "loharkuldeep2003@gmail.com", "action": "media.uploaded", "entity": "media", "entityId": "med_d0e77468-a2f6-47d6-8e48-f2d3413c1bf2", "meta": "mwz4ncwg-f80521749d680a84.jpg"}, {"id": "log_b4f809ee-94b9-4a68-a3b7-ef611da7ba47", "at": "2026-11-27T15:18:47.005Z", "actor": "loharkuldeep2003@gmail.com", "action": "media.uploaded", "entity": "media", "entityId": "med_075dc3fa-51f3-43bb-9d00-d3dd9e4a7167", "meta": "mwz4mg9o-c59766115157e565.png"}, {"id": "log_db93b021-1de3-4dc2-aaf0-6edeb028349e", "at": "2026-11-27T15:18:15.714Z", "actor": "loharkuldeep2003@gmail.com", "action": "admin.bootstrap", "entity": "admin", "entityId": "adm_a4c503bf-3704-4c72-8c28-c17f51099d72", "meta": ""}], "settings": {"siteUrl": ""}, "tools": [{"id": "tool_figma", "name": "Figma", "category": "UI/UX", "icon": "assets/tools/figma.svg", "order": 1}, {"id": "tool_illustrator", "name": "Adobe Illustrator", "category": "BRAND", "icon": "assets/tools/illustrator.svg", "order": 2}, {"id": "tool_photoshop", "name": "Adobe Photoshop", "category": "BRAND", "icon": "assets/tools/photoshop.svg", "order": 3}, {"id": "tool_after_effects", "name": "After Effects", "category": "3D", "icon": "assets/tools/after-effects.svg", "order": 4}, {"id": "tool_blender", "name": "Blender", "category": "3D", "icon": "assets/tools/blender.svg", "order": 5}, {"id": "tool_cinema_4d", "name": "Cinema 4D", "category": "3D", "icon": "assets/tools/cinema-4d.svg", "order": 6}, {"id": "tool_indesign", "name": "InDesign", "category": "BRAND", "icon": "assets/tools/indesign.svg", "order": 7}, {"id": "tool_lightroom", "name": "Lightroom", "category": "BRAND", "icon": "assets/tools/lightroom.svg", "order": 8}, {"id": "tool_principle", "name": "Principle", "category": "UI/UX", "icon": "assets/tools/principle.svg", "order": 9}, {"id": "tool_spline", "name": "Spline", "category": "3D", "icon": "assets/tools/spline.svg", "order": 10}]}'::jsonb, 1)
ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, revision = 1, updated_at = NOW();
