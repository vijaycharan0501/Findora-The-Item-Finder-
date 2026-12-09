# FINDORA Setup & Deployment Guide

## Prerequisites
- Node.js 20+ and npm
- A free [Supabase](https://supabase.com) account
- A [Google AI Studio](https://aistudio.google.com) Gemini API key

## Step-by-Step Setup

1. **Frontend Dependencies:**
   ```bash
   npm run install:frontend
   ```
2. **Frontend Environment Variables:**
   Copy `frontend/.env.example` to `frontend/.env.local` and add:
   - `VITE_SUPABASE_URL` (your base Supabase Project URL, e.g. `https://<project-ref>.supabase.co`)
   - `VITE_SUPABASE_PUBLISHABLE_KEY` (your public publishable/anon key)
3. **Database Migrations:**
   Run the SQL files in `database/migrations/` in exact numeric order (`001` → `002` → `003` → `004`) in your Supabase SQL Editor.
4. **Backend Edge Functions & Gemini Secret (Stage 4):**
   From the `backend/` folder:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase secrets set GEMINI_API_KEY=YOUR_GEMINI_API_KEY
   npx supabase functions deploy analyze-item
   npx supabase functions deploy find-matches
   ```
5. **Run Locally:**
   ```bash
   npm run dev
   ```
