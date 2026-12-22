-- UniMarket Schema Migration 005
-- Hybrid University Email Domain Management, Strict Exact Matching,
-- Verified University Immutability, and Admin Audit Trail.
-- Additive & backward-compatible with migrations 001–004.

-- 1. Normalized, auditable university_domains table
CREATE TABLE IF NOT EXISTS public.university_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id uuid NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  domain text NOT NULL UNIQUE
    CHECK (domain = lower(trim(domain)) AND domain ~ '^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$'),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_university_domains_uni ON public.university_domains (university_id);
CREATE INDEX IF NOT EXISTS idx_university_domains_active ON public.university_domains (domain, is_active);

-- 2. Immutable audit log for every domain change
CREATE TABLE IF NOT EXISTS public.university_domain_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  domain_id uuid REFERENCES public.university_domains(id) ON DELETE SET NULL,
  university_id uuid NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  domain text NOT NULL,
  action text NOT NULL CHECK (action IN ('created', 'updated', 'activated', 'deactivated', 'deleted')),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  details text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_domain_audit_created ON public.university_domain_audit_logs (created_at DESC);

-- Enable strict RLS (admin-only read/write; regular users never read/modify directly)
ALTER TABLE public.university_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.university_domain_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "university_domains_admin_all" ON public.university_domains;
CREATE POLICY "university_domains_admin_all"
  ON public.university_domains FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "domain_audit_admin_select" ON public.university_domain_audit_logs;
CREATE POLICY "domain_audit_admin_select"
  ON public.university_domain_audit_logs FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "domain_audit_admin_insert" ON public.university_domain_audit_logs;
CREATE POLICY "domain_audit_admin_insert"
  ON public.university_domain_audit_logs FOR INSERT
  WITH CHECK (public.is_admin());

