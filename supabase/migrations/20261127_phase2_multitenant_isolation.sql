-- Migration: Phase 2 - Multi-Tenant Isolation & Core Bug Fixes
-- Target: eyfbjkuvppmthfzfrdew (Postgres 17)

-- 1. FIX duplicate_setlist FUNCTION (preserve group_id)
CREATE OR REPLACE FUNCTION public.duplicate_setlist(source_id uuid, creator_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_id uuid;
BEGIN
  -- 1. Insertar el nuevo repertorio basado en el anterior, preservando group_id
  INSERT INTO public.setlists (
    title,
    description,
    service_date,
    status,
    created_by,
    theme_verse,
    service_director,
    preacher,
    sections_config,
    group_id
  )
  SELECT 
    title || ' (Copia)',
    description,
    CURRENT_DATE,
    'draft',
    creator_id,
    theme_verse,
    service_director,
    preacher,
    sections_config,
    group_id
  FROM public.setlists
  WHERE id = source_id
  RETURNING id INTO new_id;

  -- 2. Duplicar las canciones asociadas
  INSERT INTO public.setlist_songs (
    setlist_id,
    song_id,
    position,
    section,
    notes,
    key_override
  )
  SELECT 
    new_id,
    song_id,
    position,
    section,
    notes,
    key_override
  FROM public.setlist_songs
  WHERE setlist_id = source_id;

  RETURN new_id;
END;
$$;

-- 2. HARDEN RLS ON SONGS TABLE
DROP POLICY IF EXISTS "Authenticated users can create songs" ON public.songs;
DROP POLICY IF EXISTS "Users can update own songs or leaders" ON public.songs;
DROP POLICY IF EXISTS "Users can delete own songs or leaders" ON public.songs;

CREATE POLICY "Authenticated users can create songs"
ON public.songs
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = created_by 
  AND (group_id IS NULL OR is_group_member(auth.uid(), group_id))
);

CREATE POLICY "Users can update own songs or group admins"
ON public.songs
FOR UPDATE
TO authenticated
USING (
  created_by = auth.uid() 
  OR (group_id IS NOT NULL AND is_group_admin(auth.uid(), group_id))
  OR has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Users can delete own songs or group admins"
ON public.songs
FOR DELETE
TO authenticated
USING (
  created_by = auth.uid() 
  OR (group_id IS NOT NULL AND is_group_admin(auth.uid(), group_id))
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- 3. HARDEN RLS ON SETLISTS TABLE
DROP POLICY IF EXISTS "Users can create setlists" ON public.setlists;
DROP POLICY IF EXISTS "Leaders can update setlists" ON public.setlists;
DROP POLICY IF EXISTS "Allowed roles can delete setlists" ON public.setlists;

CREATE POLICY "Users can create setlists"
ON public.setlists
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = created_by 
  AND (group_id IS NULL OR is_group_member(auth.uid(), group_id))
);

CREATE POLICY "Users can update own setlists or group admins"
ON public.setlists
FOR UPDATE
TO authenticated
USING (
  created_by = auth.uid() 
  OR (group_id IS NOT NULL AND is_group_admin(auth.uid(), group_id))
  OR has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Users can delete own setlists or group admins"
ON public.setlists
FOR DELETE
TO authenticated
USING (
  created_by = auth.uid() 
  OR (group_id IS NOT NULL AND is_group_admin(auth.uid(), group_id))
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- 4. HARDEN RLS ON SETLIST_SONGS TABLE
DROP POLICY IF EXISTS "Setlist songs viewable by authenticated users" ON public.setlist_songs;
DROP POLICY IF EXISTS "Users can insert setlist songs" ON public.setlist_songs;
DROP POLICY IF EXISTS "Users can update setlist songs" ON public.setlist_songs;
DROP POLICY IF EXISTS "Users can delete setlist songs" ON public.setlist_songs;

CREATE POLICY "Setlist songs viewable by group members or active session"
ON public.setlist_songs
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.setlists s
    WHERE s.id = setlist_songs.setlist_id
      AND (s.group_id IS NULL OR is_group_member(auth.uid(), s.group_id) OR EXISTS (
        SELECT 1 FROM public.live_sessions ls WHERE ls.setlist_id = s.id AND ls.is_active = true
      ))
  )
);

CREATE POLICY "Users can insert setlist songs"
ON public.setlist_songs
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.setlists s
    WHERE s.id = setlist_songs.setlist_id
      AND (s.created_by = auth.uid() OR (s.group_id IS NOT NULL AND is_group_admin(auth.uid(), s.group_id)) OR has_role(auth.uid(), 'admin'::app_role))
  )
);

