# Kinggdom Chess

Mobile-first chess social gaming foundation for Kinggdom. Built with React, TypeScript, Vite, chess.js, Supabase Auth/Postgres/Realtime and PeerJS.

## Run locally
1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (use the project's publishable key).
3. `npm install`, then `npm run dev`.

## Supabase
Project: `slvsnhvvyxenabdfvkkg`. Core tables, RLS policies, and indexes are provisioned by migration `kinggdom_chess_core_schema`. Auth profile creation is required after sign-up. Never place a service-role key or Metered secret in frontend variables.

## PeerJS / TURN
The client calls the authenticated `rtc-config` Edge Function for ICE servers. Configure Metered server-side environment variables in Supabase Edge Function secrets. STUN is a fallback only; reliable cross-network calls require working TURN credentials and device-to-device tests.

## Current implementation status
- Implemented: responsive app shell, Supabase email/password auth, player profiles, chess.js legal-move practice board, online room creation, profile/game overview, navigation, PeerJS client bootstrap.
- Foundation only: matchmaking, server-authoritative online move validation, tournament brackets, checkers rules, messaging, push notifications, wallet/payment flows, moderation/admin, and production video-call signaling. These require dedicated secure endpoints and integration testing before launch.

No service-role credentials or payment secrets belong in this repository.
