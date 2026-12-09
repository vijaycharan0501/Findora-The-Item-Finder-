-- FINDORA Migration 004: Atomic Claim Approval, Single-Approval Constraint & Item Return
-- Run this FOURTH in the Supabase SQL Editor (after 001, 002, and 003).

-- ============================================================================
-- 1. Enforce at most ONE approved claim per item at the database level
-- ============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS uq_one_approved_claim_per_item
  ON public.claims (item_id)
  WHERE status = 'approved';

-- ============================================================================
-- 2. Atomic RPC: Finder reviews (approves or rejects) an incoming claim
--    - Verifies caller is authenticated and owns the target item
--    - Locks claim + item rows to prevent race conditions
--    - On approval: approves chosen claim, rejects other pending claims,
--      and updates item status to 'claimed'
-- ============================================================================
CREATE OR REPLACE FUNCTION public.review_item_claim(
  p_claim_id uuid,
  p_decision text
)
RETURNS public.claims
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_claim public.claims%ROWTYPE;
  v_item public.items%ROWTYPE;
  v_updated_claim public.claims%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to review claims.' USING ERRCODE = '42501';
  END IF;

  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid claim decision. Must be approved or rejected.' USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO v_claim
  FROM public.claims
  WHERE id = p_claim_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Claim not found.' USING ERRCODE = 'P0002';
  END IF;

  SELECT *
  INTO v_item
  FROM public.items
  WHERE id = v_claim.item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Associated item not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_item.user_id <> v_user_id THEN
    RAISE EXCEPTION 'Only the item reporter can review claims for this item.' USING ERRCODE = '42501';
  END IF;

  IF v_claim.status <> 'pending' THEN
    RAISE EXCEPTION 'This claim has already been reviewed (%).', v_claim.status USING ERRCODE = '22023';
  END IF;

  IF p_decision = 'approved' THEN
    IF v_item.status <> 'active' THEN
      RAISE EXCEPTION 'Only active items can have a claim approved (current status: %).', v_item.status
        USING ERRCODE = '22023';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.claims
      WHERE item_id = v_claim.item_id
        AND status = 'approved'
        AND id <> v_claim.id
    ) THEN
      RAISE EXCEPTION 'Another claim has already been approved for this item.' USING ERRCODE = '23505';
    END IF;

    UPDATE public.claims
    SET status = 'approved'
    WHERE id = v_claim.id
    RETURNING * INTO v_updated_claim;

    -- Automatically reject any remaining pending claims for this item
    UPDATE public.claims
    SET status = 'rejected'
    WHERE item_id = v_claim.item_id
      AND id <> v_claim.id
      AND status = 'pending';

    UPDATE public.items
    SET status = 'claimed'
    WHERE id = v_item.id;
  ELSE
    UPDATE public.claims
    SET status = 'rejected'
    WHERE id = v_claim.id
    RETURNING * INTO v_updated_claim;
  END IF;

  RETURN v_updated_claim;
END;
$$;

-- ============================================================================
-- 3. Atomic RPC: Finder/owner marks a claimed item as Returned
-- ============================================================================
CREATE OR REPLACE FUNCTION public.mark_item_returned(
  p_item_id uuid
)
RETURNS public.items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_item public.items%ROWTYPE;
  v_updated_item public.items%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to mark an item returned.' USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_item
  FROM public.items
  WHERE id = p_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Item not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_item.user_id <> v_user_id THEN
    RAISE EXCEPTION 'Only the item owner can mark this item as returned.' USING ERRCODE = '42501';
  END IF;

  IF v_item.status <> 'claimed' THEN
    RAISE EXCEPTION 'Only claimed items can be marked as returned (current status: %).', v_item.status
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.items
  SET status = 'returned'
  WHERE id = v_item.id
  RETURNING * INTO v_updated_item;

  RETURN v_updated_item;
END;
$$;

REVOKE ALL ON FUNCTION public.review_item_claim(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_item_returned(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.review_item_claim(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_item_returned(uuid) TO authenticated;
