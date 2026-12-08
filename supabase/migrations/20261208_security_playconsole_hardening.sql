-- ============================================================================
-- Migration: Security, Multi-Tenant Isolation, Performance & Play Console Readiness
-- Target: eyfbjkuvppmthfzfrdew (Generación Privilegiada App)
-- ============================================================================

-- 1. Missing table: theory_completions (from 20260801_theory_progress.sql)
CREATE TABLE IF NOT EXISTS public.theory_completions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  resource_id UUID REFERENCES public.theory_resources(id) ON DELETE CASCADE NOT NULL,
  completed_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(user_id, resource_id)
);

ALTER TABLE public.theory_completions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own completions" ON public.theory_completions;
DROP POLICY IF EXISTS "Users can insert their own completions" ON public.theory_completions;
DROP POLICY IF EXISTS "Users can delete their own completions" ON public.theory_completions;

CREATE POLICY "Users can view their own completions"
  ON public.theory_completions FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can insert their own completions"
  ON public.theory_completions FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can delete their own completions"
  ON public.theory_completions FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE INDEX IF NOT EXISTS idx_theory_completions_user_resource
  ON public.theory_completions(user_id, resource_id);

CREATE INDEX IF NOT EXISTS idx_theory_completions_resource_id
  ON public.theory_completions(resource_id);

-- 2. Public Web Account Deletion Requests table (Google Play Compliance)
CREATE TABLE IF NOT EXISTS public.account_deletion_requests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can submit deletion request" ON public.account_deletion_requests;
DROP POLICY IF EXISTS "Admins can manage deletion requests" ON public.account_deletion_requests;

CREATE POLICY "Anyone can submit deletion request"
  ON public.account_deletion_requests FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    length(trim(email)) BETWEEN 5 AND 254
    AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  );

CREATE POLICY "Admins can view deletion requests"
  ON public.account_deletion_requests FOR SELECT
  TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Admins can update deletion requests"
  ON public.account_deletion_requests FOR UPDATE
  TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Admins can delete deletion requests"
  ON public.account_deletion_requests FOR DELETE
  TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

-- 3. Fix group_members privilege escalation (CRITICAL)
DROP POLICY IF EXISTS "Users can request to join" ON public.group_members;
CREATE POLICY "Users can request to join"
  ON public.group_members FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      (SELECT auth.uid()) = user_id
      AND role = 'miembro'
      AND status = 'pending'
    )
    OR
    (
      (SELECT auth.uid()) = user_id
      AND role = 'admin'
      AND status = 'approved'
      AND EXISTS (
        SELECT 1 FROM public.music_groups mg
        WHERE mg.id = group_members.group_id
          AND mg.created_by = (SELECT auth.uid())
      )
    )
    OR public.is_group_admin((SELECT auth.uid()), group_id)
  );

DROP POLICY IF EXISTS "Group admin can manage members" ON public.group_members;
CREATE POLICY "Group admin can manage members"
  ON public.group_members FOR UPDATE
  TO authenticated
  USING (public.is_group_admin((SELECT auth.uid()), group_id))
  WITH CHECK (public.is_group_admin((SELECT auth.uid()), group_id));

-- 4. Protect billing & AI quota columns on music_groups + profiles.role (CRITICAL)
CREATE OR REPLACE FUNCTION public.protect_music_group_billing_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    IF NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
      OR NEW.subscription_plan IS DISTINCT FROM OLD.subscription_plan
      OR NEW.subscription_ends_at IS DISTINCT FROM OLD.subscription_ends_at
      OR NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at
      OR NEW.ai_requests_today IS DISTINCT FROM OLD.ai_requests_today
      OR NEW.ai_requests_reset_at IS DISTINCT FROM OLD.ai_requests_reset_at THEN
      RAISE EXCEPTION 'No está permitido modificar columnas de facturación o cuota desde el cliente.';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS tr_protect_music_group_billing ON public.music_groups;
CREATE TRIGGER tr_protect_music_group_billing
  BEFORE UPDATE ON public.music_groups
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_music_group_billing_columns();

REVOKE ALL ON FUNCTION public.protect_music_group_billing_columns() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.protect_profile_role_column()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      NEW.role := OLD.role;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS tr_protect_profile_role ON public.profiles;
CREATE TRIGGER tr_protect_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_role_column();

REVOKE ALL ON FUNCTION public.protect_profile_role_column() FROM PUBLIC, anon, authenticated;

-- 5. Idempotency & FK Indexes on group_payments and missing FKs
CREATE UNIQUE INDEX IF NOT EXISTS idx_group_payments_payment_id_unique
  ON public.group_payments (payment_id)
  WHERE payment_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_group_payments_group_id ON public.group_payments (group_id);