CREATE POLICY "Users can update setlist songs"
ON public.setlist_songs
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.setlists s
    WHERE s.id = setlist_songs.setlist_id
      AND (s.created_by = auth.uid() OR (s.group_id IS NOT NULL AND is_group_admin(auth.uid(), s.group_id)) OR has_role(auth.uid(), 'admin'::app_role))
  )
);

CREATE POLICY "Users can delete setlist songs"
ON public.setlist_songs
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.setlists s
    WHERE s.id = setlist_songs.setlist_id
      AND (s.created_by = auth.uid() OR (s.group_id IS NOT NULL AND is_group_admin(auth.uid(), s.group_id)) OR has_role(auth.uid(), 'admin'::app_role))
  )
);

-- 5. HARDEN RLS ON EVENTS TABLE
DROP POLICY IF EXISTS "Authenticated users can create events" ON public.events;
DROP POLICY IF EXISTS "Users can update own events or admins" ON public.events;
DROP POLICY IF EXISTS "Users can delete own events or admins" ON public.events;

CREATE POLICY "Authenticated users can create events"
ON public.events
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = created_by 
  AND (group_id IS NULL OR is_group_member(auth.uid(), group_id))
);

CREATE POLICY "Users can update own events or group admins"
ON public.events
FOR UPDATE
TO authenticated
USING (
  created_by = auth.uid() 
  OR (group_id IS NOT NULL AND is_group_admin(auth.uid(), group_id))
  OR has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Users can delete own events or group admins"
ON public.events
FOR DELETE
TO authenticated
USING (
  created_by = auth.uid() 
  OR (group_id IS NOT NULL AND is_group_admin(auth.uid(), group_id))
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- 6. HARDEN RLS ON SERVICE REPORTS, PARTICIPANTS & SONGS
DROP POLICY IF EXISTS "Authenticated users can view service reports" ON public.service_reports;
DROP POLICY IF EXISTS "Leaders can insert service reports" ON public.service_reports;
DROP POLICY IF EXISTS "Leaders can update service reports" ON public.service_reports;
DROP POLICY IF EXISTS "Leaders can delete service reports" ON public.service_reports;

CREATE POLICY "View service reports by group members"
ON public.service_reports
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.setlists s
    WHERE s.id = service_reports.setlist_id
      AND (s.group_id IS NULL OR is_group_member(auth.uid(), s.group_id))
  )
);

CREATE POLICY "Insert service reports by group members"
ON public.service_reports
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = finalized_by
  AND EXISTS (
    SELECT 1 FROM public.setlists s
    WHERE s.id = service_reports.setlist_id
      AND (s.group_id IS NULL OR is_group_member(auth.uid(), s.group_id))
  )
);

CREATE POLICY "Update service reports by creator or group admin"
ON public.service_reports
FOR UPDATE
TO authenticated
USING (
  auth.uid() = finalized_by
  OR EXISTS (
    SELECT 1 FROM public.setlists s
    WHERE s.id = service_reports.setlist_id
      AND ((s.group_id IS NOT NULL AND is_group_admin(auth.uid(), s.group_id)) OR has_role(auth.uid(), 'admin'::app_role))
  )
);

