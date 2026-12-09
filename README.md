# FINDORA – Your AI Lost & Found Detective

**FINDORA** is a full-stack, AI-powered Lost & Found web application built with **React, TypeScript, Tailwind CSS, Supabase, and Google Gemini**. It helps people report lost or found belongings, automatically extract structured item details from photos and notes using Gemini AI, discover potential Lost-to-Found matches with 0–100% confidence scores, and safely verify rightful ownership before physical handover.

> **Project Summary:** FINDORA replaces disorganized notice boards and slow manual searching with an intelligent, privacy-first Lost & Found platform. Anyone can browse active cases and AI-suggested matches publicly, while authenticated users can upload photos, run Google Gemini item analysis and matching via server-side Supabase Edge Functions, submit private ownership verification claims, and review or complete handovers from a personal dashboard.

---

## Table of Contents

- [1. Project Introduction](#1-project-introduction)
- [2. Problem Statement](#2-problem-statement)
- [3. Key Features](#3-key-features)
- [4. How FINDORA Works](#4-how-findora-works)
- [5. Ownership Verification and Security](#5-ownership-verification-and-security)
- [6. Application Architecture](#6-application-architecture)
- [7. Database Structure](#7-database-structure)
- [8. Project Folder Structure](#8-project-folder-structure)
- [9. Installation and Local Setup](#9-installation-and-local-setup)
- [10. Environment Variables and API Configuration](#10-environment-variables-and-api-configuration)
- [11. User Guide](#11-user-guide)
- [12. Deployment](#12-deployment)
- [13. Testing and Validation](#13-testing-and-validation)
- [14. Limitations and Future Enhancements](#14-limitations-and-future-enhancements)
- [15. Contribution Guidelines](#15-contribution-guidelines)
- [16. License and Project Information](#16-license-and-project-information)

---

## 1. Project Introduction

### What FINDORA Is
FINDORA is a modern full-stack Lost & Found platform designed to bridge the gap between people who lose personal belongings and people who find them. Instead of relying on scattered social media posts or physical campus bulletin boards, FINDORA provides one centralized, searchable place to publish Lost and Found reports.

### Why It Was Developed
Created as a hackathon project, FINDORA demonstrates how AI vision and semantic text comparison can make everyday item recovery faster, safer, and easier for everyone—even non-technical users.

### How AI Helps Identify Matches
When a user reports an item, FINDORA can send the item's photo and brief notes to **Google Gemini** (running securely behind Supabase Edge Functions). Gemini extracts structured details—such as a clean title, category, primary color, brand/model, distinctive features, and search tags—and compares active **Lost** and **Found** reports to surface likely pairs with plain-English explanations and a 0–100% confidence score.

### Who Can Use FINDORA & Its Impact
- **Students, faculty, and campus communities** recovering backpacks, electronics, IDs, keys, or bottles.
- **Event attendees, commuters, and workplace teams** connecting finders and owners without exposing private personal details.
- **Main Impact:** Speeds up discovery of matching items, keeps private verification clues protected at the database level, and enforces a clear claim-review-return workflow before items change hands.

---

## 2. Problem Statement

Traditional Lost & Found processes—whether paper logbooks, WhatsApp groups, or physical drop boxes—suffer from several common pain points:

| Traditional Problem | How FINDORA Solves It |
| :--- | :--- |
| **Difficulty locating lost belongings** across fragmented boards and chat threads | Centralizes all active Lost and Found reports in a live, searchable feed with category and type filters |
| **Lack of structured communication** between owners and finders | Provides a built-in Claim & Review workflow directly on matched items and in the personal Dashboard |
| **Hard to spot matching descriptions** written differently by different people | Uses Google Gemini AI to normalize attributes (color, brand, tags, features) and compare opposite pools automatically |
| **Time-consuming manual searching** through dozens of unorganized posts | Surfaces top AI Match Cards with confidence meters and plain-English reasons why two reports may match |
| **No structured ownership verification** before handing an item over | Isolates private owner verification clues in a protected database table and requires claimants to submit verification answers for finder review |

---

## 3. Key Features

All features below are implemented in the current FINDORA codebase:

### Accounts, Navigation & Interface
- **User Registration & Sign In (`/auth`):** Email and password authentication via Supabase Auth, supporting full name registration and friendly error messages.
- **Protected Routes & Auth State:** Unauthenticated visitors trying to open `/report` or `/dashboard` are redirected to `/auth` and returned to their intended page after signing in.
- **Responsive Light-Theme UI:** Clean SaaS light-theme interface (`#F8FAFC` background, `#FFFFFF` cards, `#4F46E5` indigo and `#16A34A` green accents) built with Tailwind CSS for desktop, tablet, and mobile screens.

### Lost & Found Reporting
- **Lost & Found Item Reporting (`/report`):** Dedicated toggle for **I Lost Something** and **I Found Something** reports, supporting:
  - Item title, category (9 predefined categories), description, primary color, brand/model, and distinctive characteristics
  - Location lost/found and date picker
  - Optional private verification clue stored separately from public item data
- **Image Upload & Storage:** Drag-and-drop or file picker supporting JPEG, PNG, WebP, and GIF images up to 5 MB, uploaded to the Supabase `item-images` bucket under `<user_id>/<filename>`.

### Discovery, Search & Live Statistics
- **Live Lost & Found Feed (`/`):** Fetches active reports directly from Supabase PostgreSQL and displays responsive item cards with status badges and top AI match indicators.
- **Search & Filtering:** Instant client-side search across title, description, brand, color, distinctive features, location, category, and AI tags, paired with **Type** (`All`, `Lost`, `Found`) and **Category** filters.
- **Live Homepage Statistics:** Real-time counts derived from active database records: **Active Lost**, **Active Found**, **AI Matches**, and **Categories Active**.

### AI Detective (Google Gemini via Edge Functions)
- **AI Vision & Text Auto-Fill (`analyze-item`):** Analyzes an uploaded photo (automatically resized client-side to <= 800px JPEG) and/or title/description to auto-fill title, category, color, brand, distinctive features, description, and up to 8 lowercase search tags.
- **AI Lost-vs-Found Matching (`find-matches`):** Compares an active item against up to 25 recent active items from the opposite Lost/Found pool and saves deduplicated matches (`confidence_score >= 30`, up to 5 results per scan) in `public.matches`.
- **AI Match Cards & Comparison:** Displays Lost and Found photos side by side, circular/bar confidence meter (`0–100%`), **"Why AI Thinks They Match"** explanation, shared clues, expandable **"View More Details"** comparison panels, and direct quick actions (**Claim This Item**, claim status pill, or **View Case**).

### Ownership Verification, Claims & Dashboard
- **Claim Submission Modal (`ClaimModal`):** Allows signed-in non-owners to claim an active Found item by entering a claim message and a private ownership verification answer. Prevents claiming your own item and prevents duplicate claims on the same item.
- **Finder Claim Review (`DashboardPage`):** Lists **Claims Received** alongside the item's private verification clue so the finder can **Approve Claim** or **Reject** with atomic database checks (approving one claim marks the item `claimed` and rejects competing pending claims).
- **Claimant Tracking & Withdrawal:** Lists **My Claims** with **Pending**, **Approved**, or **Rejected** badges, submission dates, item links, and a **Withdraw** option while a claim is still `pending`.
- **Mark as Returned:** Allows the item reporter to mark a `claimed` item as `returned` from the Dashboard or Item Details page once physical handover is completed.
- **Personal Dashboard (`/dashboard`):** Summary cards (**My Lost Items**, **My Found Items**, **Claims Received**, **My Claims**), Beginner-Friendly Status Guide, inline success/error alert banners, item status management, and report deletion.
- **In-App Status Alerts & Feedback:** Inline status banners and alerts notify users about form validation, claim submissions, review outcomes, AI matching progress, and missing Supabase configuration. *(Email notifications and real-time push notifications are not currently implemented.)*

---

## 4. How FINDORA Works

### Workflow A: Lost Item Owner

1. **Create an account or sign in** on `/auth`.
2. **Select Report Lost Item** (via **Report Lost Item** on the homepage or **Report Item** in the navbar).
3. **Upload a photo** (optional) and/or enter short notes.
4. **Click "Analyze with AI"** (optional) to let Gemini pre-fill the title, category, color, brand, distinctive marks, description, and search tags.
5. **Fill in location, date, and an optional Private Verification Clue**, then click **Publish Lost Report**.
6. **Automatic AI Scan:** Upon publishing, FINDORA automatically runs `find-matches` against active Found items (you can also trigger **Run AI Detective Scan** later from the item's detail page).
7. **Review AI Matches:** View ranked Match Cards on the homepage or Item Details page, expand **View More Details**, and compare photos and attributes.
8. **Submit a Claim:** Click **Claim This Item** on a matching Found item, write your claim message, and provide your private ownership verification answer.
9. **Track Status:** Open **Dashboard -> My Claims** to monitor whether your claim is `pending`, `approved`, or `rejected`.
10. **Handover & Completion:** Once the finder approves your claim, coordinate handover; the finder marks the item **Returned** after physical handover.

### Workflow B: Person Who Finds an Item

1. **Create an account or sign in** on `/auth`.
2. **Select Report Found Item** (via **Report Found Item** on the homepage or switching to **I Found Something** on `/report`).
3. **Upload a photo and enter item details** (using **Analyze with AI** if helpful), plus where and when you found it.
4. **Add a Private Verification Clue** (recommended)—for example, a sticker inside a case, a card inside a wallet pocket, or a phone lockscreen image—which stays hidden from the public.
5. **Publish the Found Report:** FINDORA saves the item and scans active Lost reports for possible matches.
6. **Receive Claims:** When a potential owner submits a claim for your Found item, it appears under **Claims Received** in your **Dashboard**.
7. **Verify Ownership:** Compare the claimant's submitted verification answer side by side against your saved private verification clue.
8. **Approve or Reject:** Click **Approve Claim** (which updates the item status to `claimed` and automatically rejects other pending claims for that item) or **Reject**.
9. **Mark as Returned:** After handing the item back to its rightful owner, click **Mark as Returned** in your Dashboard or on the Item Details page to close the case.

### AI Matching Process

When `find-matches` runs for an active item:
1. The Edge Function authenticates the user's Supabase JWT, then uses a server-side Supabase client to fetch up to **25 recent active items** from the opposite pool (`lost` vs `found`).
2. It sends structured public metadata (`title`, `category`, `brand`, `color`, `distinctive_features`, `description`, `location_name`, `event_date`, `ai_tags`) to **Google Gemini** (`gemini-2.5-flash` by default).
3. Gemini compares semantic similarity across item type, category, brand/model, color, distinctive features, location proximity, and event date plausibility, returning up to **5 matches** with `confidence_score >= 30` (on a `0–100` scale) and a plain-English `ai_reason`.
4. Results are deduplicated by `(lost_item_id, found_item_id)` and upserted into `public.matches`.

> **Important Note on AI Confidence Scores:** Confidence scores (such as 85% or 95%) are **helpful AI indicators of visual or descriptive similarity—they are NOT proof of ownership**. Real ownership must always be confirmed through the private verification workflow before handing over any item.

---

## 5. Ownership Verification and Security

- **Why Ownership Verification Matters:** Public listings make it easy for anyone to see item photos and titles. Without a private verification step, someone could falsely claim a valuable found item simply by repeating public details.
- **Isolated Private Clues (`item_verifications`):** When reporting an item, any **Private Verification Clue** is saved in `public.item_verifications` rather than `public.items`. Even if someone queries `public.items` directly via Supabase REST, private clues are never present there.
- **Claimant Verification Answers (`claims`):** When submitting a claim, the claimant enters a `verification_answer` alongside their message. Only the claimant and the target item's owner can read that claim row.
- **Finder Review & Atomic Database RPCs:** Claim approvals and returns execute through `SECURITY DEFINER` PostgreSQL functions (`review_item_claim` and `mark_item_returned`) with row-level locks (`FOR UPDATE`) and a partial unique index (`uq_one_approved_claim_per_item`), guaranteeing:
  - Only the actual item reporter can approve or reject claims.
  - Users cannot claim their own items (`is_claimable_item` check).
  - Users can only submit one claim per item (`uq_claim_per_user_item`).
  - At most one claim can ever be approved for a given item.
  - Only `claimed` items can transition to `returned` via `mark_item_returned`.
- **Supabase Row Level Security (RLS):** Enabled on all five application tables (`profiles`, `items`, `item_verifications`, `claims`, `matches`), with anonymous (`anon`) access explicitly revoked from `profiles`, `item_verifications`, and `claims`.
- **Server-Side AI Secrets:** All Google Gemini API requests run inside Supabase Edge Functions (`analyze-item`, `find-matches`) so `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` never leave the server or appear in browser code.

---

## 6. Application Architecture

FINDORA uses a three-tier serverless architecture:

| Technology | Role in FINDORA |
| :--- | :--- |
| **React 19** | Component-based UI for Feed, Reporting, Item Details, Auth, and Dashboard |
| **TypeScript** | Strict compile-time types across UI components, services, and Edge Functions |
| **Vite 6** | Fast local development server and production bundler (`tsc --noEmit && vite build`) |
| **Tailwind CSS v4** | Utility-first styling (`@tailwindcss/vite`) implementing the responsive light theme |
| **Supabase Auth** | Email/password signup, login, session persistence, and JWT verification |
| **Supabase PostgreSQL** | Relational data store for profiles, items, verifications, claims, and AI matches |
| **Supabase Storage** | Public-read `item-images` bucket with user-scoped upload folders (`<user_id>/`) |
| **Supabase Row Level Security** | Database-level authorization protecting private clues, claims, and ownership updates |
| **Supabase Edge Functions** | Deno/TypeScript serverless endpoints (`analyze-item`, `find-matches`) holding server secrets |
| **Google Gemini API** | Multimodal vision and text reasoning (`gemini-2.5-flash`) via JSON-structured responses |
| **Vercel** *(Deployment Target)* | Static/SPA hosting for the built `frontend/dist` bundle connected to the GitHub repository |

### System & Data Flow Diagram

```mermaid
flowchart LR
    User["User (Browser)"] -->|"Interacts with UI"| Frontend["React + TypeScript + Vite Frontend"]

    Frontend -->|"Sign Up / Login / JWT"| Auth["Supabase Authentication"]
    Frontend -->|"CRUD Queries & RPCs (RLS enforced)"| DB["Supabase PostgreSQL Database"]
    Frontend -->|"Upload Item Photos (user_id/)"| Storage["Supabase Storage (item-images)"]

    Frontend -->|"POST w/ Bearer JWT"| EdgeFn["Supabase Edge Functions (analyze-item / find-matches)"]
    EdgeFn -->|"Verify User JWT & Query Active Items"| DB
    EdgeFn -->|"Prompt + Resized Image / Candidate Items (GEMINI_API_KEY)"| Gemini["Google Gemini API"]
    Gemini -->|"Structured JSON Attributes or Match Scores"| EdgeFn
    EdgeFn -->|"Save Deduplicated Matches"| DB
    EdgeFn -->|"AI Analysis & Matching Results JSON"| Frontend
```

---

## 7. Database Structure

The PostgreSQL schema is defined across four ordered SQL migrations in `database/migrations/`.

### Implemented Tables

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `public.profiles` | User profile automatically created on signup via `on_auth_user_created` trigger on `auth.users` | `id` (PK, FK -> `auth.users`), `full_name`, `email`, `avatar_url`, `created_at`, `updated_at` |
| `public.items` | Public-safe Lost & Found reports (no private verification clues stored here) | `id` (PK), `user_id` (FK -> `profiles`), `type` (`lost` \| `found`), `title`, `description`, `category` (9 allowed values), `color`, `brand`, `distinctive_features`, `location_name`, `event_date`, `image_url`, `ai_tags` (`text[]`, GIN-indexed), `status` (`active` \| `claimed` \| `returned`), timestamps |
| `public.item_verifications` | Owner-only private verification clues isolated from public item queries | `id` (PK), `item_id` (UNIQUE FK -> `items`), `owner_id` (FK -> `profiles`), `private_verification_detail`, timestamps |
| `public.claims` | Ownership claims and verification answers submitted by claimants | `id` (PK), `item_id` (FK -> `items`), `claimant_id` (FK -> `profiles`), `message`, `verification_answer`, `status` (`pending` \| `approved` \| `rejected`), timestamps; `UNIQUE (item_id, claimant_id)` and partial unique index `uq_one_approved_claim_per_item` |
| `public.matches` | AI Detective pairings between one Lost item and one Found item | `id` (PK), `lost_item_id` (FK -> `items`), `found_item_id` (FK -> `items`), `confidence_score` (`0–100`), `ai_reason`, `created_at`; `CHECK (lost_item_id <> found_item_id)`, `UNIQUE (lost_item_id, found_item_id)` |

### Table Relationships

```text
auth.users (1) ───▶ (1) public.profiles (1) ───▶ (N) public.items
                                                       │
         ┌─────────────────────────┬───────────────────┼──────────────────────┐
         ▼                         ▼                   ▼                      ▼
public.item_verifications   public.claims   public.matches (lost)   public.matches (found)
      (1 : 1)                   (N : 1)             (N : 1)                (N : 1)
```

### Storage Bucket & Atomic RPC Functions
- **`storage.buckets` (`item-images`):** Publicly readable bucket with a **5 MB (`5242880` bytes) limit**, restricted to `image/jpeg`, `image/png`, `image/webp`, and `image/gif`. Authenticated users may only insert, update, or delete files inside their own `<auth.uid()>/` folder.
- **`public.review_item_claim(p_claim_id, p_decision)`:** Atomically approves or rejects a pending claim as the item owner, rejects competing pending claims upon approval, and sets the item status to `claimed`.
- **`public.mark_item_returned(p_item_id)`:** Atomically transitions an owner's item from `claimed` to `returned`.

---

## 8. Project Folder Structure

```text
Hackathon/
├── .gitignore
├── package.json                                # Monorepo helper scripts (dev, build, typecheck)
├── README.md                                   # Project documentation
├── backend/
│   ├── .env.example                            # Template for Edge Function secret (GEMINI_API_KEY)
│   └── supabase/
│       ├── config.toml                         # Supabase Edge Function config (verify_jwt = false)
│       └── functions/
│           ├── _shared/
│           │   ├── cors.ts                     # CORS headers & JSON/error response helpers
│           │   ├── geminiClient.ts             # Server-side Google Gemini API client
│           │   └── supabaseAdmin.ts            # JWT validation & server admin client
│           ├── analyze-item/
│           │   └── index.ts                    # AI image/text attribute extraction endpoint
│           └── find-matches/
│               └── index.ts                    # Lost <-> Found AI matching & upsert endpoint
├── database/
│   ├── README.md                               # Database overview & migration instructions
│   └── migrations/
│       ├── 001_create_tables.sql               # Core tables, triggers, indexes & constraints
│       ├── 002_row_level_security.sql          # RLS enablement, helper functions & policies
│       ├── 003_storage_buckets.sql             # item-images bucket & folder storage policies
│       └── 004_claims_workflow.sql             # Single-approval index & atomic claim/return RPCs
├── docs/
│   ├── architecture.md                         # High-level 3-tier architecture notes
│   └── setup-guide.md                          # Condensed Stage 1–4 setup reference
└── frontend/
    ├── .env.example                            # Public frontend env var template
    ├── index.html                              # Root HTML shell
    ├── package.json                            # Frontend dependencies & Vite scripts
    ├── tsconfig.json                           # TypeScript compiler configuration
    ├── vite.config.ts                          # Vite & Tailwind CSS plugin config
    └── src/
        ├── App.tsx                             # Route definitions & app shell layout
        ├── index.css                           # Global Tailwind CSS import & light-theme base rules
        ├── main.tsx                            # React DOM entry point with BrowserRouter & AuthProvider
        ├── vite-env.d.ts                       # Vite client env type declarations
        ├── components/
        │   ├── claims/
        │   │   ├── ClaimModal.tsx              # Ownership verification claim submission modal
        │   │   └── ClaimStatusBadge.tsx        # Pending / Approved / Rejected status badges
        │   ├── detective/
        │   │   ├── AiAnalyzePanel.tsx          # "Analyze with AI" trigger & extracted AI tags preview
        │   │   ├── ConfidenceMeter.tsx         # Circular & bar 0-100% match confidence indicator
        │   │   └── MatchCard.tsx               # Side-by-side Lost vs Found AI Match Card
        │   ├── items/
        │   │   ├── ImageUpload.tsx             # 5 MB image selector, validation & preview
        │   │   ├── ItemCard.tsx                # Lost/Found item card for the Explore Feed
        │   │   └── StatusBadge.tsx             # Lost/Found type & Active/Claimed/Returned badges
        │   └── layout/
        │       ├── Footer.tsx                  # Global light-theme footer
        │       ├── Navbar.tsx                  # Sticky navigation bar & auth controls
        │       └── ProtectedRoute.tsx          # Auth guard redirecting signed-out users to /auth
        ├── config/
        │   └── constants.ts                    # Valid item categories, types & statuses
        ├── context/
        │   └── AuthContext.tsx                 # Global Supabase auth session & signOut state
        ├── lib/
        │   └── supabaseClient.ts               # Safe Vite env parser & Supabase JS client initializer
        ├── pages/
        │   ├── AuthPage.tsx                    # Sign In & Create Account page (/auth)
        │   ├── DashboardPage.tsx               # Claims Received, My Claims & My Reports (/dashboard)
        │   ├── HomePage.tsx                    # Hero, live stats, AI Matches & Explore Feed (/)
        │   ├── ItemDetailPage.tsx              # Case details, AI Match scan & claim actions (/items/:id)
        │   └── ReportItemPage.tsx              # Lost/Found submission form with AI auto-fill (/report)
        ├── services/
        │   ├── ai.service.ts                   # Client calls to analyze-item, find-matches & matches table
        │   ├── auth.service.ts                 # Sign up, sign in & sign out helpers
        │   ├── claim.service.ts                # Claims queries, submit, withdraw & atomic RPC callers
        │   └── item.service.ts                 # Item CRUD, private clue lookup & image storage upload
        └── types/
            ├── claim.types.ts                  # Claim & ItemVerification TypeScript interfaces
            ├── item.types.ts                   # ItemRecord interface
            └── match.types.ts                  # Match & AiItemAnalysis interfaces
```

---

## 9. Installation and Local Setup

Follow these steps to run FINDORA locally on **Windows, macOS, or Linux**.

### 1. Prerequisites
- **Node.js 20+** (includes `npm`) — download from [nodejs.org](https://nodejs.org)
- **Git** — download from [git-scm.com](https://git-scm.com)
- A free **Supabase** account and project ([supabase.com](https://supabase.com))
- A **Google AI Studio** Gemini API key ([aistudio.google.com](https://aistudio.google.com)) *(required for AI analysis and matching)*

### 2. Clone the Repository

```bash
git clone https://github.com/vijaycharan0501/Findora-The-Item-Finder-.git
cd Findora-The-Item-Finder-
```

### 3. Install Frontend Dependencies

From the repository root folder:

```bash
npm run install:frontend
```

*(Alternatively, run `cd frontend && npm install`.)*

### 4. Set Up Supabase Database & Storage (One-Time Project Setup)

1. Open your project in the [Supabase Dashboard](https://supabase.com/dashboard) and go to **SQL Editor -> New query**.
2. Run each migration file from `database/migrations/` in **exact numerical order**:
   1. `database/migrations/001_create_tables.sql`
   2. `database/migrations/002_row_level_security.sql`
   3. `database/migrations/003_storage_buckets.sql`
   4. `database/migrations/004_claims_workflow.sql`
3. *(Optional for faster hackathon testing)* In **Authentication -> Providers -> Email**, you can disable **Confirm email** if you want newly registered users to log in immediately without email inbox confirmation.

### 5. Configure Environment Variables

Copy `frontend/.env.example` to `frontend/.env.local`:

**macOS / Linux:**
```bash
cp frontend/.env.example frontend/.env.local
```

**Windows (PowerShell):**
```powershell
Copy-Item frontend\.env.example frontend\.env.local
```

Open `frontend/.env.local` and fill in your **public** Supabase Project URL and Publishable Key (see [Section 10](#10-environment-variables-and-api-configuration)).

### 6. Deploy Backend Edge Functions & Set Gemini Secret

If you want live AI item analysis and matching in your own Supabase project, configure the Edge Functions from the `backend/` folder:

```bash
cd backend
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase secrets set GEMINI_API_KEY=your_google_gemini_api_key_here
npx supabase functions deploy analyze-item
npx supabase functions deploy find-matches
cd ..
```

### 7. Start the Development Server

From the repository root folder:

```bash
npm run dev
```

Vite will print a local URL (typically `http://localhost:5173`). Open that URL in your browser.

### Available Root `npm` Scripts

| Command | Underlying Script | Purpose |
| :--- | :--- | :--- |
| `npm run install:frontend` | `npm --prefix frontend install` | Installs React/Vite dependencies in `frontend/` |
| `npm run dev` | `npm --prefix frontend run dev` | Starts the Vite local development server |
| `npm run typecheck` | `npm --prefix frontend run typecheck` | Runs TypeScript validation (`tsc --noEmit`) |
| `npm run build` | `npm --prefix frontend run build` | Type-checks and builds production bundle (`frontend/dist`) |
| `npm run preview` | `npm --prefix frontend run preview` | Previews the built production bundle locally |

---

## 10. Environment Variables and API Configuration

### Frontend Environment Variables (`frontend/.env.local`)

Verified in `frontend/src/lib/supabaseClient.ts` and `frontend/.env.example`:

| Variable Name | Required | Example Placeholder | Description |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Yes | `https://your-project-id.supabase.co` | Base Supabase Project URL (origin only, no trailing paths or quotes) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes | `your_supabase_publishable_key_here` | Public Supabase Publishable (`anon`) client key |

Example `frontend/.env.local` (safe placeholder values):

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key_here
```

> **Security Warning:** Never place a Supabase `service_role` secret key, database password, or `GEMINI_API_KEY` inside `frontend/.env.local` or any `VITE_` variable. Anything prefixed with `VITE_` is bundled into public browser JavaScript.

### Backend Edge Function Secrets (Supabase Cloud Only)

Verified in `backend/.env.example` and `backend/supabase/functions/_shared/geminiClient.ts`:

| Secret Name | Required | Where Configured | Description |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Yes (for AI features) | Supabase Edge Function Secrets (`npx supabase secrets set GEMINI_API_KEY=...`) | Google Gemini API key read via `Deno.env.get('GEMINI_API_KEY')` |
| `GEMINI_MODEL` | Optional | Supabase Edge Function Secrets | Defaults to `gemini-2.5-flash` if unset |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Auto-injected | Provided automatically by Supabase Edge Runtime | Used server-side inside `supabaseAdmin.ts` to verify caller JWTs and upsert `matches` |

Both `.env.local` and `backend/.env` are excluded from Git by `.gitignore`.

---

## 11. User Guide

### A. New User Registration
1. Click **Sign In** in the top navigation bar (or open `/auth`).
2. Switch to the **Create Account** tab.
3. Enter your **Full Name** (at least 2 characters), **Email**, and **Password** (at least 6 characters).
4. Submit the form. If email confirmation is enabled in Supabase, check your inbox to confirm your account before signing in; otherwise you will be redirected straight to `/dashboard`.

### B. Login and Logout
1. **Login:** Click **Sign In**, enter your email and password on `/auth`, and submit.
2. **Logout:** When signed in, click **Sign Out** in the top-right corner of the navbar to end your session and return to the homepage.

### C. Reporting a Lost Item
1. Click **Report Lost Item** on the homepage hero or **Report Item** in the navbar.
2. Ensure **I Lost Something** is selected at the top of the form.
3. *(Optional)* Upload a reference photo and/or click **Analyze with AI** to auto-fill details.
4. Fill in **Item Title**, **Category**, **Description**, **Primary Color**, **Brand / Model**, **Distinctive Characteristics**, **Location Lost**, and **Date Lost**.
5. *(Optional)* Enter a **Private Verification Clue** (for example, a hidden item inside a bag or a sticker under a case) that only you can see.
6. Click **Publish Lost Report**.

### D. Reporting a Found Item
1. Click **Report Found Item** on the homepage hero (or choose **I Found Something** on `/report`).
2. Upload a clear photo of the item (recommended) and click **Analyze with AI** if you want Gemini to populate attributes and search tags.
3. Enter or refine the title, category, description, color, brand, distinctive characteristics, **Location Found**, and **Date Found**.
4. Add a **Private Verification Clue** describing a hidden detail only the real owner would know (visible only to you when reviewing claims).
5. Click **Publish Found Report**.

### E. Uploading an Item Image
1. Inside the `/report` form, click or drag an image into the **Item Photo** upload area.
2. Supported formats are **JPEG, PNG, WebP, and GIF**, up to **5 MB** per file.
3. Preview the selected photo immediately; when you publish, FINDORA uploads it securely to your own `<user_id>/` folder in `item-images`.

### F. Using AI Item Analysis
1. Before clicking **Analyze with AI**, either select an item photo or enter a short title/description.
2. Click **Analyze with AI** inside the indigo AI Detective panel on `/report`.
3. Wait a few seconds while `analyze-item` calls Google Gemini and automatically fills the form fields and **AI Tags**.
4. Review and edit any auto-filled fields before submitting.

### G. Finding and Understanding AI Matches
1. After publishing a report, FINDORA automatically scans up to 25 active opposite-type items (`lost` vs `found`) and saves high-scoring candidates (`>= 30%`).
2. You can also open any active item's **Case Details** page (`/items/:id`) and click **Run AI Detective Scan** (when signed in) to refresh matches.
3. Each **AI Match Card** shows:
   - Confidence percentage and meter (`0–100%`)
   - Side-by-side **LOST ITEM** and **FOUND ITEM** photos
   - **"Why AI Thinks They Match"** plain-English explanation
   - Shared clues and expandable **View More Details** comparison
4. Treat the score as a helpful clue, not final proof—inspect the photos and details carefully before submitting a claim.

### H. Submitting a Claim
1. Open a matching Found item (either via **Claim This Item** directly on a Match Card or on the item's `/items/:id` page).
2. Click **Claim This Item** (sign in first if prompted).
3. Enter a **Claim Message** explaining when/where you lost the item and how to coordinate return.
4. Enter your **Private Ownership Verification** answer describing a hidden detail only the true owner would know.
5. Click **Submit Verification Claim**. Your claim is recorded as `pending`. *(You cannot claim your own items or submit multiple claims on the same item.)*

### I. Reviewing Claims as a Finder
1. Open **Dashboard** from the top navigation bar.
2. Scroll to **Claims Received**.
3. For each incoming `pending` claim, compare the claimant's **Verification Answer** against **Your Private Verification Clue** displayed alongside it.
4. Click **Approve Claim** if ownership checks out (this marks the item `claimed` and automatically rejects other pending claims for that item), or click **Reject** if it does not match.

### J. Tracking Claim Status
1. Open **Dashboard -> My Claims**.
2. View each claim's item thumbnail, submission date, your submitted verification answer, and current status badge:
   - **Pending** (amber): Waiting for the finder's review. *(You can click **Withdraw** while still pending.)*
   - **Approved** (green): Finder verified your claim—coordinate physical handover.
   - **Rejected** (red): Verification did not match.

### K. Marking an Item as Returned
1. After physically returning the `claimed` item to its rightful owner, open your **Dashboard** (under **Claims Received** or **My Reported Items**) or the item's **Case Details** page.
2. Click **Mark as Returned**.
3. The item's status updates to `returned` and the case is marked resolved.

### L. Using the Personal Dashboard
1. Open `/dashboard` (requires login).
2. Check the four summary cards at the top: **My Lost Items**, **My Found Items**, **Claims Received**, and **My Claims**.
3. Review the **Status Guide** legend, handle **Claims Received**, track **My Claims**, filter **My Reported Items** (`All`, `Lost`, `Found`), update active item statuses, or delete old reports with confirmation.

---

## 12. Deployment

### Frontend Deployment on Vercel

The repository hosts the Vite React app inside the `frontend/` directory. To deploy to **Vercel**:

1. Log in to [vercel.com](https://vercel.com) and click **Add New... -> Project**.
2. Import your GitHub repository (`Findora-The-Item-Finder-`).
3. Configure the build settings:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build` *(executes `tsc --noEmit && vite build`)*
   - **Output Directory:** `dist`
4. Under **Environment Variables**, add your public Supabase credentials *(never add secret or Gemini keys here)*:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = your Supabase public Publishable Key
5. Click **Deploy**.

> **Note on Client-Side Routing:** Because `frontend` currently has no `vercel.json` rewrite rule in the repository, navigating directly or refreshing deep routes such as `/dashboard` or `/report` on a static host may require adding a `vercel.json` rewrite (`/(.*) -> /index.html`) in the Vercel deployment directory if needed.

### Supabase Backend & Edge Functions Deployment

Database migrations, Storage configuration, and Edge Functions are managed independently in your Supabase project:
- Execute `database/migrations/001` through `004` in **Supabase SQL Editor**.
- Set `GEMINI_API_KEY` in **Supabase Edge Function Secrets** (`npx supabase secrets set GEMINI_API_KEY=...`).
- Deploy `analyze-item` and `find-matches` from `backend/` using the Supabase CLI (`verify_jwt = false` is pre-configured in `backend/supabase/config.toml`, with JWT validation handled inside each function).

---

## 13. Testing and Validation

### Automated Checks Available in Repository
There are **no** automated unit, integration, or end-to-end test frameworks (such as Vitest, Jest, or Playwright) configured in `package.json` or `frontend/package.json`. Validation in the repository currently consists of strict TypeScript compilation and Vite production bundling:

- **TypeScript Check:** `npm run typecheck` (`tsc --noEmit`) — passes with exit code `0`.
- **Production Build:** `npm run build` (`tsc --noEmit && vite build`) — builds cleanly into `frontend/dist/`.

### Manual & Route Verification Scope
- **Application Routes:** Verified routes in `App.tsx` (`/`, `/report`, `/items/:id`, `/dashboard`, `/auth`) load cleanly in Vite (`HTTP 200` on dev server checks).
- **Manual Workflow Verification Checklist:**
  - **Authentication:** User sign up, sign in, sign out, and protected route redirection (`/report`, `/dashboard`).
  - **Reporting & Storage:** Submitting Lost and Found reports, uploading JPEG/PNG/WebP/GIF images under 5 MB to `item-images/<user_id>/`, and verifying public feed rendering.
  - **AI Analysis & Matching:** Running **Analyze with AI** (`analyze-item`) and AI matching (`find-matches`) against active items and verifying saved rows in `public.matches`.
  - **Claims & Ownership Verification:** Confirming self-claim rejection, duplicate-claim prevention, private clue isolation from public item responses, single-claim atomic approval via `review_item_claim`, and return transition via `mark_item_returned`.
  - **Responsive UI:** Verified light-theme layout and dark-class audit across desktop and mobile breakpoints.

---

## 14. Limitations and Future Enhancements

### Current Limitations (Implemented Scope)
- **No Automated Test Suite:** No unit or E2E test runner is set up yet; verification relies on TypeScript checking, production builds, and manual walkthroughs.
- **No In-App Messaging / Email / Push Notifications:** Claim updates are visible when checking the Dashboard rather than via real-time email or push alerts.
- **Match Scan Batch Size:** `find-matches` compares a target item against up to the **25 most recent active items** in the opposite pool and matches primarily using structured metadata and text fields extracted by Gemini.
- **Client-Side Feed Filtering:** Homepage search and category filters operate on currently loaded active items rather than paginated server-side search queries.
- **Manual Handover Coordination:** Users rely on their submitted Claim Message (e.g., sharing a campus pickup spot or contact preference) to arrange the physical return.

### Planned / Possible Future Enhancements
- Email, SMS, or real-time push notifications when a high-confidence AI match is detected or a claim is approved/rejected.
- Direct in-app encrypted chat between verified claimant and finder after claim approval.
- Direct image-to-image vector similarity search (`pgvector`) across large datasets beyond the 25-item batch window.
- Automated Vitest + Playwright test coverage for services, RLS behavior, and full user flows.
- Interactive campus/city map pins and server-side paginated search.

---

## 15. Contribution Guidelines

Contributions, bug fixes, and hackathon extensions are welcome:

1. **Fork the repository** on GitHub.
2. **Create a new feature branch** from `main`:
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. **Make focused changes** while keeping secrets and `.env.local` out of version control.
4. **Verify your work** before committing:
   ```bash
   npm run typecheck
   npm run build
   ```
5. **Commit and push** to your fork, then **open a Pull Request** describing what changed and how you tested it.

---

## 16. License and Project Information

- **Project Name:** FINDORA – Your AI Lost & Found Detective
- **Repository:** [github.com/vijaycharan0501/Findora-The-Item-Finder-](https://github.com/vijaycharan0501/Findora-The-Item-Finder-.git)
- **License:** No `LICENSE` file has been added to this repository yet, so no open-source license has been specified.