CREATE INDEX IF NOT EXISTS idx_group_payments_user_id ON public.group_payments (user_id);
CREATE INDEX IF NOT EXISTS idx_group_join_requests_user_id ON public.group_join_requests (user_id);
CREATE INDEX IF NOT EXISTS idx_group_join_requests_reviewed_by ON public.group_join_requests (reviewed_by);
CREATE INDEX IF NOT EXISTS idx_music_groups_created_by ON public.music_groups (created_by);
CREATE INDEX IF NOT EXISTS idx_theory_resources_created_by ON public.theory_resources (created_by);

DROP POLICY IF EXISTS "Group members can view group payments" ON public.group_payments;
CREATE POLICY "Group members can view group payments"
  ON public.group_payments FOR SELECT
  TO authenticated
  USING (public.is_group_member((SELECT auth.uid()), group_id));

-- 6. Fix push_subscriptions upsert (missing UPDATE policy)
DROP POLICY IF EXISTS "Users can update own subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can update own subscriptions"
  ON public.push_subscriptions FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- 7. Fix duplicate_setlist authorization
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
$function$;

-- 8. Fix cross-tenant Push Notification triggers & UTF-8 encoding
CREATE OR REPLACE FUNCTION public.notify_on_new_forum_post()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  service_key TEXT;
  project_url TEXT := 'https://eyfbjkuvppmthfzfrdew.supabase.co';
  v_targets UUID[];
BEGIN
  IF NEW.group_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT ARRAY_AGG(user_id) INTO v_targets
  FROM public.group_members
  WHERE group_id = NEW.group_id
    AND status = 'approved'
    AND user_id <> NEW.author_id;

  IF v_targets IS NULL OR array_length(v_targets, 1) IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT decrypted_secret INTO service_key
  FROM vault.decrypted_secrets
  WHERE name = 'service_role_key'
  LIMIT 1;

  IF service_key IS NOT NULL THEN
    PERFORM net.http_post(
      url := project_url || '/functions/v1/send-push-notification',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || service_key
      ),
      body := jsonb_build_object(
        'type', 'forum_post',
        'title', '💬 Nuevo mensaje en el foro',
        'body', left(COALESCE(NEW.content, ''), 140),
        'url', '/foro',
        'targetUserIds', v_targets
      )
    );
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_on_new_song()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  service_key TEXT;
  project_url TEXT := 'https://eyfbjkuvppmthfzfrdew.supabase.co';
  v_targets UUID[];
BEGIN
  IF NEW.group_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT ARRAY_AGG(user_id) INTO v_targets
  FROM public.group_members
  WHERE group_id = NEW.group_id
    AND status = 'approved'
    AND (NEW.created_by IS NULL OR user_id <> NEW.created_by);

  IF v_targets IS NULL OR array_length(v_targets, 1) IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT decrypted_secret INTO service_key
  FROM vault.decrypted_secrets
  WHERE name = 'service_role_key'
  LIMIT 1;

  IF service_key IS NOT NULL THEN
    PERFORM net.http_post(
      url := project_url || '/functions/v1/send-push-notification',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || service_key
      ),
      body := jsonb_build_object(
        'type', 'new_song',
        'title', '🎵 Nueva canción agregada',
        'body', NEW.title || ' - ' || COALESCE(NEW.author, 'Sin autor'),
        'url', '/canciones',
        'targetUserIds', v_targets
      )
    );
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_on_stats_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  service_key TEXT;
  project_url TEXT := 'https://eyfbjkuvppmthfzfrdew.supabase.co';
  v_group_id UUID;
  v_targets UUID[];
BEGIN
  SELECT group_id INTO v_group_id
  FROM public.setlists
  WHERE id = NEW.setlist_id;

  IF v_group_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT ARRAY_AGG(user_id) INTO v_targets
  FROM public.group_members
  WHERE group_id = v_group_id
    AND status = 'approved'
    AND (NEW.finalized_by IS NULL OR user_id <> NEW.finalized_by);

  IF v_targets IS NULL OR array_length(v_targets, 1) IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT decrypted_secret INTO service_key
  FROM vault.decrypted_secrets
  WHERE name = 'service_role_key'
  LIMIT 1;

  IF service_key IS NOT NULL THEN
    PERFORM net.http_post(
      url := project_url || '/functions/v1/send-push-notification',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || service_key
      ),
      body := jsonb_build_object(
        'type', 'announcement',
        'title', '📊 Estadísticas actualizadas',
        'body', 'Se ha generado un nuevo reporte del servicio de hoy.',
        'url', '/estadisticas',
        'targetUserIds', v_targets
      )
    );
  END IF;

  RETURN NEW;
END;
$function$;

