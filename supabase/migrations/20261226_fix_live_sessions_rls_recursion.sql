-- ============================================================================
-- Migration: Fix infinite recursion in RLS between setlists and live_sessions
-- ============================================================================

-- Helper 1: check if a setlist has an active live session without triggering live_sessions RLS
CREATE OR REPLACE FUNCTION public.has_active_live_session(p_setlist_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.live_sessions
    WHERE setlist_id = p_setlist_id
      AND is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.has_active_live_session(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_active_live_session(uuid) TO anon, authenticated, service_role;

-- Helper 2: check if a music_group has an active live session without triggering setlists/live_sessions RLS
CREATE OR REPLACE FUNCTION public.has_active_group_live_session(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.live_sessions ls
    JOIN public.setlists s ON s.id = ls.setlist_id
    WHERE s.group_id = p_group_id
      AND ls.is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.has_active_group_live_session(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_active_group_live_session(uuid) TO anon, authenticated, service_role;

-- Update setlists SELECT policy to break recursion with live_sessions
DROP POLICY IF EXISTS "Setlists viewable by group members or active session" ON public.setlists;
CREATE POLICY "Setlists viewable by group members or active session"
  ON public.setlists FOR SELECT
  TO public
  USING (
    (group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), group_id))
    OR (group_id IS NULL AND created_by = (SELECT auth.uid()))
    OR public.has_active_live_session(id)
  );

-- Update music_groups SELECT policy to use helper
DROP POLICY IF EXISTS "Music groups viewable by public or members" ON public.music_groups;
CREATE POLICY "Music groups viewable by public or members"
  ON public.music_groups FOR SELECT
  TO public
  USING (
    is_public = true
    OR public.is_group_member((SELECT auth.uid()), id)
    OR public.has_active_group_live_session(id)
  );
