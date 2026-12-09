# FINDORA Database Layer

This folder contains the PostgreSQL schema, Row Level Security (RLS) policies, Storage bucket configuration, and demo seed data for **FINDORA**.

---

## Tables Overview

| Table | Purpose | Who Can Read? | Who Can Write? |
| :--- | :--- | :--- | :--- |
| `public.profiles` | User profile synced automatically from `auth.users` on sign-up | Signed-in user (own row only) | Signed-in user (own row only) |
| `public.items` | Safe public Lost & Found item reports (`active`, `claimed`, `returned`) | Public (`active` items only); owners & claimants see their own related items | Owner only (`auth.uid() = user_id`) |
| `public.item_verifications` | Private ownership verification clues isolated from public `items` | Item owner only (`auth.uid() = owner_id`) | Item owner only |
| `public.claims` | Private ownership claims & verification answers (`pending`, `approved`, `rejected`) | Claimant and item owner only (never public) | Authenticated non-owners create; item owner approves/rejects |
| `public.matches` | AI Detective pairings between a Lost item and a Found item (`confidence_score` 0–100 + `ai_reason`) | Public (active item pairs) or involved owners | Backend Edge Functions or involved item owners |

### Relationships
```text
auth.users (1) ──▶ (1) public.profiles (1) ──▶ (N) public.items
                                                       │
         ┌─────────────────────────┬───────────────────┼──────────────────────┐
         ▼                         ▼                   ▼                      ▼
public.item_verifications   public.claims   public.matches (lost)   public.matches (found)
```

---

## How to Run Migrations in Supabase (Step by Step)

1. Open your project in [Supabase Dashboard](https://supabase.com/dashboard).
2. In the left sidebar, click **SQL Editor**.
3. Click **New query**.
4. Open each file below in exact numerical order, copy all its SQL, paste it into the query editor, and click **Run**:
   1. `migrations/001_create_tables.sql` — Creates `profiles`, `items`, `item_verifications`, `claims`, and `matches` tables, triggers, constraints, and indexes.
   2. `migrations/002_row_level_security.sql` — Enables Row Level Security, revokes anonymous access to private tables, and applies ownership/verification policies.
   3. `migrations/003_storage_buckets.sql` — Creates the `item-images` bucket (5 MB image limit) and per-user folder upload rules.
   4. `migrations/004_claims_workflow.sql` — Adds the single-approved-claim unique index and atomic `review_item_claim` / `mark_item_returned` RPC functions.

*(Every migration is written idempotently, so re-running a script safely updates policies without breaking existing tables.)*

---

## Demo Data (Stage 6)
- `seeds/001_demo_data.sql` — Will be added in Stage 6 for hackathon demo presentations.