-- 9. Fix FK delete rules & delete_user_completely (Google Play Compliance)
ALTER TABLE public.events
  DROP CONSTRAINT IF EXISTS events_created_by_fkey,
  ADD CONSTRAINT events_created_by_fkey
    FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.group_join_requests
  DROP CONSTRAINT IF EXISTS group_join_requests_reviewed_by_fkey,
  ADD CONSTRAINT group_join_requests_reviewed_by_fkey
    FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.live_session_participants
  DROP CONSTRAINT IF EXISTS live_session_participants_user_id_fkey,
  ADD CONSTRAINT live_session_participants_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE public.music_groups ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.music_groups
  DROP CONSTRAINT IF EXISTS music_groups_created_by_fkey,
  ADD CONSTRAINT music_groups_created_by_fkey
    FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.service_feedback
  DROP CONSTRAINT IF EXISTS service_feedback_user_id_fkey,
  ADD CONSTRAINT service_feedback_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE public.service_participants
  DROP CONSTRAINT IF EXISTS service_participants_user_id_fkey,
  ADD CONSTRAINT service_participants_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.service_ratings
  DROP CONSTRAINT IF EXISTS service_ratings_user_id_fkey,
  ADD CONSTRAINT service_ratings_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.service_reports ALTER COLUMN finalized_by DROP NOT NULL;
ALTER TABLE public.service_reports
  DROP CONSTRAINT IF EXISTS service_reports_finalized_by_fkey,
  ADD CONSTRAINT service_reports_finalized_by_fkey
    FOREIGN KEY (finalized_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.songs
  DROP CONSTRAINT IF EXISTS songs_created_by_fkey,
  ADD CONSTRAINT songs_created_by_fkey
    FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.delete_user_completely(user_id_to_delete uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  IF (SELECT auth.uid()) != user_id_to_delete AND NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'No tienes permisos para eliminar a otros usuarios.';
  END IF;

  DELETE FROM public.push_subscriptions WHERE user_id = user_id_to_delete;
  DELETE FROM public.favorite_songs WHERE user_id = user_id_to_delete;
  DELETE FROM public.song_comments WHERE user_id = user_id_to_delete;
  DELETE FROM public.theory_favorites WHERE user_id = user_id_to_delete;
  DELETE FROM public.theory_completions WHERE user_id = user_id_to_delete;
  DELETE FROM public.live_session_participants WHERE user_id = user_id_to_delete;
  DELETE FROM public.service_feedback WHERE user_id = user_id_to_delete;
  DELETE FROM public.service_ratings WHERE user_id = user_id_to_delete;
  DELETE FROM public.group_join_requests WHERE user_id = user_id_to_delete;
  DELETE FROM public.group_members WHERE user_id = user_id_to_delete;
  DELETE FROM public.setlist_participants WHERE user_id = user_id_to_delete;
  DELETE FROM public.user_roles WHERE user_id = user_id_to_delete;
  DELETE FROM public.profiles WHERE id = user_id_to_delete;
  DELETE FROM auth.users WHERE id = user_id_to_delete;
END;
$function$;

-- 10. Multi-Tenant RLS Isolation & Performance Optimization ((SELECT auth.uid()))

-- announcements
DROP POLICY IF EXISTS "Announcements viewable by authenticated users" ON public.announcements;
DROP POLICY IF EXISTS "Admins can create announcements" ON public.announcements;
DROP POLICY IF EXISTS "Admins can update own announcements" ON public.announcements;
DROP POLICY IF EXISTS "Admins can delete own announcements" ON public.announcements;

CREATE POLICY "Announcements viewable by group members"
  ON public.announcements FOR SELECT
  TO authenticated
  USING (
    (group_id IS NULL AND is_active = true)
    OR (group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), group_id))
  );

CREATE POLICY "Group admins can create announcements"
  ON public.announcements FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = created_by
    AND (
      (group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), group_id))
      OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    )
  );

CREATE POLICY "Group admins can update announcements"
  ON public.announcements FOR UPDATE
  TO authenticated
  USING (
    (SELECT auth.uid()) = created_by
    OR (group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), group_id))
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  )
  WITH CHECK (
    (SELECT auth.uid()) = created_by
    OR (group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), group_id))
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );

CREATE POLICY "Group admins can delete announcements"
  ON public.announcements FOR DELETE
  TO authenticated
  USING (
    (SELECT auth.uid()) = created_by
    OR (group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), group_id))
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );

-- notification_logs
DROP POLICY IF EXISTS "Notification logs viewable by authenticated users" ON public.notification_logs;
CREATE POLICY "Notification logs viewable by admins"
  ON public.notification_logs FOR SELECT
  TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

-- chat_messages
DROP POLICY IF EXISTS "Chat messages viewable by group members" ON public.chat_messages;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.chat_messages;
DROP POLICY IF EXISTS "Enable update for message authors" ON public.chat_messages;
DROP POLICY IF EXISTS "Enable delete for message authors" ON public.chat_messages;

CREATE POLICY "Chat messages viewable by group members"
  ON public.chat_messages FOR SELECT
  TO authenticated
  USING (
    (group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), group_id))
    OR (group_id IS NULL AND (SELECT auth.uid()) = author_id)
  );

