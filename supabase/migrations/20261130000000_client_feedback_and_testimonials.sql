-- ============================================================================
-- Feature: Automated Client Feedback & Testimonials
-- Implements:
--   1. Configurable global automation settings & permission wording/versioning
--   2. Per-client pause, primary contact designation, shared cooldowns & AM owner
--   3. Deduplicated feedback invitations (scheduled 30/90d + milestone)
--   4. Strictly private feedback submissions with attention flagging & follow-up
--   5. Separate optional testimonials with explicit permission + approval gate
--   6. Strict RLS isolation + atomic idempotent RPCs
-- ============================================================================

-- 1. Global automation settings (singleton row id = 'default')
CREATE TABLE IF NOT EXISTS public.feedback_automation_settings (
  id TEXT PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  automation_enabled BOOLEAN NOT NULL DEFAULT true,
  initial_trigger_days INTEGER NOT NULL DEFAULT 30 CHECK (initial_trigger_days >= 1 AND initial_trigger_days <= 365),
  post_submit_cooldown_days INTEGER NOT NULL DEFAULT 90 CHECK (post_submit_cooldown_days >= 1 AND post_submit_cooldown_days <= 365),
  snooze_days INTEGER NOT NULL DEFAULT 7 CHECK (snooze_days >= 1 AND snooze_days <= 60),
  decline_cooldown_days INTEGER NOT NULL DEFAULT 90 CHECK (decline_cooldown_days >= 1 AND decline_cooldown_days <= 365),
  permission_text TEXT NOT NULL DEFAULT 'I authorize SIENVI to publish this testimonial with the display name, role, and company shown above on its website and marketing materials.',
  permission_version TEXT NOT NULL DEFAULT 'v1.0',
  updated_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.feedback_automation_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- 2. Per-account feedback controls on client_profiles
ALTER TABLE public.client_profiles
  ADD COLUMN IF NOT EXISTS feedback_paused BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS feedback_paused_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS feedback_cooldown_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_primary_feedback_contact BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS account_manager_name TEXT,
  ADD COLUMN IF NOT EXISTS account_manager_email TEXT;

-- 3. Feedback requests / invitations (deduplicated per company/profile)
CREATE TABLE IF NOT EXISTS public.client_feedback_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_profile_id UUID NOT NULL REFERENCES public.client_profiles(id) ON DELETE CASCADE,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('scheduled_30d', 'scheduled_90d', 'milestone', 'manual_admin')),
  milestone_label TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'shown', 'snoozed', 'completed', 'declined', 'expired', 'cancelled')),
  eligible_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  first_shown_at TIMESTAMPTZ,
  last_shown_at TIMESTAMPTZ,
  snooze_count INTEGER NOT NULL DEFAULT 0 CHECK (snooze_count >= 0 AND snooze_count <= 1),
  remind_at TIMESTAMPTZ,
  responded_at TIMESTAMPTZ,
  triggered_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enforce at most ONE open/active feedback request per client profile at any time
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_open_feedback_request_per_client
  ON public.client_feedback_requests (client_profile_id)
  WHERE status IN ('pending', 'shown', 'snoozed');

