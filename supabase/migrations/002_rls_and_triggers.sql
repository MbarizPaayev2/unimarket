-- UniMarket Schema Migration 002
-- Row Level Security (RLS), triggers, and SECURITY DEFINER RPCs.

-- Helper functions
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_verified_student()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND verification_status = 'verified'
  );
$$;

-- Trigger: create a profile when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_first_name text;
  v_uni_id uuid;
BEGIN
  v_first_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'first_name'), ''),
    split_part(COALESCE(NEW.email, 'Student'), '@', 1)
  );
  BEGIN
    v_uni_id := NULLIF(NEW.raw_user_meta_data ->> 'university_id', '')::uuid;
  EXCEPTION WHEN others THEN
    v_uni_id := NULL;
  END;

  INSERT INTO public.profiles (id, first_name, university_id, verification_status, role)
  VALUES (NEW.id, left(v_first_name, 80), v_uni_id, 'none', 'user')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Trigger: prevent users from changing their own role or verification_status
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow privileged server-side calls (postgres/service_role where auth.uid() IS NULL)
  -- and admins to modify role or verification_status.
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Users cannot modify their own role' USING ERRCODE = '42501';
    END IF;
    IF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
      RAISE EXCEPTION 'Users cannot modify their own verification_status' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_sensitive_fields();

-- Enable RLS on every table
ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- UNIVERSITIES
CREATE POLICY "universities_public_read"
  ON public.universities FOR SELECT
  USING (is_active = true OR public.is_admin());

CREATE POLICY "universities_admin_insert"
  ON public.universities FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "universities_admin_update"
  ON public.universities FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "universities_admin_delete"
  ON public.universities FOR DELETE
  USING (public.is_admin());

-- CATEGORIES
CREATE POLICY "categories_public_read"
  ON public.categories FOR SELECT
  USING (true);

CREATE POLICY "categories_admin_insert"
  ON public.categories FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "categories_admin_update"
  ON public.categories FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "categories_admin_delete"
  ON public.categories FOR DELETE
  USING (public.is_admin());

-- PROFILES (never publicly selectable; public reads go through public_profiles view)
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  WITH CHECK (id = auth.uid() AND role = 'user' AND verification_status = 'none');

CREATE POLICY "profiles_update_own_or_admin"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_delete_own_or_admin"
  ON public.profiles FOR DELETE
  USING (id = auth.uid() OR public.is_admin());

-- LISTINGS
CREATE POLICY "listings_select_policy"
  ON public.listings FOR SELECT
  USING (
    status IN ('active', 'reserved')
    OR seller_id = auth.uid()
    OR public.is_admin()
  );

CREATE POLICY "listings_insert_verified_only"
  ON public.listings FOR INSERT
  WITH CHECK (
    public.is_verified_student()
    AND seller_id = auth.uid()
    AND is_demo = false
    AND status = 'active'
  );

CREATE POLICY "listings_update_owner_or_admin"
  ON public.listings FOR UPDATE
  USING (seller_id = auth.uid() OR public.is_admin())
  WITH CHECK (
    (seller_id = auth.uid() AND is_demo = false AND status IN ('active', 'reserved', 'closed'))
    OR public.is_admin()
  );

CREATE POLICY "listings_delete_owner_or_admin"
  ON public.listings FOR DELETE
  USING (seller_id = auth.uid() OR public.is_admin());

-- LISTING IMAGES
CREATE POLICY "listing_images_select_policy"
  ON public.listing_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id
        AND (l.status IN ('active', 'reserved') OR l.seller_id = auth.uid() OR public.is_admin())
    )
  );

CREATE POLICY "listing_images_insert_owner"
  ON public.listing_images FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id AND l.seller_id = auth.uid()
    )
  );

CREATE POLICY "listing_images_update_owner"
  ON public.listing_images FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id AND (l.seller_id = auth.uid() OR public.is_admin())
    )
  );

CREATE POLICY "listing_images_delete_owner"
  ON public.listing_images FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id AND (l.seller_id = auth.uid() OR public.is_admin())
    )
  );

-- FAVORITES
CREATE POLICY "favorites_select_own"
  ON public.favorites FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "favorites_insert_own"
  ON public.favorites FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "favorites_delete_own"
  ON public.favorites FOR DELETE
  USING (user_id = auth.uid());

-- CONVERSATIONS (strictly buyer & seller only)
CREATE POLICY "conversations_select_participants"
  ON public.conversations FOR SELECT
  USING (buyer_id = auth.uid() OR seller_id = auth.uid());