CREATE POLICY "Delete service reports by creator or group admin"
ON public.service_reports
FOR DELETE
TO authenticated
USING (
  auth.uid() = finalized_by
  OR EXISTS (
    SELECT 1 FROM public.setlists s
    WHERE s.id = service_reports.setlist_id
      AND ((s.group_id IS NOT NULL AND is_group_admin(auth.uid(), s.group_id)) OR has_role(auth.uid(), 'admin'::app_role))
  )
);

DROP POLICY IF EXISTS "Authenticated users can view participants" ON public.service_participants;
DROP POLICY IF EXISTS "Leaders can insert participants" ON public.service_participants;
DROP POLICY IF EXISTS "Leaders can delete participants" ON public.service_participants;

CREATE POLICY "View service participants by group members"
ON public.service_participants
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.service_reports sr
    JOIN public.setlists s ON s.id = sr.setlist_id
    WHERE sr.id = service_participants.service_report_id
      AND (s.group_id IS NULL OR is_group_member(auth.uid(), s.group_id))
  )
);

CREATE POLICY "Manage service participants by service leader or group admin"
ON public.service_participants
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.service_reports sr
    JOIN public.setlists s ON s.id = sr.setlist_id
    WHERE sr.id = service_participants.service_report_id
      AND (sr.finalized_by = auth.uid() OR (s.group_id IS NOT NULL AND is_group_admin(auth.uid(), s.group_id)) OR has_role(auth.uid(), 'admin'::app_role))
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.service_reports sr
    JOIN public.setlists s ON s.id = sr.setlist_id
    WHERE sr.id = service_participants.service_report_id
      AND (sr.finalized_by = auth.uid() OR (s.group_id IS NOT NULL AND is_group_admin(auth.uid(), s.group_id)) OR has_role(auth.uid(), 'admin'::app_role))
  )
);

DROP POLICY IF EXISTS "Authenticated users can view service songs" ON public.service_songs;
DROP POLICY IF EXISTS "Leaders can insert service songs" ON public.service_songs;
DROP POLICY IF EXISTS "Leaders can delete service songs" ON public.service_songs;

CREATE POLICY "View service songs by group members"
ON public.service_songs
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.service_reports sr
    JOIN public.setlists s ON s.id = sr.setlist_id
    WHERE sr.id = service_songs.service_report_id
      AND (s.group_id IS NULL OR is_group_member(auth.uid(), s.group_id))
  )
);

CREATE POLICY "Manage service songs by service leader or group admin"
ON public.service_songs
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.service_reports sr
    JOIN public.setlists s ON s.id = sr.setlist_id
    WHERE sr.id = service_songs.service_report_id
      AND (sr.finalized_by = auth.uid() OR (s.group_id IS NOT NULL AND is_group_admin(auth.uid(), s.group_id)) OR has_role(auth.uid(), 'admin'::app_role))
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.service_reports sr
    JOIN public.setlists s ON s.id = sr.setlist_id
    WHERE sr.id = service_songs.service_report_id
      AND (sr.finalized_by = auth.uid() OR (s.group_id IS NOT NULL AND is_group_admin(auth.uid(), s.group_id)) OR has_role(auth.uid(), 'admin'::app_role))
  )
);

-- 7. HARDEN STORAGE RLS FOR group-logos
DROP POLICY IF EXISTS "Authenticated users can upload group logos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update group logos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete group logos" ON storage.objects;

CREATE POLICY "Group admins can upload group logos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'group-logos'
  AND (
    is_group_admin(auth.uid(), ((storage.foldername(name))[1])::uuid)
    OR has_role(auth.uid(), 'admin'::app_role)
  )
);

CREATE POLICY "Group admins can update group logos"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'group-logos'
  AND (
    is_group_admin(auth.uid(), ((storage.foldername(name))[1])::uuid)
    OR has_role(auth.uid(), 'admin'::app_role)
  )
);

CREATE POLICY "Group admins can delete group logos"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'group-logos'
  AND (
    is_group_admin(auth.uid(), ((storage.foldername(name))[1])::uuid)
    OR has_role(auth.uid(), 'admin'::app_role)
  )
);
