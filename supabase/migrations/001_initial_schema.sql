-- Enable pgvector for future face recognition
CREATE EXTENSION IF NOT EXISTS vector;

-- ─────────────────────────────────────────
-- users (extends Supabase Auth)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.users (
  id               uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone_number     text NOT NULL UNIQUE,
  display_name     text NOT NULL,
  avatar_url       text,
  expo_push_token  text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- ─────────────────────────────────────────
-- groups
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.groups (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  invite_code  text NOT NULL UNIQUE,
  owner_id     uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ─────────────────────────────────────────
-- group_members
-- ─────────────────────────────────────────
CREATE TYPE public.member_role AS ENUM ('owner', 'admin', 'member', 'viewer');

CREATE TABLE IF NOT EXISTS public.group_members (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id               uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id                uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role                   public.member_role NOT NULL DEFAULT 'member',
  notifications_enabled  boolean NOT NULL DEFAULT true,
  joined_at              timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id)
);

-- ─────────────────────────────────────────
-- subjects (children registered in a group)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.subjects (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id      uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  name          text NOT NULL,
  date_of_birth date,
  avatar_url    text,
  created_by    uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  embedding     vector(512),          -- populated in v1 face recognition
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- ─────────────────────────────────────────
-- photos
-- ─────────────────────────────────────────
CREATE TYPE public.media_type AS ENUM ('photo', 'video');
CREATE TYPE public.photo_status AS ENUM ('uploaded', 'processing', 'ready', 'failed');

CREATE TABLE IF NOT EXISTS public.photos (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id         uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  uploader_id      uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  original_hash    text,                            -- sha256, used to prevent duplicates
  file_url         text NOT NULL,                   -- R2 public URL (thumb)
  thumb_url        text NOT NULL,
  media_type       public.media_type NOT NULL,
  duration_sec     integer,                         -- videos only
  mime_type        text NOT NULL,
  file_size_bytes  bigint NOT NULL,
  width_px         integer,
  height_px        integer,
  taken_at         timestamptz,                     -- EXIF date if available
  status           public.photo_status NOT NULL DEFAULT 'ready',
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS photos_group_created_idx ON public.photos (group_id, created_at DESC);

-- ─────────────────────────────────────────
-- photo_subjects  (manual tags in MVP)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.photo_subjects (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id          uuid NOT NULL REFERENCES public.photos(id) ON DELETE CASCADE,
  subject_id        uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  confidence_score  real NOT NULL DEFAULT 1.0,     -- 1.0 = manual tag
  tagged_by         uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  tagged_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (photo_id, subject_id)
);

CREATE INDEX IF NOT EXISTS photo_subjects_photo_idx ON public.photo_subjects (photo_id);
CREATE INDEX IF NOT EXISTS photo_subjects_subject_idx ON public.photo_subjects (subject_id);

-- ─────────────────────────────────────────
-- reactions
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.reactions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id   uuid NOT NULL REFERENCES public.photos(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  emoji      text NOT NULL CHECK (emoji IN ('❤️', '😍', '😂', '🥹')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (photo_id, user_id, emoji)
);

CREATE INDEX IF NOT EXISTS reactions_photo_idx ON public.reactions (photo_id);

-- ─────────────────────────────────────────
-- comments
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.comments (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id   uuid NOT NULL REFERENCES public.photos(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  body       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS comments_photo_idx ON public.comments (photo_id);

-- ─────────────────────────────────────────
-- push_notifications  (audit log)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.push_notifications (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id     uuid NOT NULL REFERENCES public.photos(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status       text NOT NULL CHECK (status IN ('sent', 'failed')),
  sent_at      timestamptz NOT NULL DEFAULT now()
);

-- Auto-update updated_at columns
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER photos_updated_at
  BEFORE UPDATE ON public.photos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER comments_updated_at
  BEFORE UPDATE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
