# Instacart Retailer Eligibility Checker

A Next.js App Router experience that captures business details and SKU catalogs to determine whether a farm or local store is eligible for Instacart retailer onboarding. Uses Supabase for persistence and storage.

## Getting started
1. Create a `.env.local` file with your Supabase credentials:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   ```
2. Install dependencies and run the dev server:
   ```
   npm install
   npm run dev
   ```

## Flow overview
- **Business info:** capture revenue, GMV, store count, e-commerce, channel provider, and POS data.
- **SKU ingestion:** upload product photos to Supabase storage, import via Square (mocked), or upload a CSV catalog.
- **Eligibility result:** the backend evaluates thresholds, stores SKUs and results in Supabase, and surfaces a clear YES/NO with reasons.