-- Helper: generic email provider check (never auto-verify student affiliation)
CREATE OR REPLACE FUNCTION public.is_generic_email_domain(p_domain text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT lower(trim(p_domain)) = ANY (ARRAY[
    'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com',
    'yahoo.com', 'ymail.com', 'icloud.com', 'me.com', 'mail.ru', 'inbox.ru', 'bk.ru',
    'list.ru', 'yandex.ru', 'yandex.com', 'proton.me', 'protonmail.com', 'aol.com'
  ]);
$$;

-- Sync active domains back into universities.email_domains for backward compatibility
CREATE OR REPLACE FUNCTION public.sync_university_domains_array()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uni_id uuid := COALESCE(NEW.university_id, OLD.university_id);
BEGIN
  UPDATE public.universities u
  SET email_domains = COALESCE(
    (SELECT array_agg(d.domain ORDER BY d.domain)
     FROM public.university_domains d
     WHERE d.university_id = v_uni_id AND d.is_active = true),
    '{}'::text[]
  )
  WHERE u.id = v_uni_id;

  IF TG_OP = 'UPDATE' AND OLD.university_id IS DISTINCT FROM NEW.university_id THEN
    UPDATE public.universities u
    SET email_domains = COALESCE(
      (SELECT array_agg(d.domain ORDER BY d.domain)
       FROM public.university_domains d
       WHERE d.university_id = OLD.university_id AND d.is_active = true),
      '{}'::text[]
    )
    WHERE u.id = OLD.university_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_uni_domains ON public.university_domains;
CREATE TRIGGER trg_sync_uni_domains
  AFTER INSERT OR UPDATE OR DELETE ON public.university_domains
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_university_domains_array();

-- Audit trigger recording admin, action, affected university/domain, and timestamp
CREATE OR REPLACE FUNCTION public.audit_university_domain_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_action text;
  v_details text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_action := 'created';
    v_details := 'Added domain';
    INSERT INTO public.university_domain_audit_logs (domain_id, university_id, domain, action, actor_id, details)
    VALUES (NEW.id, NEW.university_id, NEW.domain, v_action, COALESCE(auth.uid(), NEW.created_by), v_details);
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.is_active IS DISTINCT FROM NEW.is_active AND OLD.domain = NEW.domain THEN
      v_action := CASE WHEN NEW.is_active THEN 'activated' ELSE 'deactivated' END;
      v_details := CASE WHEN NEW.is_active THEN 'Activated domain' ELSE 'Deactivated domain' END;
    ELSE
      v_action := 'updated';
      v_details := 'Changed from ' || OLD.domain || ' to ' || NEW.domain;
    END IF;
    INSERT INTO public.university_domain_audit_logs (domain_id, university_id, domain, action, actor_id, details)
    VALUES (NEW.id, NEW.university_id, NEW.domain, v_action, COALESCE(auth.uid(), NEW.updated_by), v_details);
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.university_domain_audit_logs (domain_id, university_id, domain, action, actor_id, details)
    VALUES (NULL, OLD.university_id, OLD.domain, 'deleted', auth.uid(), 'Deleted domain');
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_uni_domains ON public.university_domains;
CREATE TRIGGER trg_audit_uni_domains
  AFTER INSERT OR UPDATE OR DELETE ON public.university_domains
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_university_domain_change();

-- Backfill any pre-existing universities.email_domains values safely
INSERT INTO public.university_domains (university_id, domain, is_active)
SELECT u.id, lower(trim(ltrim(d, '@'))), true
FROM public.universities u,
     unnest(u.email_domains) AS d
WHERE lower(trim(ltrim(d, '@'))) ~ '^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$'
ON CONFLICT (domain) DO NOTHING;

-- 3. Strengthen profile protection: non-admins cannot alter role, verification_status,
--    OR university_id once already verified.
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Users cannot modify their own role' USING ERRCODE = '42501';
    END IF;
    IF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
      RAISE EXCEPTION 'Users cannot modify their own verification_status' USING ERRCODE = '42501';
    END IF;
    IF OLD.verification_status = 'verified' AND NEW.university_id IS DISTINCT FROM OLD.university_id THEN
      RAISE EXCEPTION 'Verified students cannot change their university without admin approval' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 4. Update request_or_auto_verify RPC: STRICT EXACT active domain match, no wildcards,
--    reject generic email providers, require confirmed email ownership.
CREATE OR REPLACE FUNCTION public.request_or_auto_verify(
  p_university_id uuid,
  p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed_at timestamptz;
  v_email_domain text;
  v_is_match boolean := false;
  v_req_id uuid;
  v_current_status text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  SELECT verification_status INTO v_current_status
  FROM public.profiles
  WHERE id = v_uid;

  IF v_current_status = 'verified' THEN
    RETURN jsonb_build_object('status', 'verified', 'method', 'email');
  END IF;

  IF v_current_status = 'pending' THEN
    RAISE EXCEPTION 'A verification request is already pending review' USING ERRCODE = '22023';
  END IF;

  SELECT email, email_confirmed_at
    INTO v_email, v_confirmed_at
  FROM auth.users
  WHERE id = v_uid;

  IF NOT EXISTS (SELECT 1 FROM public.universities WHERE id = p_university_id AND is_active = true) THEN
    RAISE EXCEPTION 'University not found' USING ERRCODE = '22023';
  END IF;

  v_email_domain := lower(trim(split_part(COALESCE(v_email, ''), '@', 2)));

  -- Strict EXACT domain match against active admin-approved university_domains only.
  -- Generic providers and subdomains are NEVER auto-matched.
  IF v_confirmed_at IS NOT NULL
     AND v_email_domain <> ''
     AND NOT public.is_generic_email_domain(v_email_domain)
  THEN
    SELECT EXISTS (
      SELECT 1 FROM public.university_domains d
      WHERE d.university_id = p_university_id
        AND d.is_active = true
        AND d.domain = v_email_domain
    ) INTO v_is_match;
  END IF;

  IF v_is_match THEN
    INSERT INTO public.verification_requests (user_id, university_id, method, note, status)
    VALUES (v_uid, p_university_id, 'email', COALESCE(NULLIF(trim(p_note), ''), 'Auto-verified by approved university email domain'), 'approved')
    RETURNING id INTO v_req_id;

    UPDATE public.profiles
      SET university_id = p_university_id,
          verification_status = 'verified'
    WHERE id = v_uid;

    RETURN jsonb_build_object('status', 'verified', 'method', 'email', 'request_id', v_req_id);
  ELSE
    INSERT INTO public.verification_requests (user_id, university_id, method, note, status)
    VALUES (v_uid, p_university_id, 'manual', left(COALESCE(p_note, ''), 1000), 'pending')
    RETURNING id INTO v_req_id;

    UPDATE public.profiles
      SET university_id = p_university_id,
          verification_status = 'pending'
    WHERE id = v_uid;

    RETURN jsonb_build_object('status', 'pending', 'method', 'manual', 'request_id', v_req_id);
  END IF;
END;
$$;

-- 5. Safe authenticated helper for VerifyPage to check if the current user's email
--    matches an active approved university domain (never exposes full domain table).
CREATE OR REPLACE FUNCTION public.check_my_email_domain()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed_at timestamptz;
  v_domain text;
  v_is_generic boolean;
  v_uni jsonb := NULL;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  SELECT email, email_confirmed_at INTO v_email, v_confirmed_at
  FROM auth.users WHERE id = v_uid;

  v_domain := lower(trim(split_part(COALESCE(v_email, ''), '@', 2)));
  v_is_generic := public.is_generic_email_domain(v_domain);

  IF v_domain <> '' AND NOT v_is_generic THEN
    SELECT to_jsonb(u) INTO v_uni
    FROM public.university_domains d
    JOIN public.universities u ON u.id = d.university_id
    WHERE d.domain = v_domain AND d.is_active = true AND u.is_active = true
    LIMIT 1;
  END IF;

  RETURN jsonb_build_object(
    'email', v_email,
    'domain', v_domain,
    'email_confirmed', (v_confirmed_at IS NOT NULL),
    'is_generic', v_is_generic,
    'matched_university', v_uni
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_my_email_domain() TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.university_domains TO authenticated;
GRANT SELECT, INSERT ON public.university_domain_audit_logs TO authenticated;