CREATE POLICY "conversations_insert_verified_buyer"
  ON public.conversations FOR INSERT
  WITH CHECK (
    public.is_verified_student()
    AND buyer_id = auth.uid()
    AND buyer_id <> seller_id
    AND EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id
        AND l.seller_id = seller_id
        AND l.is_demo = false
        AND l.status IN ('active', 'reserved')
    )
  );

-- MESSAGES (strictly participants of the conversation)
CREATE POLICY "messages_select_participants"
  ON public.messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid())
    )
  );

CREATE POLICY "messages_insert_participants"
  ON public.messages FOR INSERT
  WITH CHECK (
    public.is_verified_student()
    AND sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid())
    )
  );

CREATE POLICY "messages_update_read_at_recipient"
  ON public.messages FOR UPDATE
  USING (
    sender_id <> auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid())
    )
  )
  WITH CHECK (
    sender_id <> auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid())
    )
  );

-- VERIFICATION REQUESTS
CREATE POLICY "verification_requests_select_own_or_admin"
  ON public.verification_requests FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "verification_requests_insert_own"
  ON public.verification_requests FOR INSERT
  WITH CHECK (user_id = auth.uid() AND status = 'pending' AND reviewed_by IS NULL);

CREATE POLICY "verification_requests_update_admin"
  ON public.verification_requests FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- REPORTS
CREATE POLICY "reports_select_own_or_admin"
  ON public.reports FOR SELECT
  USING (reporter_id = auth.uid() OR public.is_admin());

CREATE POLICY "reports_insert_authenticated"
  ON public.reports FOR INSERT
  WITH CHECK (reporter_id = auth.uid() AND status = 'open');

CREATE POLICY "reports_update_admin"
  ON public.reports FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================
-- SECURITY DEFINER RPCs
-- ============================================================

-- Request verification or auto-verify if confirmed email matches university's email_domains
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
  v_domains text[];
  v_is_match boolean := false;
  v_req_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  SELECT email, email_confirmed_at
    INTO v_email, v_confirmed_at
  FROM auth.users
  WHERE id = v_uid;

  SELECT email_domains
    INTO v_domains
  FROM public.universities
  WHERE id = p_university_id AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'University not found' USING ERRCODE = '22023';
  END IF;

  v_email_domain := lower(split_part(COALESCE(v_email, ''), '@', 2));

  IF v_confirmed_at IS NOT NULL AND array_length(v_domains, 1) IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM unnest(v_domains) AS d
      WHERE lower(trim(ltrim(d, '@'))) = v_email_domain
         OR v_email_domain LIKE '%.' || lower(trim(ltrim(d, '@')))
    ) INTO v_is_match;
  END IF;

  -- Cancel previous pending requests for this user
  UPDATE public.verification_requests
    SET status = 'rejected'
  WHERE user_id = v_uid AND status = 'pending';

  IF v_is_match THEN
    INSERT INTO public.verification_requests (user_id, university_id, method, note, status)
    VALUES (v_uid, p_university_id, 'email', COALESCE(p_note, 'Auto-verified by university email domain'), 'approved')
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

GRANT EXECUTE ON FUNCTION public.request_or_auto_verify(uuid, text) TO authenticated;

-- Admin approve or reject a verification request
CREATE OR REPLACE FUNCTION public.admin_review_verification(
  p_request_id uuid,
  p_decision text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_uni_id uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid decision' USING ERRCODE = '22023';
  END IF;

  SELECT user_id, university_id INTO v_user_id, v_uni_id
  FROM public.verification_requests
  WHERE id = p_request_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.verification_requests
    SET status = p_decision,
        reviewed_by = auth.uid()
  WHERE id = p_request_id;

  UPDATE public.profiles
    SET verification_status = CASE WHEN p_decision = 'approved' THEN 'verified' ELSE 'rejected' END,
        university_id = CASE WHEN p_decision = 'approved' THEN v_uni_id ELSE university_id END
  WHERE id = v_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_review_verification(uuid, text) TO authenticated;

-- Admin one-click delete all demo listings
CREATE OR REPLACE FUNCTION public.admin_delete_demo_listings()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.listings WHERE is_demo = true;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_delete_demo_listings() TO authenticated;

-- Self-service account deletion (deletes auth.users row, cascading profile & data)
CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  DELETE FROM auth.users WHERE id = v_uid;
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;

-- Safe view for public listing cards joined with university, category & public seller info
-- (Uses RLS on underlying tables.)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.universities, public.categories, public.listings, public.listing_images TO anon, authenticated;
GRANT ALL ON public.profiles, public.listings, public.listing_images, public.favorites, public.conversations, public.messages, public.verification_requests, public.reports TO authenticated;
