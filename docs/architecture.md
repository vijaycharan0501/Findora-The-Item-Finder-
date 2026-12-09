# FINDORA System Architecture

## Overview
FINDORA follows a 3-tier serverless architecture:

1. **Frontend (`frontend/`)**: React + TypeScript + Tailwind CSS + Vite. Handles routing, forms, filtering, photo previews, and user dashboards.
2. **Backend (`backend/`)**: Supabase Edge Functions (Deno/TypeScript). Securely hosts the `GEMINI_API_KEY` and calls Google Gemini for image analysis (`analyze-item`) and match scoring (`find-matches`).
3. **Database (`database/`)**: Supabase PostgreSQL + Storage (`item-images`). Enforces access control via Row Level Security (RLS).

## Security Design
- The frontend only holds public keys (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`).
- All AI calls go through Supabase Edge Functions so the Google Gemini API key is never exposed to the browser.
