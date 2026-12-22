-- UniMarket Schema Migration 006
-- Strict University Student Email Only Registration Enforcement
-- Enforces active admin-approved university domains at the Supabase Auth boundary
-- (BEFORE INSERT ON auth.users trigger + Before User Created Auth Hook function),
-- blocks generic email providers from creating accounts or verification requests,
-- and preserves all existing users, login, email confirmation, password recovery,
-- admin domain management, audit logs, and RLS policies.

-- 1. Align generic/personal email provider list across SQL, local backend, and frontend
CREATE OR REPLACE FUNCTION public.is_generic_email_domain(p_domain text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT lower(trim(ltrim(COALESCE(p_domain, ''), '@'))) = ANY (ARRAY[
    'gmail.com', 'googlemail.com',
    'outlook.com', 'hotmail.com', 'live.com', 'msn.com',
    'yahoo.com', 'ymail.com',
    'icloud.com', 'me.com', 'mac.com',
    'mail.ru', 'inbox.ru', 'bk.ru', 'list.ru',
    'yandex.ru', 'yandex.com',
    'proton.me', 'protonmail.com', 'pm.me',
    'aol.com', 'zoho.com', 'gmx.com', 'gmx.net',
    'mail.com', 'fastmail.com', 'tutanota.com', 'tuta.com'
  ]);
$$;

-- 2. Strict email format extraction & domain normalization helper
CREATE OR REPLACE FUNCTION public.extract_valid_email_domain(p_email text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_trimmed text;
  v_at_pos integer;
  v_local text;
  v_domain text;
BEGIN
  v_trimmed := trim(COALESCE(p_email, ''));
  IF v_trimmed = '' OR length(v_trimmed) > 254 OR v_trimmed ~ '\s' THEN
    RETURN NULL;
  END IF;

  -- Must contain exactly one '@'
  IF array_length(string_to_array(v_trimmed, '@'), 1) IS DISTINCT FROM 2 THEN
    RETURN NULL;
  END IF;

  v_at_pos := position('@' IN v_trimmed);
  v_local := substring(v_trimmed FROM 1 FOR v_at_pos - 1);
  v_domain := lower(substring(v_trimmed FROM v_at_pos + 1));

  IF v_local = ''
     OR length(v_local) > 64
     OR left(v_local, 1) = '.'
     OR right(v_local, 1) = '.'
     OR position('..' IN v_local) > 0
     OR v_local !~ '^[a-zA-Z0-9.!#$%&''*+/=?^_`{|}~-]+$' THEN
    RETURN NULL;
  END IF;

  IF v_domain = '' OR length(v_domain) > 253 OR position('..' IN v_domain) > 0 THEN
    RETURN NULL;
  END IF;

  IF v_domain !~ '^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$' THEN
    RETURN NULL;
  END IF;

  RETURN v_domain;
END;
$$;

-- 3. Prevent generic email providers from ever being added to public.university_domains
CREATE OR REPLACE FUNCTION public.prevent_generic_university_domain()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.domain := lower(trim(ltrim(COALESCE(NEW.domain, ''), '@')));
  IF public.is_generic_email_domain(NEW.domain) THEN
    RAISE EXCEPTION 'Generic email provider domains cannot be registered as university domains'
      USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_generic_uni_domain ON public.university_domains;
CREATE TRIGGER trg_prevent_generic_uni_domain
  BEFORE INSERT OR UPDATE ON public.university_domains
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_generic_university_domain();

-- 4. Single authoritative registration email validator
--    Checks strict format, blocks generic providers, and requires an EXACT,
--    case-insensitive match in public.university_domains (is_active = true)
--    belonging to an active university (universities.is_active = true).
--    No wildcards, no substring matching, no implicit subdomain matching.
CREATE OR REPLACE FUNCTION public.validate_registration_email(p_email text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_domain text;
  v_uni jsonb;
BEGIN
  v_domain := public.extract_valid_email_domain(p_email);
  IF v_domain IS NULL THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'malformed_email',
      'matched_university', NULL
    );
  END IF;

  IF public.is_generic_email_domain(v_domain) THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'generic_provider',
      'matched_university', NULL
    );
  END IF;

  SELECT jsonb_build_object(
    'id', u.id,
    'name', u.name,
    'short_name', u.short_name
  )
  INTO v_uni
  FROM public.university_domains d
  JOIN public.universities u ON u.id = d.university_id
  WHERE d.domain = v_domain
    AND d.is_active = true
    AND u.is_active = true
  LIMIT 1;

  IF v_uni IS NULL THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'unapproved_domain',
      'matched_university', NULL
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'reason', 'ok',
    'matched_university', v_uni
  );
