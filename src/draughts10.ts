// International draughts, 10x10. '.' empty, r/b men, R/B kings. r moves up.
export const START = Array.from({ length: 100 }, (_, i) => { const r = Math.floor(i / 10), dark = (r + (i % 10)) % 2 === 1; return dark && r < 4 ? 'b' : dark && r > 5 ? 'r' : '.'; }).join('');
export type Move = { path: number[]; fen: string; taken: number };
const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const at = (i: number, d: number[], n: number) => { const r = Math.floor(i / 10) + d[0] * n, c = (i % 10) + d[1] * n; return r >= 0 && r < 10 && c >= 0 && c < 10 ? r * 10 + c : -1; };

export function legalMoves(board: string, colour: string): Move[] {
  const captures: Move[] = [], quiet: Move[] = [];
  for (let from = 0; from < 100; from++) {
    const piece = board[from];
    if (piece.toLowerCase() !== colour) continue;
    const king = piece !== colour;
    const finish = (path: number[], taken: number[]) => {
      const b = board.split(''), end = path[path.length - 1], row = Math.floor(end / 10);
      b[from] = '.'; taken.forEach((t) => { b[t] = '.'; });
      b[end] = !king && row === (colour === 'r' ? 0 : 9) ? piece.toUpperCase() : piece;
      (taken.length ? captures : quiet).push({ path, fen: b.join(''), taken: taken.length });
    };
    const empty = (i: number) => i >= 0 && (i === from || board[i] === '.');
    const jump = (pos: number, path: number[], taken: number[]) => {
      let more = false;
      for (const d of DIRS) {
        let n = 1;
        if (king) while (empty(at(pos, d, n))) n++;
        const mid = at(pos, d, n);
        if (mid < 0 || empty(mid) || board[mid].toLowerCase() === colour || taken.includes(mid)) continue;
        for (let m = n + 1; empty(at(pos, d, m)); m++) {
          more = true;
          const to = at(pos, d, m);
          jump(to, [...path, to], [...taken, mid]);
          if (!king) break;
        }
      }
      if (!more && taken.length) finish(path, taken);
    };
    jump(from, [from], []);
    for (const d of DIRS) {
      if (!king && d[0] !== (colour === 'r' ? -1 : 1)) continue;
      for (let n = 1; ; n++) {
        const to = at(from, d, n);
        if (to < 0 || board[to] !== '.') break;
        finish([from, to], []);
        if (!king) break;
      }
    }
  }
  const most = Math.max(0, ...captures.map((m) => m.taken));
  return most ? captures.filter((m) => m.taken === most) : quiet;
}