CREATE POLICY "Group members can insert chat messages"
  ON public.chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = author_id
    AND group_id IS NOT NULL
    AND public.is_group_member((SELECT auth.uid()), group_id)
  );

CREATE POLICY "Enable update for message authors"
  ON public.chat_messages FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = author_id)
  WITH CHECK ((SELECT auth.uid()) = author_id);

CREATE POLICY "Enable delete for message authors"
  ON public.chat_messages FOR DELETE
  TO authenticated
  USING (
    (SELECT auth.uid()) = author_id
    OR (group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), group_id))
  );

-- forum_posts
DROP POLICY IF EXISTS "Forum posts viewable by group members" ON public.forum_posts;
DROP POLICY IF EXISTS "Authenticated users can create posts" ON public.forum_posts;
DROP POLICY IF EXISTS "Users can update own posts" ON public.forum_posts;
DROP POLICY IF EXISTS "Users can delete own posts" ON public.forum_posts;

CREATE POLICY "Forum posts viewable by group members"
  ON public.forum_posts FOR SELECT
  TO authenticated
  USING (
    (group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), group_id))
    OR (group_id IS NULL AND (SELECT auth.uid()) = author_id)
  );

CREATE POLICY "Group members can create posts"
  ON public.forum_posts FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = author_id
    AND group_id IS NOT NULL
    AND public.is_group_member((SELECT auth.uid()), group_id)
  );

CREATE POLICY "Users can update own posts"
  ON public.forum_posts FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = author_id)
  WITH CHECK ((SELECT auth.uid()) = author_id);

CREATE POLICY "Users can delete own posts"
  ON public.forum_posts FOR DELETE
  TO authenticated
  USING (
    (SELECT auth.uid()) = author_id
    OR (group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), group_id))
  );

-- forum_replies & forum_likes
DROP POLICY IF EXISTS "Replies are viewable by authenticated users" ON public.forum_replies;
DROP POLICY IF EXISTS "Authenticated users can create replies" ON public.forum_replies;
CREATE POLICY "Replies viewable by group members"
  ON public.forum_replies FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.forum_posts fp
      WHERE fp.id = forum_replies.post_id
        AND fp.group_id IS NOT NULL
        AND public.is_group_member((SELECT auth.uid()), fp.group_id)
    )
  );

CREATE POLICY "Group members can create replies"
  ON public.forum_replies FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = author_id
    AND EXISTS (
      SELECT 1 FROM public.forum_posts fp
      WHERE fp.id = forum_replies.post_id
        AND fp.group_id IS NOT NULL
        AND public.is_group_member((SELECT auth.uid()), fp.group_id)
    )
  );

DROP POLICY IF EXISTS "Anyone can view likes" ON public.forum_likes;
CREATE POLICY "Likes viewable by group members"
  ON public.forum_likes FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.forum_posts fp
      WHERE fp.id = forum_likes.post_id
        AND fp.group_id IS NOT NULL
        AND public.is_group_member((SELECT auth.uid()), fp.group_id)
    )
  );

-- events
DROP POLICY IF EXISTS "Events viewable by group members" ON public.events;
DROP POLICY IF EXISTS "Authenticated users can create events" ON public.events;
DROP POLICY IF EXISTS "Users can update own events or group admins" ON public.events;
DROP POLICY IF EXISTS "Users can delete own events or group admins" ON public.events;

CREATE POLICY "Events viewable by group members"
  ON public.events FOR SELECT
  TO authenticated
  USING (
    (group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), group_id))
    OR (group_id IS NULL AND (SELECT auth.uid()) = created_by)
  );

CREATE POLICY "Authenticated users can create events"
  ON public.events FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = created_by
    AND group_id IS NOT NULL
    AND public.is_group_member((SELECT auth.uid()), group_id)
  );

CREATE POLICY "Users can update own events or group admins"
  ON public.events FOR UPDATE
  TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR (group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), group_id))
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );

CREATE POLICY "Users can delete own events or group admins"
  ON public.events FOR DELETE
  TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR (group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), group_id))
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );

-- songs (consolidate duplicate SELECT policies, protect NULL group_id from anon)
DROP POLICY IF EXISTS "Songs viewable by group members or active session" ON public.songs;
DROP POLICY IF EXISTS "Songs viewable by public during active session" ON public.songs;
DROP POLICY IF EXISTS "Authenticated users can create songs" ON public.songs;
DROP POLICY IF EXISTS "Users can update own songs or group admins" ON public.songs;
DROP POLICY IF EXISTS "Users can delete own songs or group admins" ON public.songs;

CREATE POLICY "Songs viewable by group members or active session"
  ON public.songs FOR SELECT
  TO public
  USING (
    (group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), group_id))
    OR (group_id IS NULL AND created_by = (SELECT auth.uid()))
    OR EXISTS (
      SELECT 1
      FROM public.setlist_songs ss
      JOIN public.live_sessions ls ON ls.setlist_id = ss.setlist_id
      WHERE ss.song_id = songs.id AND ls.is_active = true
    )
  );