END;
$$;

-- 5. Safe public pre-check RPC for the registration UI (never exposes the domain table)
CREATE OR REPLACE FUNCTION public.check_registration_email_domain(p_email text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.validate_registration_email(p_email);
$$;

GRANT EXECUTE ON FUNCTION public.check_registration_email_domain(text) TO anon, authenticated;

-- 6. Database-level Auth boundary enforcement: BEFORE INSERT ON auth.users
--    Blocks ALL new user creations (frontend, direct Supabase Auth API, or OAuth)
--    whose email does not match an active approved university domain.
--    Because this is BEFORE INSERT, rejected signups abort the transaction cleanly:
--    NO auth.users row, NO profiles row, NO verification_requests row is created.
--    Existing users, login, email confirmation, and password recovery are unaffected.
CREATE OR REPLACE FUNCTION public.enforce_university_email_on_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_check jsonb;
  v_reason text;
BEGIN
  v_check := public.validate_registration_email(NEW.email);
  IF NOT COALESCE((v_check ->> 'allowed')::boolean, false) THEN
    v_reason := COALESCE(v_check ->> 'reason', 'unapproved_domain');
    IF v_reason = 'malformed_email' THEN
      RAISE EXCEPTION 'INVALID_EMAIL: Please enter a valid university email address.'
        USING ERRCODE = '22023';
    ELSE
      RAISE EXCEPTION 'UNIVERSITY_EMAIL_REQUIRED: UniMarket registration is restricted to official university student email addresses.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_university_email_on_signup ON auth.users;
CREATE TRIGGER trg_enforce_university_email_on_signup
  BEFORE INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_university_email_on_signup();

-- 7. Official Supabase Auth "Before User Created" Hook function (optional HTTP 403 hook)
--    Can be enabled in Supabase Dashboard -> Authentication -> Hooks -> Before User Created
--    for clean HTTP 403 responses in addition to the database-level trigger guarantee above.
CREATE OR REPLACE FUNCTION public.hook_before_user_created(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text;
  v_check jsonb;
  v_reason text;
BEGIN
  v_email := COALESCE(event -> 'user' ->> 'email', '');
  v_check := public.validate_registration_email(v_email);

  IF NOT COALESCE((v_check ->> 'allowed')::boolean, false) THEN
    v_reason := COALESCE(v_check ->> 'reason', 'unapproved_domain');
    RETURN jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', CASE WHEN v_reason = 'malformed_email' THEN 400 ELSE 403 END,
        'message', CASE
          WHEN v_reason = 'malformed_email'
            THEN 'INVALID_EMAIL: Please enter a valid university email address.'
          ELSE 'UNIVERSITY_EMAIL_REQUIRED: UniMarket registration is restricted to official university student email addresses.'
        END
      )
    );
  END IF;

  RETURN '{}'::jsonb;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.hook_before_user_created(jsonb) FROM authenticated, anon, public;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
    GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
    GRANT EXECUTE ON FUNCTION public.hook_before_user_created(jsonb) TO supabase_auth_admin;
  END IF;
END
$$;

-- 8. Block generic email providers from creating verification requests
--    (protects against legacy generic-email accounts submitting manual verification requests).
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

  v_email_domain := public.extract_valid_email_domain(v_email);

  IF v_email_domain IS NULL OR public.is_generic_email_domain(v_email_domain) THEN
    RAISE EXCEPTION 'UNIVERSITY_EMAIL_REQUIRED: Generic email providers cannot submit student verification requests.'
      USING ERRCODE = '42501';
  END IF;

  IF v_confirmed_at IS NOT NULL THEN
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
