-- ============================================================
-- Migration: Phase 1 Critical Security Hardening
-- 1. Remove exposed service_role_key from public.app_settings
-- 2. Point notification triggers to Supabase Vault
-- 3. Make activate_group_subscription idempotent and service_role-only
-- 4. Lock down SECURITY DEFINER functions & fix search_path
-- ============================================================

-- 1. Remove service_role_key from public.app_settings & restrict SELECT
DELETE FROM public.app_settings WHERE key = 'service_role_key';

DROP POLICY IF EXISTS "Anyone can read settings" ON public.app_settings;

-- 2. Update trigger functions to read service_role_key from vault.decrypted_secrets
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
        'body', NEW.content,
        'url', '/foro'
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
        'url', '/canciones'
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
BEGIN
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
        'url', '/estadisticas'
      )
    );
  END IF;

  RETURN NEW;
END;
$function$;

-- 3. Idempotent payment tracking & hardened activate_group_subscription (service_role only)
CREATE UNIQUE INDEX IF NOT EXISTS idx_group_payments_payment_id_unique
  ON public.group_payments (payment_id)
  WHERE payment_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.activate_group_subscription(
  p_group_id uuid,
  p_user_id uuid,
  p_plan text,
  p_amount numeric,
  p_payment_id text,
  p_preference_id text,
  p_payment_type text,
  p_payer_email text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_days INTEGER;
  v_new_end TIMESTAMPTZ;
  v_current_end TIMESTAMPTZ;
  v_existing_id UUID;
BEGIN
  -- Prevent double activation for the same Mercado Pago payment_id
  IF p_payment_id IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.group_payments
    WHERE payment_id = p_payment_id
      AND status = 'approved'
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
      SELECT subscription_ends_at INTO v_current_end
      FROM public.music_groups
      WHERE id = p_group_id;

      RETURN jsonb_build_object(
        'success', true,
        'already_processed', true,
        'subscription_status', 'active',
        'subscription_plan', p_plan,
        'subscription_ends_at', v_current_end
      );
    END IF;
  END IF;

  IF p_plan = 'annual' THEN
    v_days := 365;
  ELSIF p_plan = 'quarterly' THEN
    v_days := 90;
  ELSIF p_plan = 'monthly' THEN
    v_days := 30;
  ELSE
    RAISE EXCEPTION 'Plan inválido: %', p_plan;
  END IF;

  SELECT subscription_ends_at INTO v_current_end
  FROM public.music_groups
  WHERE id = p_group_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Grupo no encontrado: %', p_group_id;
  END IF;

  IF v_current_end IS NOT NULL AND v_current_end > now() THEN
    v_new_end := v_current_end + (v_days || ' days')::INTERVAL;
  ELSE
    v_new_end := now() + (v_days || ' days')::INTERVAL;
  END IF;

  UPDATE public.music_groups
  SET subscription_status = 'active',
      subscription_plan = p_plan,
      subscription_ends_at = v_new_end,
      updated_at = now()
  WHERE id = p_group_id;

  INSERT INTO public.group_payments (
    group_id,
    user_id,
    payment_id,
    preference_id,
    amount,
    currency,
    plan,
    status,
    payment_type,
    payer_email
  ) VALUES (
    p_group_id,
    p_user_id,
    p_payment_id,
    p_preference_id,
    p_amount,
    'ARS',
    p_plan,
    'approved',
    p_payment_type,
    p_payer_email
  );

  RETURN jsonb_build_object(
    'success', true,
    'already_processed', false,
    'subscription_status', 'active',
    'subscription_plan', p_plan,
    'subscription_ends_at', v_new_end
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.activate_group_subscription(uuid, uuid, text, numeric, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_group_subscription(uuid, uuid, text, numeric, text, text, text, text) TO service_role;

-- 4. Harden check_and_increment_group_ai_usage (fix search_path + require membership or service_role)
CREATE OR REPLACE FUNCTION public.check_and_increment_group_ai_usage(p_group_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_group RECORD;
  v_limit INTEGER := 10;
  v_today DATE := CURRENT_DATE;
  v_current_usage INTEGER;
  v_is_active BOOLEAN := false;
BEGIN
  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    IF auth.uid() IS NULL OR NOT public.is_group_member(auth.uid(), p_group_id) THEN
      RETURN jsonb_build_object('allowed', false, 'reason', 'unauthorized', 'message', 'No autorizado');
    END IF;
  END IF;

  SELECT * INTO v_group
  FROM public.music_groups
  WHERE id = p_group_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'group_not_found');
  END IF;

  IF v_group.subscription_status = 'active' AND (v_group.subscription_ends_at IS NULL OR v_group.subscription_ends_at > now()) THEN
    v_is_active := true;
    v_limit := 50;
  ELSIF v_group.subscription_status = 'trialing' AND (v_group.trial_ends_at IS NULL OR v_group.trial_ends_at > now()) THEN
    v_limit := 10;
  ELSE
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'trial_expired',
      'message', 'El período de prueba de 30 días ha finalizado. Por favor activa una membresía para continuar usando el asistente de IA.'
    );
  END IF;

  IF v_group.ai_requests_reset_at IS NULL OR v_group.ai_requests_reset_at < v_today THEN
    v_current_usage := 0;
    UPDATE public.music_groups
    SET ai_requests_today = 1,
        ai_requests_reset_at = v_today
    WHERE id = p_group_id;
  ELSE
    v_current_usage := COALESCE(v_group.ai_requests_today, 0);
    IF v_current_usage >= v_limit THEN
      RETURN jsonb_build_object(
        'allowed', false,
        'reason', 'limit_reached',
        'usage_today', v_current_usage,
        'limit', v_limit,
        'is_active', v_is_active,
        'message', format('Has alcanzado el límite diario de %s consultas de IA para tu grupo. Se reiniciará mañana.', v_limit)
      );
    END IF;

    UPDATE public.music_groups
    SET ai_requests_today = v_current_usage + 1
    WHERE id = p_group_id;
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'usage_today', v_current_usage + 1,
    'limit', v_limit,
    'remaining', v_limit - (v_current_usage + 1),
    'is_active', v_is_active
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.check_and_increment_group_ai_usage(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_and_increment_group_ai_usage(uuid) TO authenticated, service_role;

-- 5. Fix search_path on is_theory_admin and lock down trigger/helper RPCs from anon
CREATE OR REPLACE FUNCTION public.is_theory_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'admin'
  ) OR EXISTS (
    SELECT 1 FROM public.group_members
    WHERE user_id = _user_id
      AND group_id = '4e634cc1-9bb8-460b-8d9c-7b87f62b6fb4'::uuid
      AND role = 'admin'
      AND status = 'approved'
  );
$function$;

REVOKE ALL ON FUNCTION public.is_theory_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_theory_admin(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_on_new_forum_post() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_on_new_song() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_on_stats_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_profile_role() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_forum_post_likes_count() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.delete_user_completely(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_user_completely(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.duplicate_setlist(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.duplicate_setlist(uuid, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- Restrict group_payments INSERT so clients cannot forge payment rows directly
DROP POLICY IF EXISTS "Authenticated users can insert payments" ON public.group_payments;
