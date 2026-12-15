-- Ensure clients who have already submitted feedback & a testimonial are no longer
-- auto-prompted on future logins, and expose `hasSubmitted` in get_or_evaluate_client_feedback_state.

CREATE OR REPLACE FUNCTION public.get_or_evaluate_client_feedback_state(
  p_client_profile_id UUID,
  p_read_only BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_admin BOOLEAN;
  v_allowed BOOLEAN;
  v_settings public.feedback_automation_settings%ROWTYPE;
  v_profile public.client_profiles%ROWTYPE;
  v_open_req public.client_feedback_requests%ROWTYPE;
  v_active_days NUMERIC;
  v_has_prior_submission BOOLEAN;
  v_company_cooldown TIMESTAMPTZ;
  v_company_paused BOOLEAN;
  v_company_has_open BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_is_admin := public.has_role(v_uid, 'admin');
  v_allowed := v_is_admin OR EXISTS (
    SELECT 1 FROM public.get_accessible_client_profile_ids(v_uid) ids WHERE ids = p_client_profile_id
  );
  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Access denied for client profile';
  END IF;

  SELECT * INTO v_settings FROM public.feedback_automation_settings WHERE id = 'default';
  SELECT * INTO v_profile FROM public.client_profiles WHERE id = p_client_profile_id;

  IF v_profile.id IS NULL THEN
    RAISE EXCEPTION 'Client profile not found';
  END IF;

  -- Check company-wide pause, cooldown, and prior submission across linked profiles
  SELECT
    bool_or(feedback_paused),
    MAX(feedback_cooldown_until)
  INTO v_company_paused, v_company_cooldown
  FROM public.client_profiles
  WHERE id IN (SELECT public.get_company_profile_ids(p_client_profile_id));

  SELECT EXISTS (
    SELECT 1 FROM public.client_feedback_submissions
    WHERE client_profile_id IN (SELECT public.get_company_profile_ids(p_client_profile_id))
  ) INTO v_has_prior_submission;

  -- Check if this profile already has an open request
  SELECT * INTO v_open_req
  FROM public.client_feedback_requests
  WHERE client_profile_id = p_client_profile_id
    AND status IN ('pending', 'shown', 'snoozed')
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_open_req.id IS NOT NULL THEN
    -- If snoozed and remind_at has not passed yet, do not display yet
    IF v_open_req.status = 'snoozed' AND v_open_req.remind_at IS NOT NULL AND v_open_req.remind_at > now() THEN
      RETURN jsonb_build_object(
        'settings', to_jsonb(v_settings),
        'activeRequest', NULL,
        'hasSubmitted', v_has_prior_submission,
        'snoozedUntil', v_open_req.remind_at,
        'cooldownUntil', v_company_cooldown,
        'feedbackPaused', COALESCE(v_company_paused, false),
        'isPrimaryContact', v_profile.is_primary_feedback_contact
      );
    END IF;

    -- Respect global disable, per-account pause, or prior submission for scheduled requests
    IF (NOT v_settings.automation_enabled OR COALESCE(v_company_paused, false) OR v_has_prior_submission)
       AND v_open_req.trigger_type IN ('scheduled_30d', 'scheduled_90d') THEN
      RETURN jsonb_build_object(
        'settings', to_jsonb(v_settings),
        'activeRequest', NULL,
        'hasSubmitted', v_has_prior_submission,
        'cooldownUntil', v_company_cooldown,
        'feedbackPaused', COALESCE(v_company_paused, false),
        'isPrimaryContact', v_profile.is_primary_feedback_contact
      );
    END IF;

    RETURN jsonb_build_object(
      'settings', to_jsonb(v_settings),
      'activeRequest', to_jsonb(v_open_req),
      'hasSubmitted', v_has_prior_submission,
      'canSnooze', (v_open_req.snooze_count < 1),
      'cooldownUntil', v_company_cooldown,
      'feedbackPaused', COALESCE(v_company_paused, false),
      'isPrimaryContact', v_profile.is_primary_feedback_contact
    );
  END IF;

  -- No open request on this profile: auto-create once when eligible and NOT yet submitted
  IF NOT p_read_only
     AND NOT v_has_prior_submission
     AND v_settings.automation_enabled
     AND NOT COALESCE(v_company_paused, false)
     AND v_profile.is_primary_feedback_contact
     AND (
       COALESCE(v_profile.account_status, 'active') = 'active'
       OR COALESCE(v_profile.contract_status, '') = 'signed'
     )
     AND COALESCE(v_profile.subscription_status, '') IN ('active', 'trialing', 'past_due')
     AND (v_company_cooldown IS NULL OR v_company_cooldown <= now())
  THEN
    SELECT EXISTS (
      SELECT 1 FROM public.client_feedback_requests
      WHERE client_profile_id IN (SELECT public.get_company_profile_ids(p_client_profile_id))
        AND status IN ('pending', 'shown', 'snoozed')
    ) INTO v_company_has_open;

    v_active_days := EXTRACT(EPOCH FROM (now() - COALESCE(v_profile.contract_signed_at, v_profile.created_at))) / 86400.0;

    IF NOT v_company_has_open AND v_active_days >= v_settings.initial_trigger_days THEN
      INSERT INTO public.client_feedback_requests (
        client_profile_id,
        trigger_type,
        status,
        eligible_at
      )
      VALUES (
        p_client_profile_id,
        'scheduled_30d',
        'pending',
        now()
      )
      ON CONFLICT DO NOTHING;

      SELECT * INTO v_open_req
      FROM public.client_feedback_requests
      WHERE client_profile_id = p_client_profile_id
        AND status IN ('pending', 'shown', 'snoozed')
      ORDER BY created_at DESC
      LIMIT 1;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'settings', to_jsonb(v_settings),
    'activeRequest', CASE WHEN v_open_req.id IS NOT NULL THEN to_jsonb(v_open_req) ELSE NULL END,
    'hasSubmitted', v_has_prior_submission,
    'canSnooze', CASE WHEN v_open_req.id IS NOT NULL THEN (v_open_req.snooze_count < 1) ELSE false END,
    'cooldownUntil', v_company_cooldown,
    'feedbackPaused', COALESCE(v_company_paused, false),
    'isPrimaryContact', v_profile.is_primary_feedback_contact
  );
END;
$$;
