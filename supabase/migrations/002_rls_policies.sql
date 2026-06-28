-- ─────────────────────────────────────────
-- Enable RLS on every table
-- ─────────────────────────────────────────
ALTER TABLE public.users              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photos             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photo_subjects     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_notifications ENABLE ROW LEVEL SECURITY;

-- ─────────────────────────────────────────
-- Helper: is the current user a member of a group?
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.is_group_member(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.group_members
    WHERE group_id = p_group_id
      AND user_id  = auth.uid()
  );
$$;

-- ─────────────────────────────────────────
-- users
-- ─────────────────────────────────────────
-- Read own row + rows of members who share a group with you
CREATE POLICY "users_select" ON public.users
  FOR SELECT USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.group_members gm1
      JOIN public.group_members gm2 ON gm1.group_id = gm2.group_id
      WHERE gm1.user_id = auth.uid()
        AND gm2.user_id = users.id
    )
  );

-- Only create your own row
CREATE POLICY "users_insert" ON public.users
  FOR INSERT WITH CHECK (id = auth.uid());

-- Only update your own row
CREATE POLICY "users_update" ON public.users
  FOR UPDATE USING (id = auth.uid());

-- ─────────────────────────────────────────
-- groups
-- ─────────────────────────────────────────
CREATE POLICY "groups_select" ON public.groups
  FOR SELECT USING (public.is_group_member(id));

-- Any authenticated user can create a group, but must set themselves as owner
CREATE POLICY "groups_insert" ON public.groups
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND owner_id = auth.uid()
  );

-- Only the owner can update or delete
CREATE POLICY "groups_update" ON public.groups
  FOR UPDATE USING (owner_id = auth.uid());

CREATE POLICY "groups_delete" ON public.groups
  FOR DELETE USING (owner_id = auth.uid());

-- ─────────────────────────────────────────
-- group_members
-- ─────────────────────────────────────────
-- Members can see other members in the same group
CREATE POLICY "group_members_select" ON public.group_members
  FOR SELECT USING (public.is_group_member(group_id));

-- INSERT is handled by the join-group Edge Function (service role key)
-- so no client INSERT policy is needed here.

-- Users can update their own membership row (e.g. toggle notifications)
-- Owners/admins can update any member's role
CREATE POLICY "group_members_update" ON public.group_members
  FOR UPDATE USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.group_members
      WHERE group_id = group_members.group_id
        AND user_id  = auth.uid()
        AND role IN ('owner', 'admin')
    )
  );

-- Members can leave (delete own row); owners can remove others
CREATE POLICY "group_members_delete" ON public.group_members
  FOR DELETE USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = group_members.group_id
        AND gm.user_id  = auth.uid()
        AND gm.role = 'owner'
    )
  );

-- ─────────────────────────────────────────
-- subjects
-- ─────────────────────────────────────────
CREATE POLICY "subjects_select" ON public.subjects
  FOR SELECT USING (public.is_group_member(group_id));

CREATE POLICY "subjects_insert" ON public.subjects
  FOR INSERT WITH CHECK (public.is_group_member(group_id));

CREATE POLICY "subjects_update" ON public.subjects
  FOR UPDATE USING (
    created_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.group_members
      WHERE group_id = subjects.group_id
        AND user_id  = auth.uid()
        AND role IN ('owner', 'admin')
    )
  );

CREATE POLICY "subjects_delete" ON public.subjects
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.group_members
      WHERE group_id = subjects.group_id
        AND user_id  = auth.uid()
        AND role IN ('owner', 'admin')
    )
  );

-- ─────────────────────────────────────────
-- photos
-- ─────────────────────────────────────────
CREATE POLICY "photos_select" ON public.photos
  FOR SELECT USING (public.is_group_member(group_id));

CREATE POLICY "photos_insert" ON public.photos
  FOR INSERT WITH CHECK (
    public.is_group_member(group_id)
    AND uploader_id = auth.uid()
  );

CREATE POLICY "photos_update" ON public.photos
  FOR UPDATE USING (
    uploader_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.group_members
      WHERE group_id = photos.group_id
        AND user_id  = auth.uid()
        AND role IN ('owner', 'admin')
    )
  );

CREATE POLICY "photos_delete" ON public.photos
  FOR DELETE USING (
    uploader_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.group_members
      WHERE group_id = photos.group_id
        AND user_id  = auth.uid()
        AND role IN ('owner', 'admin')
    )
  );

-- ─────────────────────────────────────────
-- photo_subjects
-- ─────────────────────────────────────────
CREATE POLICY "photo_subjects_select" ON public.photo_subjects
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.photos
      WHERE id = photo_subjects.photo_id
        AND public.is_group_member(photos.group_id)
    )
  );

CREATE POLICY "photo_subjects_insert" ON public.photo_subjects
  FOR INSERT WITH CHECK (
    tagged_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.photos
      WHERE id = photo_subjects.photo_id
        AND public.is_group_member(photos.group_id)
    )
  );

CREATE POLICY "photo_subjects_delete" ON public.photo_subjects
  FOR DELETE USING (
    tagged_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.photos p
      WHERE p.id = photo_subjects.photo_id
        AND p.uploader_id = auth.uid()
    )
  );

-- ─────────────────────────────────────────
-- reactions
-- ─────────────────────────────────────────
CREATE POLICY "reactions_select" ON public.reactions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.photos
      WHERE id = reactions.photo_id
        AND public.is_group_member(photos.group_id)
    )
  );

CREATE POLICY "reactions_insert" ON public.reactions
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.photos
      WHERE id = reactions.photo_id
        AND public.is_group_member(photos.group_id)
    )
  );

CREATE POLICY "reactions_delete" ON public.reactions
  FOR DELETE USING (user_id = auth.uid());

-- ─────────────────────────────────────────
-- comments
-- ─────────────────────────────────────────
CREATE POLICY "comments_select" ON public.comments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.photos
      WHERE id = comments.photo_id
        AND public.is_group_member(photos.group_id)
    )
  );

CREATE POLICY "comments_insert" ON public.comments
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.photos
      WHERE id = comments.photo_id
        AND public.is_group_member(photos.group_id)
    )
  );

CREATE POLICY "comments_update" ON public.comments
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "comments_delete" ON public.comments
  FOR DELETE USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.photos p
      JOIN public.group_members gm ON gm.group_id = p.group_id
      WHERE p.id = comments.photo_id
        AND gm.user_id = auth.uid()
        AND gm.role IN ('owner', 'admin')
    )
  );

-- ─────────────────────────────────────────
-- push_notifications  (service role only for write)
-- ─────────────────────────────────────────
CREATE POLICY "push_notifications_select" ON public.push_notifications
  FOR SELECT USING (recipient_id = auth.uid());

-- No INSERT/UPDATE policy from clients — Edge Function uses service role key