CREATE POLICY "Authenticated users can create songs"
  ON public.songs FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = created_by
    AND group_id IS NOT NULL
    AND public.is_group_member((SELECT auth.uid()), group_id)
  );

CREATE POLICY "Users can update own songs or group admins"
  ON public.songs FOR UPDATE
  TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR (group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), group_id))
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );

CREATE POLICY "Users can delete own songs or group admins"
  ON public.songs FOR DELETE
  TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR (group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), group_id))
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );

-- song_comments
DROP POLICY IF EXISTS "Comments are viewable by authenticated users" ON public.song_comments;
DROP POLICY IF EXISTS "Authenticated users can create comments" ON public.song_comments;

CREATE POLICY "Song comments viewable by group members"
  ON public.song_comments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_comments.song_id
        AND s.group_id IS NOT NULL
        AND public.is_group_member((SELECT auth.uid()), s.group_id)
    )
  );

CREATE POLICY "Group members can create song comments"
  ON public.song_comments FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_comments.song_id
        AND s.group_id IS NOT NULL
        AND public.is_group_member((SELECT auth.uid()), s.group_id)
    )
  );

-- setlists (consolidate SELECT)
DROP POLICY IF EXISTS "Setlists viewable by group members or active session" ON public.setlists;
DROP POLICY IF EXISTS "Setlists viewable by public during active session" ON public.setlists;
DROP POLICY IF EXISTS "Users can create setlists" ON public.setlists;
DROP POLICY IF EXISTS "Users can update own setlists or group admins" ON public.setlists;
DROP POLICY IF EXISTS "Users can delete own setlists or group admins" ON public.setlists;

CREATE POLICY "Setlists viewable by group members or active session"
  ON public.setlists FOR SELECT
  TO public
  USING (
    (group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), group_id))
    OR (group_id IS NULL AND created_by = (SELECT auth.uid()))
    OR EXISTS (
      SELECT 1 FROM public.live_sessions ls
      WHERE ls.setlist_id = setlists.id AND ls.is_active = true
    )
  );

CREATE POLICY "Users can create setlists"
  ON public.setlists FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = created_by
    AND group_id IS NOT NULL
    AND public.is_group_member((SELECT auth.uid()), group_id)
  );

CREATE POLICY "Users can update own setlists or group admins"
  ON public.setlists FOR UPDATE
  TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR (group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), group_id))
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );

CREATE POLICY "Users can delete own setlists or group admins"
  ON public.setlists FOR DELETE
  TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR (group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), group_id))
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );

-- setlist_songs (consolidate SELECT)
DROP POLICY IF EXISTS "Setlist songs viewable by group members or active session" ON public.setlist_songs;
DROP POLICY IF EXISTS "Setlist songs viewable by public during active session" ON public.setlist_songs;
DROP POLICY IF EXISTS "Users can insert setlist songs" ON public.setlist_songs;
DROP POLICY IF EXISTS "Users can update setlist songs" ON public.setlist_songs;
DROP POLICY IF EXISTS "Users can delete setlist songs" ON public.setlist_songs;

CREATE POLICY "Setlist songs viewable by group members or active session"
  ON public.setlist_songs FOR SELECT
  TO public
  USING (
    EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = setlist_songs.setlist_id
        AND (
          (s.group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), s.group_id))
          OR (s.group_id IS NULL AND s.created_by = (SELECT auth.uid()))
          OR EXISTS (
            SELECT 1 FROM public.live_sessions ls
            WHERE ls.setlist_id = s.id AND ls.is_active = true
          )
        )
    )
  );

CREATE POLICY "Users can insert setlist songs"
  ON public.setlist_songs FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = setlist_songs.setlist_id
        AND (
          s.created_by = (SELECT auth.uid())
          OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id))
          OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
        )
    )
  );

CREATE POLICY "Users can update setlist songs"
  ON public.setlist_songs FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = setlist_songs.setlist_id
        AND (
          s.created_by = (SELECT auth.uid())
          OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id))
          OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
        )
    )
  );

CREATE POLICY "Users can delete setlist songs"
  ON public.setlist_songs FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = setlist_songs.setlist_id
        AND (
          s.created_by = (SELECT auth.uid())
          OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id))
          OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
        )
    )
  );

-- setlist_participants
DROP POLICY IF EXISTS "Authenticated users can view setlist participants" ON public.setlist_participants;
DROP POLICY IF EXISTS "Authenticated users can insert setlist participants" ON public.setlist_participants;
DROP POLICY IF EXISTS "Setlist creators and admins can update participants" ON public.setlist_participants;
DROP POLICY IF EXISTS "Setlist creators and admins can delete participants" ON public.setlist_participants;