CREATE INDEX IF NOT EXISTS idx_feedback_requests_client_created
  ON public.client_feedback_requests (client_profile_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedback_requests_status
  ON public.client_feedback_requests (status, eligible_at);

-- 4. Private client feedback submissions (never auto-copied to testimonials)
CREATE TABLE IF NOT EXISTS public.client_feedback_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_profile_id UUID NOT NULL REFERENCES public.client_profiles(id) ON DELETE CASCADE,
  request_id UUID REFERENCES public.client_feedback_requests(id) ON DELETE SET NULL,
  idempotency_key TEXT UNIQUE,
  submitted_by_user_id UUID,
  respondent_name TEXT,
  respondent_email TEXT,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  rating_label TEXT NOT NULL CHECK (rating_label IN ('Very Poor', 'Poor', 'Okay', 'Good', 'Excellent')),
  comment TEXT,
  wants_follow_up BOOLEAN NOT NULL DEFAULT false,
  needs_attention BOOLEAN GENERATED ALWAYS AS (rating <= 3 OR wants_follow_up) STORED,
  assigned_account_manager TEXT,
  follow_up_status TEXT NOT NULL DEFAULT 'not_needed' CHECK (follow_up_status IN ('not_needed', 'open', 'in_progress', 'resolved')),
  follow_up_notes TEXT,
  follow_up_completed_at TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'automated_request' CHECK (source IN ('automated_request', 'milestone_request', 'voluntary_link')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Guarantee at most ONE feedback submission per invitation request
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_feedback_per_request
  ON public.client_feedback_submissions (request_id)
  WHERE request_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_feedback_submissions_client_created
  ON public.client_feedback_submissions (client_profile_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedback_submissions_attention
  ON public.client_feedback_submissions (needs_attention, follow_up_status, created_at DESC);

-- 5. Optional public testimonials (separate table, never auto-published)
CREATE TABLE IF NOT EXISTS public.client_testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_profile_id UUID NOT NULL REFERENCES public.client_profiles(id) ON DELETE CASCADE,
  feedback_submission_id UUID REFERENCES public.client_feedback_submissions(id) ON DELETE SET NULL,
  idempotency_key TEXT UNIQUE,
  submitted_by_user_id UUID,
  respondent_name TEXT,
  respondent_email TEXT,
  testimonial_text TEXT NOT NULL CHECK (char_length(trim(testimonial_text)) > 0),
  display_name TEXT NOT NULL CHECK (char_length(trim(display_name)) > 0),
  display_role TEXT,
  display_company TEXT,
  publish_permission_granted BOOLEAN NOT NULL DEFAULT false,
  permission_wording TEXT NOT NULL,
  permission_version TEXT NOT NULL DEFAULT 'v1.0',
  permission_granted_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    status IN ('pending_review', 'approved_for_use', 'published', 'declined', 'permission_withdrawn')
  ),
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_testimonial_publish_requires_permission CHECK (
    status NOT IN ('approved_for_use', 'published')
    OR (publish_permission_granted = true AND permission_granted_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_testimonials_client_created
  ON public.client_testimonials (client_profile_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_testimonials_status
  ON public.client_testimonials (status, created_at DESC);

-- ============================================================================
-- Row-Level Security (RLS)
-- ============================================================================
ALTER TABLE public.feedback_automation_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_feedback_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_feedback_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_testimonials ENABLE ROW LEVEL SECURITY;

-- Settings: admins full control; authenticated users read-only
DROP POLICY IF EXISTS "Admins manage feedback automation settings" ON public.feedback_automation_settings;
CREATE POLICY "Admins manage feedback automation settings" ON public.feedback_automation_settings
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated users read feedback automation settings" ON public.feedback_automation_settings;
CREATE POLICY "Authenticated users read feedback automation settings" ON public.feedback_automation_settings
  FOR SELECT TO authenticated USING (true);

-- Requests: admins full control; clients only see/update own company's requests
DROP POLICY IF EXISTS "Admins manage feedback requests" ON public.client_feedback_requests;
CREATE POLICY "Admins manage feedback requests" ON public.client_feedback_requests
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Clients view own company feedback requests" ON public.client_feedback_requests;
CREATE POLICY "Clients view own company feedback requests" ON public.client_feedback_requests
  FOR SELECT TO authenticated USING (
    client_profile_id IN (SELECT public.get_accessible_client_profile_ids(auth.uid()))
  );

-- Private feedback submissions: admins full control; clients only view/insert own company's feedback
DROP POLICY IF EXISTS "Admins manage feedback submissions" ON public.client_feedback_submissions;
CREATE POLICY "Admins manage feedback submissions" ON public.client_feedback_submissions
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Clients view own company feedback submissions" ON public.client_feedback_submissions;
CREATE POLICY "Clients view own company feedback submissions" ON public.client_feedback_submissions
  FOR SELECT TO authenticated USING (
    client_profile_id IN (SELECT public.get_accessible_client_profile_ids(auth.uid()))
  );

DROP POLICY IF EXISTS "Clients insert own company feedback submissions" ON public.client_feedback_submissions;
CREATE POLICY "Clients insert own company feedback submissions" ON public.client_feedback_submissions
  FOR INSERT TO authenticated WITH CHECK (
    client_profile_id IN (SELECT public.get_accessible_client_profile_ids(auth.uid()))
  );

-- Testimonials: admins full control; clients view/insert own (always pending_review); public reads published only
DROP POLICY IF EXISTS "Admins manage client testimonials" ON public.client_testimonials;
CREATE POLICY "Admins manage client testimonials" ON public.client_testimonials
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Clients view own company testimonials" ON public.client_testimonials;
CREATE POLICY "Clients view own company testimonials" ON public.client_testimonials
  FOR SELECT TO authenticated USING (
    client_profile_id IN (SELECT public.get_accessible_client_profile_ids(auth.uid()))
  );

DROP POLICY IF EXISTS "Clients insert own company pending testimonials" ON public.client_testimonials;
CREATE POLICY "Clients insert own company pending testimonials" ON public.client_testimonials
  FOR INSERT TO authenticated WITH CHECK (
    client_profile_id IN (SELECT public.get_accessible_client_profile_ids(auth.uid()))
    AND status = 'pending_review'
  );

DROP POLICY IF EXISTS "Public view published approved testimonials" ON public.client_testimonials;
CREATE POLICY "Public view published approved testimonials" ON public.client_testimonials
  FOR SELECT TO anon, authenticated USING (
    status = 'published' AND publish_permission_granted = true
  );

-- ============================================================================
-- Helper: Company-wide primary profile & cooldown resolution
-- Ensures linked co-owner profiles share cooldowns and only primary contact is prompted.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_company_profile_ids(p_client_profile_id UUID)
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_client_profile_id
  UNION
  SELECT linked_client_profile_id FROM public.client_profiles
  WHERE id = p_client_profile_id AND linked_client_profile_id IS NOT NULL
  UNION
  SELECT id FROM public.client_profiles
  WHERE linked_client_profile_id = p_client_profile_id;
$$;

-- ============================================================================
-- RPC 1: Evaluate eligibility & fetch active feedback state for a client dashboard
-- Deduplicates overlapping triggers via partial unique index & company cooldowns.
-- ============================================================================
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
  v_trigger_type TEXT;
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

  -- Check company-wide pause and cooldown across linked profiles
  SELECT
    bool_or(feedback_paused),
    MAX(feedback_cooldown_until)
  INTO v_company_paused, v_company_cooldown
  FROM public.client_profiles
  WHERE id IN (SELECT public.get_company_profile_ids(p_client_profile_id));

  -- Check if this profile already has an open request
  SELECT * INTO v_open_req
  FROM public.client_feedback_requests
  WHERE client_profile_id = p_client_profile_id
    AND status IN ('pending', 'shown', 'snoozed')
  ORDER BY created_at DESC
  LIMIT 1;

  -- If snoozed and remind_at has passed, it is eligible to display again
  IF v_open_req.id IS NOT NULL THEN
    IF v_open_req.status = 'snoozed' AND v_open_req.remind_at IS NOT NULL AND v_open_req.remind_at > now() THEN
      -- Still within 7-day snooze window: do not display card yet
      RETURN jsonb_build_object(
        'settings', to_jsonb(v_settings),
        'activeRequest', NULL,
        'snoozedUntil', v_open_req.remind_at,
        'cooldownUntil', v_company_cooldown,
        'feedbackPaused', COALESCE(v_company_paused, false),
        'isPrimaryContact', v_profile.is_primary_feedback_contact
      );
    END IF;

    -- Respect global disable or per-account pause for scheduled requests
    IF (NOT v_settings.automation_enabled OR COALESCE(v_company_paused, false))
       AND v_open_req.trigger_type IN ('scheduled_30d', 'scheduled_90d') THEN
      RETURN jsonb_build_object(
        'settings', to_jsonb(v_settings),
        'activeRequest', NULL,
        'cooldownUntil', v_company_cooldown,
        'feedbackPaused', COALESCE(v_company_paused, false),
        'isPrimaryContact', v_profile.is_primary_feedback_contact
      );
    END IF;

    RETURN jsonb_build_object(
      'settings', to_jsonb(v_settings),
      'activeRequest', to_jsonb(v_open_req),
      'canSnooze', (v_open_req.snooze_count < 1),
      'cooldownUntil', v_company_cooldown,
      'feedbackPaused', COALESCE(v_company_paused, false),
      'isPrimaryContact', v_profile.is_primary_feedback_contact
    );
  END IF;

  -- No open request on this profile: check if eligible to auto-create one (only when not read-only)
  IF NOT p_read_only
     AND v_settings.automation_enabled
     AND NOT COALESCE(v_company_paused, false)
     AND v_profile.is_primary_feedback_contact
     AND COALESCE(v_profile.account_status, 'active') = 'active'
     AND COALESCE(v_profile.subscription_status, '') IN ('active', 'trialing', 'past_due')
     AND (v_company_cooldown IS NULL OR v_company_cooldown <= now())
  THEN
    -- Ensure no linked co-owner already holds an open request
    SELECT EXISTS (
      SELECT 1 FROM public.client_feedback_requests
      WHERE client_profile_id IN (SELECT public.get_company_profile_ids(p_client_profile_id))
        AND status IN ('pending', 'shown', 'snoozed')
    ) INTO v_company_has_open;

    v_active_days := EXTRACT(EPOCH FROM (now() - COALESCE(v_profile.contract_signed_at, v_profile.created_at))) / 86400.0;

    IF NOT v_company_has_open AND v_active_days >= v_settings.initial_trigger_days THEN
      SELECT EXISTS (
        SELECT 1 FROM public.client_feedback_submissions
        WHERE client_profile_id IN (SELECT public.get_company_profile_ids(p_client_profile_id))
      ) INTO v_has_prior_submission;

      v_trigger_type := CASE WHEN v_has_prior_submission THEN 'scheduled_90d' ELSE 'scheduled_30d' END;

      INSERT INTO public.client_feedback_requests (
        client_profile_id,
        trigger_type,
        status,
        eligible_at
      )
      VALUES (
        p_client_profile_id,
        v_trigger_type,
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
    'canSnooze', CASE WHEN v_open_req.id IS NOT NULL THEN (v_open_req.snooze_count < 1) ELSE false END,
    'cooldownUntil', v_company_cooldown,
    'feedbackPaused', COALESCE(v_company_paused, false),
    'isPrimaryContact', v_profile.is_primary_feedback_contact
  );
END;
$$;

-- ============================================================================
-- RPC 2: Mark invitation as actually shown in UI (impression tracking)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.record_feedback_invitation_shown(p_request_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_req public.client_feedback_requests%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_req FROM public.client_feedback_requests WHERE id = p_request_id;
  IF v_req.id IS NULL THEN
    RETURN;
  END IF;

  IF NOT (
    public.has_role(v_uid, 'admin')
    OR v_req.client_profile_id IN (SELECT public.get_accessible_client_profile_ids(v_uid))
  ) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  IF v_req.status IN ('pending', 'shown')
     OR (v_req.status = 'snoozed' AND (v_req.remind_at IS NULL OR v_req.remind_at <= now()))
  THEN
    UPDATE public.client_feedback_requests
    SET
      status = 'shown',
      first_shown_at = COALESCE(first_shown_at, now()),
      last_shown_at = now(),
      updated_at = now()
    WHERE id = p_request_id;
  END IF;
END;
$$;

-- ============================================================================
-- RPC 3: Remind Me Later (once, +7 days) or No Thanks (+90d cooldown)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.respond_to_feedback_invitation(
  p_request_id UUID,
  p_action TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_req public.client_feedback_requests%ROWTYPE;
  v_settings public.feedback_automation_settings%ROWTYPE;
  v_next_time TIMESTAMPTZ;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_action NOT IN ('remind_later', 'no_thanks') THEN
    RAISE EXCEPTION 'Invalid action: %', p_action;
  END IF;

  SELECT * INTO v_req FROM public.client_feedback_requests WHERE id = p_request_id;
  IF v_req.id IS NULL THEN
    RAISE EXCEPTION 'Feedback request not found';
  END IF;

  IF NOT (
    public.has_role(v_uid, 'admin')
    OR v_req.client_profile_id IN (SELECT public.get_accessible_client_profile_ids(v_uid))
  ) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  SELECT * INTO v_settings FROM public.feedback_automation_settings WHERE id = 'default';

  IF p_action = 'remind_later' THEN
    IF v_req.snooze_count >= 1 THEN
      RAISE EXCEPTION 'Reminder has already been snoozed once for this request';
    END IF;

    v_next_time := now() + make_interval(days => v_settings.snooze_days);

    UPDATE public.client_feedback_requests
    SET
      status = 'snoozed',
      snooze_count = snooze_count + 1,
      remind_at = v_next_time,
      first_shown_at = COALESCE(first_shown_at, now()),
      updated_at = now()
    WHERE id = p_request_id;

    RETURN jsonb_build_object('status', 'snoozed', 'remindAt', v_next_time);
  ELSE
    v_next_time := now() + make_interval(days => v_settings.decline_cooldown_days);

    UPDATE public.client_feedback_requests
    SET
      status = 'declined',
      responded_at = now(),
      first_shown_at = COALESCE(first_shown_at, now()),
      updated_at = now()
    WHERE id = p_request_id;

    -- Apply cooldown across company profiles (scheduled + milestone requests)
    UPDATE public.client_profiles
    SET
      feedback_cooldown_until = GREATEST(COALESCE(feedback_cooldown_until, now()), v_next_time),
      updated_at = now()
    WHERE id IN (SELECT public.get_company_profile_ids(v_req.client_profile_id));

    RETURN jsonb_build_object('status', 'declined', 'cooldownUntil', v_next_time);
  END IF;
END;
$$;

-- ============================================================================
-- RPC 4: Submit private feedback (idempotent, immediately saves, sets 90d cooldown)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.submit_client_feedback(
  p_client_profile_id UUID,
  p_rating INTEGER,
  p_comment TEXT DEFAULT NULL,
  p_wants_follow_up BOOLEAN DEFAULT false,
  p_request_id UUID DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_profile public.client_profiles%ROWTYPE;
  v_settings public.feedback_automation_settings%ROWTYPE;
  v_existing public.client_feedback_submissions%ROWTYPE;
  v_inserted public.client_feedback_submissions%ROWTYPE;
  v_req public.client_feedback_requests%ROWTYPE;
  v_rating_label TEXT;
  v_source TEXT := 'voluntary_link';
  v_follow_up_status TEXT;
  v_respondent_name TEXT;
  v_cooldown_until TIMESTAMPTZ;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5';
  END IF;

  IF NOT (
    public.has_role(v_uid, 'admin')
    OR p_client_profile_id IN (SELECT public.get_accessible_client_profile_ids(v_uid))
  ) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  -- Idempotency guard against double-clicks or retries
  IF p_idempotency_key IS NOT NULL AND char_length(trim(p_idempotency_key)) > 0 THEN
    SELECT * INTO v_existing
    FROM public.client_feedback_submissions
    WHERE idempotency_key = p_idempotency_key;
    IF v_existing.id IS NOT NULL THEN
      RETURN jsonb_build_object('submission', to_jsonb(v_existing), 'deduplicated', true);
    END IF;
  END IF;

  -- Deduplicate by request_id as well
  IF p_request_id IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.client_feedback_submissions
    WHERE request_id = p_request_id;
    IF v_existing.id IS NOT NULL THEN
      RETURN jsonb_build_object('submission', to_jsonb(v_existing), 'deduplicated', true);
    END IF;

    SELECT * INTO v_req FROM public.client_feedback_requests WHERE id = p_request_id;
    IF v_req.id IS NOT NULL THEN
      v_source := CASE WHEN v_req.trigger_type IN ('milestone', 'manual_admin') THEN 'milestone_request' ELSE 'automated_request' END;
    END IF;
  END IF;

  SELECT * INTO v_profile FROM public.client_profiles WHERE id = p_client_profile_id;
  SELECT * INTO v_settings FROM public.feedback_automation_settings WHERE id = 'default';

  v_rating_label := CASE p_rating
    WHEN 1 THEN 'Very Poor'
    WHEN 2 THEN 'Poor'
    WHEN 3 THEN 'Okay'
    WHEN 4 THEN 'Good'
    WHEN 5 THEN 'Excellent'
  END;

  v_follow_up_status := CASE WHEN (p_rating <= 3 OR COALESCE(p_wants_follow_up, false)) THEN 'open' ELSE 'not_needed' END;
  v_respondent_name := NULLIF(trim(COALESCE(v_profile.first_name, '') || ' ' || COALESCE(v_profile.last_name, '')), '');

  INSERT INTO public.client_feedback_submissions (
    client_profile_id,
    request_id,
    idempotency_key,
    submitted_by_user_id,
    respondent_name,
    respondent_email,
    rating,
    rating_label,
    comment,
    wants_follow_up,
    assigned_account_manager,
    follow_up_status,
    source
  )
  VALUES (
    p_client_profile_id,
    p_request_id,
    NULLIF(trim(COALESCE(p_idempotency_key, '')), ''),
    v_uid,
    COALESCE(v_respondent_name, v_profile.email),
    v_profile.email,
    p_rating,
    v_rating_label,
    NULLIF(trim(COALESCE(p_comment, '')), ''),
    COALESCE(p_wants_follow_up, false),
    v_profile.account_manager_name,
    v_follow_up_status,
    v_source
  )
  RETURNING * INTO v_inserted;

  -- Close any open request for this company so overlapping triggers never re-prompt
  UPDATE public.client_feedback_requests
  SET
    status = 'completed',
    responded_at = now(),
    first_shown_at = COALESCE(first_shown_at, now()),
    updated_at = now()
  WHERE client_profile_id IN (SELECT public.get_company_profile_ids(p_client_profile_id))
    AND status IN ('pending', 'shown', 'snoozed');

  -- Apply 90-day post-submit cooldown across company profiles
  v_cooldown_until := now() + make_interval(days => v_settings.post_submit_cooldown_days);
  UPDATE public.client_profiles
  SET
    feedback_cooldown_until = GREATEST(COALESCE(feedback_cooldown_until, now()), v_cooldown_until),
    updated_at = now()
  WHERE id IN (SELECT public.get_company_profile_ids(p_client_profile_id));

  RETURN jsonb_build_object(
    'submission', to_jsonb(v_inserted),
    'cooldownUntil', v_cooldown_until,
    'deduplicated', false
  );
END;
$$;

-- ============================================================================
-- RPC 5: Submit optional testimonial (separate from private feedback, never auto-published)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.submit_client_testimonial(
  p_client_profile_id UUID,
  p_testimonial_text TEXT,
  p_display_name TEXT,
  p_display_role TEXT DEFAULT NULL,
  p_display_company TEXT DEFAULT NULL,
  p_publish_permission_granted BOOLEAN DEFAULT false,
  p_feedback_submission_id UUID DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_profile public.client_profiles%ROWTYPE;
  v_settings public.feedback_automation_settings%ROWTYPE;
  v_existing public.client_testimonials%ROWTYPE;
  v_inserted public.client_testimonials%ROWTYPE;
  v_respondent_name TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_testimonial_text IS NULL OR char_length(trim(p_testimonial_text)) = 0 THEN
    RAISE EXCEPTION 'Testimonial text is required';
  END IF;

  IF p_display_name IS NULL OR char_length(trim(p_display_name)) = 0 THEN
    RAISE EXCEPTION 'Display name is required';
  END IF;

  IF NOT (
    public.has_role(v_uid, 'admin')
    OR p_client_profile_id IN (SELECT public.get_accessible_client_profile_ids(v_uid))
  ) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  IF p_idempotency_key IS NOT NULL AND char_length(trim(p_idempotency_key)) > 0 THEN
    SELECT * INTO v_existing
    FROM public.client_testimonials
    WHERE idempotency_key = p_idempotency_key;
    IF v_existing.id IS NOT NULL THEN
      RETURN jsonb_build_object('testimonial', to_jsonb(v_existing), 'deduplicated', true);
    END IF;
  END IF;

  SELECT * INTO v_profile FROM public.client_profiles WHERE id = p_client_profile_id;
  SELECT * INTO v_settings FROM public.feedback_automation_settings WHERE id = 'default';

  v_respondent_name := NULLIF(trim(COALESCE(v_profile.first_name, '') || ' ' || COALESCE(v_profile.last_name, '')), '');

  -- Always enters as 'pending_review'; submission NEVER auto-publishes
  INSERT INTO public.client_testimonials (
    client_profile_id,
    feedback_submission_id,
    idempotency_key,
    submitted_by_user_id,
    respondent_name,
    respondent_email,
    testimonial_text,
    display_name,
    display_role,
    display_company,
    publish_permission_granted,
    permission_wording,
    permission_version,
    permission_granted_at,
    status
  )
  VALUES (
    p_client_profile_id,
    p_feedback_submission_id,
    NULLIF(trim(COALESCE(p_idempotency_key, '')), ''),
    v_uid,
    COALESCE(v_respondent_name, v_profile.email),
    v_profile.email,
    trim(p_testimonial_text),
    trim(p_display_name),
    NULLIF(trim(COALESCE(p_display_role, '')), ''),
    NULLIF(trim(COALESCE(p_display_company, '')), ''),
    COALESCE(p_publish_permission_granted, false),
    v_settings.permission_text,
    v_settings.permission_version,
    CASE WHEN COALESCE(p_publish_permission_granted, false) THEN now() ELSE NULL END,
    'pending_review'
  )
  RETURNING * INTO v_inserted;

  RETURN jsonb_build_object('testimonial', to_jsonb(v_inserted), 'deduplicated', false);
END;
$$;

-- ============================================================================
-- RPC 6: Admin milestone request trigger (respects cooldowns, pause & dedupe)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_trigger_milestone_feedback(
  p_client_profile_id UUID,
  p_milestone_label TEXT DEFAULT 'Project Milestone Completed'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_settings public.feedback_automation_settings%ROWTYPE;
  v_profile public.client_profiles%ROWTYPE;
  v_company_paused BOOLEAN;
  v_company_cooldown TIMESTAMPTZ;
  v_existing_open public.client_feedback_requests%ROWTYPE;
  v_inserted public.client_feedback_requests%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin') THEN
    RAISE EXCEPTION 'Administrator privileges required';
  END IF;

  SELECT * INTO v_settings FROM public.feedback_automation_settings WHERE id = 'default';
  IF NOT v_settings.automation_enabled THEN
    RETURN jsonb_build_object(
      'created', false,
      'reason', 'global_disabled',
      'message', 'Feedback automation is currently disabled globally.'
    );
  END IF;

  SELECT * INTO v_profile FROM public.client_profiles WHERE id = p_client_profile_id;
  IF v_profile.id IS NULL THEN
    RAISE EXCEPTION 'Client profile not found';
  END IF;

  SELECT
    bool_or(feedback_paused),
    MAX(feedback_cooldown_until)
  INTO v_company_paused, v_company_cooldown
  FROM public.client_profiles
  WHERE id IN (SELECT public.get_company_profile_ids(p_client_profile_id));

  IF COALESCE(v_company_paused, false) THEN
    RETURN jsonb_build_object(
      'created', false,
      'reason', 'account_paused',
      'message', 'Feedback requests are paused for this client account.'
    );
  END IF;

  IF NOT v_profile.is_primary_feedback_contact THEN
    RETURN jsonb_build_object(
      'created', false,
      'reason', 'not_primary_contact',
      'message', 'This user is not the designated primary feedback contact for the company.'
    );
  END IF;

  -- Cooldowns apply across BOTH scheduled and milestone requests
  IF v_company_cooldown IS NOT NULL AND v_company_cooldown > now() THEN
    RETURN jsonb_build_object(
      'created', false,
      'reason', 'cooldown_active',
      'cooldownUntil', v_company_cooldown,
      'message', 'Client is currently in cooldown until ' || to_char(v_company_cooldown AT TIME ZONE 'UTC', 'Mon DD, YYYY') || '.'
    );
  END IF;

  -- Deduplicate overlapping triggers across the company
  SELECT * INTO v_existing_open
  FROM public.client_feedback_requests
  WHERE client_profile_id IN (SELECT public.get_company_profile_ids(p_client_profile_id))
    AND status IN ('pending', 'shown', 'snoozed')
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_existing_open.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'created', false,
      'reason', 'already_open',
      'request', to_jsonb(v_existing_open),
      'message', 'An active feedback invitation already exists for this client.'
    );
  END IF;

  INSERT INTO public.client_feedback_requests (
    client_profile_id,
    trigger_type,
    milestone_label,
    status,
    eligible_at,
    triggered_by
  )
  VALUES (
    p_client_profile_id,
    'milestone',
    NULLIF(trim(COALESCE(p_milestone_label, '')), ''),
    'pending',
    now(),
    v_uid
  )
  RETURNING * INTO v_inserted;

  RETURN jsonb_build_object(
    'created', true,
    'request', to_jsonb(v_inserted),
    'message', 'Milestone feedback invitation queued for client dashboard.'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_or_evaluate_client_feedback_state(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_feedback_invitation_shown(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_feedback_invitation(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_client_feedback(UUID, INTEGER, TEXT, BOOLEAN, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_client_testimonial(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_trigger_milestone_feedback(UUID, TEXT) TO authenticated;
