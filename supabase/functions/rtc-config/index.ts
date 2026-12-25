import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };

// Secrets: METERED_TURN_URL (comma separated allowed), METERED_TURN_USERNAME, METERED_TURN_CREDENTIAL
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const iceServers: Record<string, unknown>[] = [{ urls: 'stun:stun.l.google.com:19302' }];
  const url = Deno.env.get('METERED_TURN_URL');
  if (url) {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
    if (data.user) {
      const urls = url.split(',').map((u) => u.trim()).filter(Boolean).map((u) => (/^(turns?|stun):/.test(u) ? u : `turn:${u}`));
      iceServers.push({ urls, username: Deno.env.get('METERED_TURN_USERNAME'), credential: Deno.env.get('METERED_TURN_CREDENTIAL') });
    }
  }
  return new Response(JSON.stringify({ iceServers }), { headers: { ...cors, 'Content-Type': 'application/json' } });
});