CREATE POLICY "Setlist participants viewable by group members"
  ON public.setlist_participants FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = setlist_participants.setlist_id
        AND (
          (s.group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), s.group_id))
          OR (s.group_id IS NULL AND s.created_by = (SELECT auth.uid()))
        )
    )
  );

CREATE POLICY "Setlist creators and group admins can insert participants"
  ON public.setlist_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = setlist_participants.setlist_id
        AND (
          s.created_by = (SELECT auth.uid())
          OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id))
          OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
          OR public.has_role((SELECT auth.uid()), 'lider'::public.app_role)
        )
    )
  );

CREATE POLICY "Setlist creators and group admins can update participants"
  ON public.setlist_participants FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = setlist_participants.setlist_id
        AND (
          s.created_by = (SELECT auth.uid())
          OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id))
          OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
          OR public.has_role((SELECT auth.uid()), 'lider'::public.app_role)
        )
    )
  );

CREATE POLICY "Setlist creators and group admins can delete participants"
  ON public.setlist_participants FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = setlist_participants.setlist_id
        AND (
          s.created_by = (SELECT auth.uid())
          OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id))
          OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
          OR public.has_role((SELECT auth.uid()), 'lider'::public.app_role)
        )
    )
  );

-- music_groups (consolidate SELECT)
DROP POLICY IF EXISTS "Music groups viewable by public when active session exists" ON public.music_groups;
DROP POLICY IF EXISTS "Public groups viewable by authenticated" ON public.music_groups;

CREATE POLICY "Music groups viewable by public or members"
  ON public.music_groups FOR SELECT
  TO public
  USING (
    is_public = true
    OR public.is_group_member((SELECT auth.uid()), id)
    OR EXISTS (
      SELECT 1
      FROM public.live_sessions ls
      JOIN public.setlists s ON s.id = ls.setlist_id
      WHERE s.group_id = music_groups.id AND ls.is_active = true
    )
  );

-- live_sessions (consolidate SELECT, allow group admins/leaders in UPDATE)
DROP POLICY IF EXISTS "Active live sessions are viewable by public" ON public.live_sessions;
DROP POLICY IF EXISTS "Live sessions viewable by authenticated users" ON public.live_sessions;
DROP POLICY IF EXISTS "Leaders can update live sessions" ON public.live_sessions;

CREATE POLICY "Live sessions viewable by group members or active public"
  ON public.live_sessions FOR SELECT
  TO public
  USING (
    is_active = true
    OR EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = live_sessions.setlist_id
        AND (
          (s.group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), s.group_id))
          OR (s.group_id IS NULL AND s.created_by = (SELECT auth.uid()))
        )
    )
  );

CREATE POLICY "Leaders and group admins can update live sessions"
  ON public.live_sessions FOR UPDATE
  TO authenticated
  USING (
    (SELECT auth.uid()) = created_by
    OR EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = live_sessions.setlist_id
        AND s.group_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.group_members gm
          WHERE gm.group_id = s.group_id
            AND gm.user_id = (SELECT auth.uid())
            AND gm.status = 'approved'
            AND gm.role IN ('admin', 'lider', 'moderador')
        )
    )
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = (SELECT auth.uid())
        AND ur.role = ANY (ARRAY['admin'::public.app_role, 'lider'::public.app_role, 'pastor'::public.app_role, 'moderador'::public.app_role])
    )
  );

-- live_session_participants (fix member check-in + scope SELECT)
DROP POLICY IF EXISTS "Authenticated users can view participants" ON public.live_session_participants;
DROP POLICY IF EXISTS "Session creators and leaders can insert participants" ON public.live_session_participants;
DROP POLICY IF EXISTS "Leaders can delete participants" ON public.live_session_participants;

CREATE POLICY "Live session participants viewable by group members"
  ON public.live_session_participants FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.live_sessions ls
      JOIN public.setlists s ON s.id = ls.setlist_id
      WHERE ls.id = live_session_participants.session_id
        AND (
          (s.group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), s.group_id))
          OR ls.created_by = (SELECT auth.uid())
        )
    )
  );

CREATE POLICY "Group members and leaders can insert live participants"
  ON public.live_session_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.live_sessions ls
      JOIN public.setlists s ON s.id = ls.setlist_id
      WHERE ls.id = live_session_participants.session_id
        AND (
          (user_id = (SELECT auth.uid()) AND s.group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), s.group_id))
          OR ls.created_by = (SELECT auth.uid())
          OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id))
          OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
          OR public.has_role((SELECT auth.uid()), 'lider'::public.app_role)
        )
    )
  );

CREATE POLICY "Leaders and group admins can delete live participants"
  ON public.live_session_participants FOR DELETE
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.live_sessions ls
      JOIN public.setlists s ON s.id = ls.setlist_id
      WHERE ls.id = live_session_participants.session_id
        AND s.group_id IS NOT NULL
        AND public.is_group_admin((SELECT auth.uid()), s.group_id)
    )
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = (SELECT auth.uid())
        AND ur.role = ANY (ARRAY['admin'::public.app_role, 'lider'::public.app_role, 'moderador'::public.app_role])
    )
  );

