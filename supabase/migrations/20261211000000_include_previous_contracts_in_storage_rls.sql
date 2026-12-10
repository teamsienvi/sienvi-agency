-- Extend get_authorized_contract_storage_keys so authenticated clients can also
-- generate signed URLs for their archived (`previousContractUrl`) agreements and
-- per-subscription proposal / archived documents under private `contracts` bucket RLS.

CREATE OR REPLACE FUNCTION public.get_authorized_contract_storage_keys(_user_id uuid DEFAULT auth.uid())
RETURNS SETOF text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_target uuid := COALESCE(_user_id, v_caller);
BEGIN
  IF v_caller IS NULL AND COALESCE(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    RETURN;
  END IF;

  -- IDENTITY ESCALATION GUARD:
  IF v_caller IS NOT NULL AND v_target IS DISTINCT FROM v_caller THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = v_caller AND role = 'admin'::public.app_role
    ) AND COALESCE(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
      RAISE EXCEPTION 'Access denied: cannot enumerate storage keys of another user';
    END IF;
  END IF;

  RETURN QUERY
    -- 1. Active contract documents from client_profiles (primary and linked)
    SELECT NULLIF(split_part(split_part(contract_details->>'uploadedContractUrl', '/contracts/', 2), '?', 1), '')
    FROM public.client_profiles
    WHERE id IN (SELECT public.get_accessible_client_profile_ids(v_target))
      AND contract_details->>'uploadedContractUrl' IS NOT NULL

    UNION

    -- 2. Proposal documents from client_profiles (primary and linked)
    SELECT NULLIF(split_part(split_part(contract_details->>'uploadedProposalUrl', '/contracts/', 2), '?', 1), '')
    FROM public.client_profiles
    WHERE id IN (SELECT public.get_accessible_client_profile_ids(v_target))
      AND contract_details->>'uploadedProposalUrl' IS NOT NULL

    UNION

    -- 3. Archived / previous contract documents from client_profiles (primary and linked)
    SELECT NULLIF(split_part(split_part(contract_details->>'previousContractUrl', '/contracts/', 2), '?', 1), '')
    FROM public.client_profiles
    WHERE id IN (SELECT public.get_accessible_client_profile_ids(v_target))
      AND contract_details->>'previousContractUrl' IS NOT NULL

    UNION

    -- 4. Per-subscription contract documents
    SELECT NULLIF(split_part(split_part(cs.contract_details->>'uploadedContractUrl', '/contracts/', 2), '?', 1), '')
    FROM public.client_subscriptions cs
    WHERE cs.client_profile_id IN (SELECT public.get_accessible_client_profile_ids(v_target))
      AND cs.contract_details->>'uploadedContractUrl' IS NOT NULL

    UNION

    -- 5. Per-subscription proposal documents
    SELECT NULLIF(split_part(split_part(cs.contract_details->>'uploadedProposalUrl', '/contracts/', 2), '?', 1), '')
    FROM public.client_subscriptions cs
    WHERE cs.client_profile_id IN (SELECT public.get_accessible_client_profile_ids(v_target))
      AND cs.contract_details->>'uploadedProposalUrl' IS NOT NULL

    UNION

    -- 6. Per-subscription archived / previous contract documents
    SELECT NULLIF(split_part(split_part(cs.contract_details->>'previousContractUrl', '/contracts/', 2), '?', 1), '')
    FROM public.client_subscriptions cs
    WHERE cs.client_profile_id IN (SELECT public.get_accessible_client_profile_ids(v_target))
      AND cs.contract_details->>'previousContractUrl' IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.get_authorized_contract_storage_keys(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.get_authorized_contract_storage_keys(uuid) TO authenticated, service_role;
