-- ============================================================================
-- Migration: Phase 1 - Play Store Readiness & Critical DB Fixes
-- Target: eyfbjkuvppmthfzfrdew (Generación Privilegiada App)
-- ============================================================================

-- 1. Add missing key & bpm columns to songs, and key_override to setlist_songs
ALTER TABLE public.songs ADD COLUMN IF NOT EXISTS key TEXT;
ALTER TABLE public.songs ADD COLUMN IF NOT EXISTS bpm TEXT;

ALTER TABLE public.setlist_songs ADD COLUMN IF NOT EXISTS key_override TEXT;

-- 2. Fix duplicate_setlist to copy assigned_to, special_instructions & key_override
CREATE OR REPLACE FUNCTION public.duplicate_setlist(source_id uuid, creator_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  new_id uuid;
  v_group_id uuid;
  v_source_creator uuid;
  v_caller uuid := auth.uid();
BEGIN
  SELECT group_id, created_by INTO v_group_id, v_source_creator
  FROM public.setlists
  WHERE id = source_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Repertorio no encontrado';
  END IF;

  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    IF v_caller IS NULL THEN
      RAISE EXCEPTION 'No autorizado';
    END IF;
    IF v_group_id IS NOT NULL AND NOT public.is_group_member(v_caller, v_group_id) THEN
      RAISE EXCEPTION 'No perteneces al grupo de este repertorio';
    ELSIF v_group_id IS NULL AND v_source_creator IS DISTINCT FROM v_caller THEN
      RAISE EXCEPTION 'No autorizado para duplicar este repertorio';
    END IF;
  END IF;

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
    COALESCE(v_caller, creator_id),
    theme_verse,
    service_director,
    preacher,
    sections_config,
    group_id
  FROM public.setlists
  WHERE id = source_id
  RETURNING id INTO new_id;

  INSERT INTO public.setlist_songs (
    setlist_id,
    song_id,
    position,
    section,
    notes,
    assigned_to,
    special_instructions,
    key_override
  )
  SELECT
    new_id,
    song_id,
    position,
    section,
    notes,
    assigned_to,
    special_instructions,
    key_override
  FROM public.setlist_songs
  WHERE setlist_id = source_id;

  RETURN new_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.duplicate_setlist(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.duplicate_setlist(uuid, uuid) TO authenticated, service_role;

-- 3. Make created_by nullable with ON DELETE SET NULL so delete_user_completely never fails
ALTER TABLE public.setlists ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.setlists
  DROP CONSTRAINT IF EXISTS setlists_created_by_fkey,
  ADD CONSTRAINT setlists_created_by_fkey
    FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.announcements ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.announcements
  DROP CONSTRAINT IF EXISTS announcements_created_by_fkey,
  ADD CONSTRAINT announcements_created_by_fkey
    FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.live_sessions ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.live_sessions
  DROP CONSTRAINT IF EXISTS live_sessions_created_by_fkey,
  ADD CONSTRAINT live_sessions_created_by_fkey
    FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- 4. Add setlist_songs and live_session_participants to supabase_realtime
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'setlist_songs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.setlist_songs;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'live_session_participants'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.live_session_participants;
  END IF;
END $$;

-- 5. Align song-audio bucket limit with UI (50 MB) and enforce folder ownership on uploads
UPDATE storage.buckets
SET file_size_limit = 52428800
WHERE id = 'song-audio';

DROP POLICY IF EXISTS "Authenticated users can upload chat files" ON storage.objects;
CREATE POLICY "Authenticated users can upload chat files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'chat-files'
    AND (SELECT auth.uid())::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Authenticated users can upload song audio" ON storage.objects;
CREATE POLICY "Authenticated users can upload song audio"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'song-audio'
    AND (SELECT auth.uid())::text = (storage.foldername(name))[1]
  );
