-- ============================================================================
-- Migration: Drop legacy "Mi Academia" (theory_*) tables + scope Push triggers by group_id
-- Target: eyfbjkuvppmthfzfrdew
-- ============================================================================

-- 1. Completely remove legacy Mi Academia / theory_* tables & functions
DROP TABLE IF EXISTS public.theory_completions CASCADE;
DROP TABLE IF EXISTS public.theory_favorites CASCADE;
DROP TABLE IF EXISTS public.theory_resources CASCADE;
DROP TABLE IF EXISTS public.theory_categories CASCADE;
DROP FUNCTION IF EXISTS public.is_theory_admin(uuid) CASCADE;

-- 2. Scope push notification triggers strictly to the originating group_id
CREATE OR REPLACE FUNCTION public.notify_on_new_forum_post()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  service_key TEXT;
  project_url TEXT := 'https://eyfbjkuvppmthfzfrdew.supabase.co';
BEGIN
  IF NEW.group_id IS NULL THEN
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
        'title', 'Nuevo mensaje en el foro',
        'body', NEW.content,
        'url', '/foro',
        'groupId', NEW.group_id,
        'senderId', NEW.author_id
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
BEGIN
  IF NEW.group_id IS NULL THEN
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
        'title', 'Nueva canción agregada',
        'body', NEW.title || ' - ' || COALESCE(NEW.author, 'Sin autor'),
        'url', '/canciones',
        'groupId', NEW.group_id,
        'senderId', NEW.created_by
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
  v_group_id UUID;
  project_url TEXT := 'https://eyfbjkuvppmthfzfrdew.supabase.co';
BEGIN
  IF NEW.setlist_id IS NOT NULL THEN
    SELECT group_id INTO v_group_id
    FROM public.setlists
    WHERE id = NEW.setlist_id;
  END IF;

  IF v_group_id IS NULL THEN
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
        'title', 'Estadísticas actualizadas',
        'body', 'Se ha generado un nuevo reporte del servicio de hoy.',
        'url', '/estadisticas',
        'groupId', v_group_id,
        'senderId', NEW.finalized_by
      )
    );
  END IF;

  RETURN NEW;
END;
$function$;
