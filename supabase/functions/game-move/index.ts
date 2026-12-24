import { createClient } from 'npm:@supabase/supabase-js@2';
import { Chess } from 'npm:chess.js@1';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// Checkers board: 64 chars, '.' empty, r/b men, R/B kings. 'w' turn = red (moves first, upward).
const START = Array.from({ length: 64 }, (_, i) => { const r = Math.floor(i / 8), c = i % 8; return (r + c) % 2 && r < 3 ? 'b' : (r + c) % 2 && r > 4 ? 'r' : '.'; }).join('');

function steps(b: string[], i: number, jump: boolean): number[] {
  const p = b[i], r = Math.floor(i / 8), c = i % 8;
  const dirs = p === 'r' ? [-1] : p === 'b' ? [1] : [-1, 1];
  const out: number[] = [];
  for (const dr of dirs) for (const dc of [-1, 1]) {
    const n = jump ? 2 : 1, tr = r + dr * n, tc = c + dc * n;
    if (tr < 0 || tr > 7 || tc < 0 || tc > 7 || b[tr * 8 + tc] !== '.') continue;
    if (jump) { const mid = b[(r + dr) * 8 + c + dc]; if (mid === '.' || mid.toLowerCase() === p.toLowerCase()) continue; }
    out.push(tr * 8 + tc);
  }
  return out;
}
const mine = (b: string[], colour: string) => b.map((p, i) => (p.toLowerCase() === colour ? i : -1)).filter((i) => i >= 0);

function checkers(board: string, turn: string, path: number[]) {
  const b = board.split(''), colour = turn === 'w' ? 'r' : 'b';
  if (!Array.isArray(path) || path.length < 2 || !path.every((n) => Number.isInteger(n) && n >= 0 && n < 64) || b[path[0]].toLowerCase() !== colour) throw new Error('Illegal move');
  const mustJump = mine(b, colour).some((i) => steps(b, i, true).length);
  if (!mustJump && path.length !== 2) throw new Error('Illegal move');
  let at = path[0], crowned = false;
  for (const to of path.slice(1)) {
    if (crowned || !steps(b, at, mustJump).includes(to)) throw new Error(mustJump ? 'You must complete the capture' : 'Illegal move');
    if (mustJump) b[(at + to) / 2] = '.';
    b[to] = b[at]; b[at] = '.'; at = to;
    const row = Math.floor(to / 8);
    if ((b[to] === 'r' && row === 0) || (b[to] === 'b' && row === 7)) { b[to] = b[to].toUpperCase(); crowned = true; }
  }
  if (mustJump && !crowned && steps(b, at, true).length) throw new Error('You must complete the capture');
  const other = colour === 'r' ? 'b' : 'r';
  const alive = mine(b, other).some((i) => steps(b, i, false).length || steps(b, i, true).length);
  return { fen: b.join(''), san: path.join(mustJump ? 'x' : '-'), over: !alive };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return reply({ error: 'Sign in first' }, 401);
    const { game_id, from, to, promotion, path } = await req.json();
    const { data: g } = await db.from('games').select('*').eq('id', game_id).maybeSingle();
    if (!g || ![g.white_player_id, g.black_player_id].includes(user.id)) return reply({ error: 'Game not found' }, 404);
    if (g.status !== 'active') return reply({ error: 'Game is not active' }, 409);
    if (user.id !== (g.turn === 'w' ? g.white_player_id : g.black_player_id)) return reply({ error: 'Not your turn' }, 409);
    const next = g.turn === 'w' ? 'b' : 'w', winner = g.turn === 'w' ? 'white' : 'black';
    let fen: string, pgn = g.pgn as string, san: string, result: string | null = null;
    if (g.game_type === 'chess') {
      const chess = new Chess();
      if (pgn) chess.loadPgn(pgn);
      const move = chess.move({ from, to, promotion: promotion ?? 'q' });
      fen = chess.fen(); pgn = chess.pgn(); san = move.san;
      if (chess.isCheckmate()) result = winner; else if (chess.isGameOver()) result = 'draw';
    } else {
      const out = checkers(g.fen === 'start' ? START : g.fen, g.turn, path);
      fen = out.fen; san = out.san;
      if (out.over) result = winner;
    }
    const { error } = await db.rpc('apply_move', { p_game_id: g.id, p_player: user.id, p_prev_updated: g.updated_at, p_fen: fen, p_pgn: pgn, p_turn: next, p_san: san, p_result: result });
    if (error) return reply({ error: error.message }, 409);
    return reply({ fen, turn: next, san, result });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : 'Bad request' }, 400);
  }
});
