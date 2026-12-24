import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };

// TURN secrets (optional): TURN_URLS (comma separated), TURN_USERNAME, TURN_CREDENTIAL
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const iceServers: Record<string, unknown>[] = [{ urls: 'stun:stun.l.google.com:19302' }];
  const urls = Deno.env.get('TURN_URLS');
  if (urls) {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
    if (data.user) iceServers.push({ urls: urls.split(','), username: Deno.env.get('TURN_USERNAME'), credential: Deno.env.get('TURN_CREDENTIAL') });
  }
  return new Response(JSON.stringify({ iceServers }), { headers: { ...cors, 'Content-Type': 'application/json' } });
});
