-- ============================================================================
-- Migration: Cost-optimized AI Quotas & Basic Free Tier (1 AI/day)
-- Target: eyfbjkuvppmthfzfrdew
-- ============================================================================

CREATE OR REPLACE FUNCTION public.check_and_increment_group_ai_usage(p_group_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_group RECORD;
  v_limit INTEGER := 1;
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
    v_limit := 30;
  ELSIF v_group.subscription_status = 'trialing' AND (v_group.trial_ends_at IS NULL OR v_group.trial_ends_at > now()) THEN
    v_limit := 8;
  ELSE
    -- Plan Básico (Gratis): 1 consulta IA de cortesía por día
    v_limit := 1;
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
      IF v_limit = 1 THEN
        RETURN jsonb_build_object(
          'allowed', false,
          'reason', 'free_limit_reached',
          'usage_today', v_current_usage,
          'limit', v_limit,
          'is_active', v_is_active,
          'message', 'Alcanzaste el límite de 1 consulta diaria del Plan Básico. Activa Ministerio Pro para obtener 30 consultas diarias.'
        );
      END IF;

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