-- live_comments
DROP POLICY IF EXISTS "Comments viewable by authenticated users" ON public.live_comments;
DROP POLICY IF EXISTS "Users can create comments" ON public.live_comments;

CREATE POLICY "Live comments viewable by group members"
  ON public.live_comments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.live_sessions ls
      JOIN public.setlists s ON s.id = ls.setlist_id
      WHERE ls.id = live_comments.session_id
        AND (
          (s.group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), s.group_id))
          OR ls.created_by = (SELECT auth.uid())
        )
    )
  );

CREATE POLICY "Group members can create live comments"
  ON public.live_comments FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.live_sessions ls
      JOIN public.setlists s ON s.id = ls.setlist_id
      WHERE ls.id = live_comments.session_id
        AND (
          (s.group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), s.group_id))
          OR ls.created_by = (SELECT auth.uid())
        )
    )
  );

-- service_reports, service_participants, service_songs, service_feedback, service_ratings (initplan + eliminate FOR ALL overlap)
DROP POLICY IF EXISTS "View service reports by group members" ON public.service_reports;
DROP POLICY IF EXISTS "Insert service reports by group members" ON public.service_reports;
DROP POLICY IF EXISTS "Update service reports by creator or group admin" ON public.service_reports;
DROP POLICY IF EXISTS "Delete service reports by creator or group admin" ON public.service_reports;

CREATE POLICY "View service reports by group members"
  ON public.service_reports FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = service_reports.setlist_id
        AND (
          (s.group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), s.group_id))
          OR (s.group_id IS NULL AND s.created_by = (SELECT auth.uid()))
        )
    )
  );

CREATE POLICY "Insert service reports by group members"
  ON public.service_reports FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = finalized_by
    AND EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = service_reports.setlist_id
        AND (
          (s.group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), s.group_id))
          OR (s.group_id IS NULL AND s.created_by = (SELECT auth.uid()))
        )
    )
  );

CREATE POLICY "Update service reports by creator or group admin"
  ON public.service_reports FOR UPDATE
  TO authenticated
  USING (
    (SELECT auth.uid()) = finalized_by
    OR EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = service_reports.setlist_id
        AND ((s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id)) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    )
  );

CREATE POLICY "Delete service reports by creator or group admin"
  ON public.service_reports FOR DELETE
  TO authenticated
  USING (
    (SELECT auth.uid()) = finalized_by
    OR EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = service_reports.setlist_id
        AND ((s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id)) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    )
  );

DROP POLICY IF EXISTS "View service participants by group members" ON public.service_participants;
DROP POLICY IF EXISTS "Manage service participants by service leader or group admin" ON public.service_participants;

CREATE POLICY "View service participants by group members"
  ON public.service_participants FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_reports sr
      JOIN public.setlists s ON s.id = sr.setlist_id
      WHERE sr.id = service_participants.service_report_id
        AND ((s.group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), s.group_id)) OR sr.finalized_by = (SELECT auth.uid()))
    )
  );

CREATE POLICY "Insert service participants by leader or group admin"
  ON public.service_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.service_reports sr
      JOIN public.setlists s ON s.id = sr.setlist_id
      WHERE sr.id = service_participants.service_report_id
        AND (sr.finalized_by = (SELECT auth.uid()) OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id)) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    )
  );

CREATE POLICY "Update service participants by leader or group admin"
  ON public.service_participants FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_reports sr
      JOIN public.setlists s ON s.id = sr.setlist_id
      WHERE sr.id = service_participants.service_report_id
        AND (sr.finalized_by = (SELECT auth.uid()) OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id)) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    )
  );

CREATE POLICY "Delete service participants by leader or group admin"
  ON public.service_participants FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_reports sr
      JOIN public.setlists s ON s.id = sr.setlist_id
      WHERE sr.id = service_participants.service_report_id
        AND (sr.finalized_by = (SELECT auth.uid()) OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id)) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    )
  );

DROP POLICY IF EXISTS "View service songs by group members" ON public.service_songs;
DROP POLICY IF EXISTS "Manage service songs by service leader or group admin" ON public.service_songs;

CREATE POLICY "View service songs by group members"
  ON public.service_songs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_reports sr
      JOIN public.setlists s ON s.id = sr.setlist_id
      WHERE sr.id = service_songs.service_report_id
        AND ((s.group_id IS NOT NULL AND public.is_group_member((SELECT auth.uid()), s.group_id)) OR sr.finalized_by = (SELECT auth.uid()))
    )
  );

CREATE POLICY "Insert service songs by leader or group admin"
  ON public.service_songs FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.service_reports sr
      JOIN public.setlists s ON s.id = sr.setlist_id
      WHERE sr.id = service_songs.service_report_id
        AND (sr.finalized_by = (SELECT auth.uid()) OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id)) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    )
  );

