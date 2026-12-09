# FINDORA – Your AI Lost & Found Detective

FINDORA is a full-stack AI-powered Lost & Found platform built with **React, TypeScript, Tailwind CSS, Supabase, and Google Gemini**.

## Key Capabilities
- **AI Vision Auto-Fill:** Upload a photo of a lost or found item and let Google Gemini extract its title, category, color, brand, distinguishing marks, and tags.
- **AI Detective Matching:** Automatically compares Lost and Found items, ranks potential matches with a 0–100% confidence score, and explains why they match in plain English.
- **Safe Claim & Verification:** Owners claim matched items with verification details; finders approve or reject claims from their dashboard.

## Repository Structure
- `frontend/` — React + TypeScript + Vite + Tailwind CSS client application
- `backend/` — Serverless Supabase Edge Functions powered by Google Gemini
- `database/` — Ordered PostgreSQL migrations, Row Level Security (RLS), storage rules, and demo seed data
- `docs/` — System architecture and step-by-step setup documentation

## Quick Start
1. Install frontend dependencies:
   ```bash
   npm run install:frontend
   ```
2. Copy `frontend/.env.example` to `frontend/.env.local` and fill in your Supabase keys (covered in Stage 2).
3. Start the local development server:
   ```bash
   npm run dev
   ```
