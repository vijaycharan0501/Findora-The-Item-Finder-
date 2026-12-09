-- FINDORA Migration 002: Row Level Security (RLS) Policies
-- Run this SECOND in the Supabase SQL Editor (after 001_create_tables.sql).

-- ============================================================================
-- 1. Enable RLS on all application tables
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

-- Defense-in-depth: prevent anonymous users from accessing private tables directly
REVOKE ALL ON public.profiles FROM anon;
REVOKE ALL ON public.item_verifications FROM anon;
REVOKE ALL ON public.claims FROM anon;

-- ============================================================================
-- 2. Recursion-safe SECURITY DEFINER helper functions for RLS checks
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_item_owner(target_item_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.items
    WHERE id = target_item_id
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_claimable_item(target_item_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.items
    WHERE id = target_item_id
      AND status = 'active'
      AND user_id <> auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.user_has_claim_on_item(target_item_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.claims
    WHERE item_id = target_item_id
      AND claimant_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_item_owner(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_claimable_item(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.user_has_claim_on_item(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_item_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_claimable_item(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.user_has_claim_on_item(uuid) TO authenticated;

-- ============================================================================
-- 3. Profiles Policies (Users read & update only their own profile)
-- ============================================================================
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ============================================================================
-- 4. Items Policies
--    - Public users view only safe, active items
--    - Owners view & manage all of their own items
--    - Claimants can still view items they submitted a claim on
-- ============================================================================
DROP POLICY IF EXISTS "Anyone can view lost and found items" ON public.items;
DROP POLICY IF EXISTS "Public users can view active items" ON public.items;
CREATE POLICY "Public users can view active items"
  ON public.items
  FOR SELECT
  TO anon, authenticated
  USING (status = 'active');

DROP POLICY IF EXISTS "Owners can view all their own items" ON public.items;
CREATE POLICY "Owners can view all their own items"
  ON public.items
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Claimants can view items they claimed" ON public.items;
CREATE POLICY "Claimants can view items they claimed"
  ON public.items
  FOR SELECT
  TO authenticated
  USING (public.user_has_claim_on_item(id));

DROP POLICY IF EXISTS "Authenticated users can create their own items" ON public.items;
CREATE POLICY "Authenticated users can create their own items"
  ON public.items
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'active');

DROP POLICY IF EXISTS "Item owners can update their own items" ON public.items;
CREATE POLICY "Item owners can update their own items"
  ON public.items
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Item owners can delete their own items" ON public.items;
CREATE POLICY "Item owners can delete their own items"
  ON public.items
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- 5. Item Verifications Policies (Private owner-only clues; never public)
-- ============================================================================
DROP POLICY IF EXISTS "Item owners can view their private verification details" ON public.item_verifications;
CREATE POLICY "Item owners can view their private verification details"
  ON public.item_verifications
  FOR SELECT
  TO authenticated
  USING (auth.uid() = owner_id AND public.is_item_owner(item_id));

DROP POLICY IF EXISTS "Item owners can insert their private verification details" ON public.item_verifications;
CREATE POLICY "Item owners can insert their private verification details"
  ON public.item_verifications
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id AND public.is_item_owner(item_id));

DROP POLICY IF EXISTS "Item owners can update their private verification details" ON public.item_verifications;
CREATE POLICY "Item owners can update their private verification details"
  ON public.item_verifications
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id AND public.is_item_owner(item_id))
  WITH CHECK (auth.uid() = owner_id AND public.is_item_owner(item_id));

DROP POLICY IF EXISTS "Item owners can delete their private verification details" ON public.item_verifications;
CREATE POLICY "Item owners can delete their private verification details"
  ON public.item_verifications
  FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id AND public.is_item_owner(item_id));

-- ============================================================================
-- 6. Claims Policies
--    - Only authenticated non-owners can submit claims on active items
--    - Claimants can view their own claims
--    - Only item owners/reporters can view & review (approve/reject) claims
--    - Public users never have access to claims or verification answers
-- ============================================================================
DROP POLICY IF EXISTS "Claimants and item owners can view claims" ON public.claims;
DROP POLICY IF EXISTS "Claimants can view their own claims" ON public.claims;
CREATE POLICY "Claimants can view their own claims"
  ON public.claims
  FOR SELECT
  TO authenticated
  USING (auth.uid() = claimant_id);

DROP POLICY IF EXISTS "Item owners can view claims for their items" ON public.claims;
CREATE POLICY "Item owners can view claims for their items"
  ON public.claims
  FOR SELECT
  TO authenticated
  USING (public.is_item_owner(item_id));

DROP POLICY IF EXISTS "Authenticated users can submit claims on others' items" ON public.claims;
DROP POLICY IF EXISTS "Authenticated users can submit claims on active items" ON public.claims;
CREATE POLICY "Authenticated users can submit claims on active items"
  ON public.claims
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = claimant_id
    AND status = 'pending'
    AND public.is_claimable_item(item_id)
  );

DROP POLICY IF EXISTS "Item owners can approve or reject claims" ON public.claims;
CREATE POLICY "Item owners can approve or reject claims"
  ON public.claims
  FOR UPDATE
  TO authenticated
  USING (public.is_item_owner(item_id))
  WITH CHECK (
    public.is_item_owner(item_id)
    AND status IN ('pending', 'approved', 'rejected')
  );

DROP POLICY IF EXISTS "Claimants can withdraw pending claims" ON public.claims;
CREATE POLICY "Claimants can withdraw pending claims"
  ON public.claims
  FOR DELETE
  TO authenticated
  USING (auth.uid() = claimant_id AND status = 'pending');

-- ============================================================================
-- 7. Matches Policies (Active AI matches viewable; involved owners or Edge Functions write)
-- ============================================================================
DROP POLICY IF EXISTS "Anyone can view AI matches" ON public.matches;
DROP POLICY IF EXISTS "Public can view matches for active items" ON public.matches;
CREATE POLICY "Public can view matches for active items"
  ON public.matches
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.items l
      JOIN public.items f ON f.id = matches.found_item_id
      WHERE l.id = matches.lost_item_id
        AND (
          (l.status = 'active' AND f.status = 'active')
          OR l.user_id = auth.uid()
          OR f.user_id = auth.uid()
        )
    )
  );

DROP POLICY IF EXISTS "Involved item owners can insert matches" ON public.matches;
CREATE POLICY "Involved item owners can insert matches"
  ON public.matches
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_item_owner(lost_item_id)
    OR public.is_item_owner(found_item_id)
  );

DROP POLICY IF EXISTS "Involved item owners can delete matches" ON public.matches;
CREATE POLICY "Involved item owners can delete matches"
  ON public.matches
  FOR DELETE
  TO authenticated
  USING (
    public.is_item_owner(lost_item_id)
    OR public.is_item_owner(found_item_id)
  );