CREATE POLICY "Update service songs by leader or group admin"
  ON public.service_songs FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_reports sr
      JOIN public.setlists s ON s.id = sr.setlist_id
      WHERE sr.id = service_songs.service_report_id
        AND (sr.finalized_by = (SELECT auth.uid()) OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id)) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    )
  );

CREATE POLICY "Delete service songs by leader or group admin"
  ON public.service_songs FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_reports sr
      JOIN public.setlists s ON s.id = sr.setlist_id
      WHERE sr.id = service_songs.service_report_id
        AND (sr.finalized_by = (SELECT auth.uid()) OR (s.group_id IS NOT NULL AND public.is_group_admin((SELECT auth.uid()), s.group_id)) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    )
  );

DROP POLICY IF EXISTS "Cualquier usuario autenticado puede ver valoraciones" ON public.service_feedback;
CREATE POLICY "Service feedback viewable by group members"
  ON public.service_feedback FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.setlists s
      WHERE s.id = service_feedback.service_id
        AND s.group_id IS NOT NULL
        AND public.is_group_member((SELECT auth.uid()), s.group_id)
    )
  );

DROP POLICY IF EXISTS "Authenticated users can view ratings" ON public.service_ratings;
CREATE POLICY "Service ratings viewable by group members"
  ON public.service_ratings FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.service_reports sr
      JOIN public.setlists s ON s.id = sr.setlist_id
      WHERE sr.id = service_ratings.service_report_id
        AND s.group_id IS NOT NULL
        AND public.is_group_member((SELECT auth.uid()), s.group_id)
    )
  );

-- theory_categories & theory_resources (fix deprecated auth.role() + multiple_permissive_policies)
DROP POLICY IF EXISTS "Theory categories manageable by theory admins" ON public.theory_categories;
DROP POLICY IF EXISTS "Theory categories viewable by all authenticated" ON public.theory_categories;

CREATE POLICY "Theory categories viewable by authenticated"
  ON public.theory_categories FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Theory categories insertable by theory admins"
  ON public.theory_categories FOR INSERT
  TO authenticated
  WITH CHECK (public.is_theory_admin((SELECT auth.uid())));

CREATE POLICY "Theory categories updatable by theory admins"
  ON public.theory_categories FOR UPDATE
  TO authenticated
  USING (public.is_theory_admin((SELECT auth.uid())))
  WITH CHECK (public.is_theory_admin((SELECT auth.uid())));

CREATE POLICY "Theory categories deletable by theory admins"
  ON public.theory_categories FOR DELETE
  TO authenticated
  USING (public.is_theory_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Theory resources manageable by theory admins" ON public.theory_resources;
DROP POLICY IF EXISTS "Theory resources viewable by all authenticated" ON public.theory_resources;

CREATE POLICY "Theory resources viewable by authenticated"
  ON public.theory_resources FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Theory resources insertable by theory admins"
  ON public.theory_resources FOR INSERT
  TO authenticated
  WITH CHECK (public.is_theory_admin((SELECT auth.uid())));

CREATE POLICY "Theory resources updatable by theory admins"
  ON public.theory_resources FOR UPDATE
  TO authenticated
  USING (public.is_theory_admin((SELECT auth.uid())))
  WITH CHECK (public.is_theory_admin((SELECT auth.uid())));

CREATE POLICY "Theory resources deletable by theory admins"
  ON public.theory_resources FOR DELETE
  TO authenticated
  USING (public.is_theory_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Users can manage own theory favorites" ON public.theory_favorites;
CREATE POLICY "Users can manage own theory favorites"
  ON public.theory_favorites FOR ALL
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- 11. Storage hardening (limits, MIME types & folder ownership)
UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
WHERE id = 'group-logos';

UPDATE storage.buckets
SET file_size_limit = 52428800,
    allowed_mime_types = ARRAY[
      'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'audio/mpeg', 'audio/wav', 'audio/webm', 'audio/ogg', 'audio/mp4', 'video/mp4'
    ]
WHERE id = 'theory-files';

DROP POLICY IF EXISTS "Users can delete own chat files" ON storage.objects;
CREATE POLICY "Users can delete own chat files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'chat-files'
    AND (SELECT auth.uid())::text = (storage.foldername(name))[1]
  );

-- 12. Revoke anon EXECUTE from SECURITY DEFINER functions
REVOKE ALL ON FUNCTION public.is_group_admin(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_group_admin(uuid, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_group_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_group_member(uuid, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_theory_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_theory_admin(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.check_and_increment_group_ai_usage(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_and_increment_group_ai_usage(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.delete_user_completely(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_user_completely(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.duplicate_setlist(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.duplicate_setlist(uuid, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.activate_group_subscription(uuid, uuid, text, numeric, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_group_subscription(uuid, uuid, text, numeric, text, text, text, text) TO service_role;
