import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';

const TYPES = ['\u2654\u265A', '\u2655\u265B', '\u2656\u265C', '\u2657\u265D', '\u2658\u265E', '\u2659\u265F'];

// Cuts a sheet into pieces, removes the empty space around each, and redraws them all at one large size.
function cut(src: string, cols: number, width: number, height: number, fill: number): Promise<string[]> {
  return new Promise((done, fail) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = fail;
    img.onload = () => {
      try {
        const w = Math.floor(img.width / cols), h = Math.floor(img.height / 2);
        const cells = Array.from({ length: cols * 2 }, (_, n) => {
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          const g = c.getContext('2d')!;
          g.drawImage(img, (n % cols) * w, Math.floor(n / cols) * h, w, h, 0, 0, w, h);
          const a = g.getImageData(0, 0, w, h).data;
          let left = w, top = h, right = 0, bottom = 0;
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 40) {
            left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
          }
          return { c, left, top, w: Math.max(1, right - left), h: Math.max(1, bottom - top) };
        });
        // One scale for the whole set, so a pawn stays shorter than a king.
        const scale = Math.min((width * fill) / Math.max(...cells.map((p) => p.w)), (height * fill) / Math.max(...cells.map((p) => p.h)));
        done(cells.map((p) => {
          const out = document.createElement('canvas'); out.width = width; out.height = height;
          const pw = p.w * scale, ph = p.h * scale;
          // Tall chess pieces stand on the bottom of the square; round checkers sit in the middle.
          out.getContext('2d')!.drawImage(p.c, p.left, p.top, p.w, p.h, (width - pw) / 2, height > width ? height - ph : (height - ph) / 2, pw, ph);
          return out.toDataURL();
        }));
      } catch (e) { fail(e); }
    };
    img.src = `${src}?cut=1`;
  });
}

async function css(item: any): Promise<string> {
  const url = `url("${item.image_url}")`;
  const chess = item.game === 'Chess';
  if (item.kind === 'Boards') {
    const b = chess ? ['.chess-board', '.kg-board:not(.ten)'] : ['.checkers-board', '.kg-board.ten'];
    const all = (s: string) => b.map((x) => x + s).join(',');
    return `${all('')}{background:${url} 0 0/100% 100%!important}${all('>button')}{background:transparent!important}
      ${all('>button.sel')},${all('>button.sq-selected')}{box-shadow:inset 0 0 0 3px #E5B83B!important}${all('>button.sq-target')}{box-shadow:inset 0 0 0 3px #4ade80!important}`;
  }
  if (item.kind !== 'Pieces') return '';
  const clean = 'position:absolute!important;margin:0!important;padding:0!important;color:transparent!important;text-shadow:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;filter:none!important;background-color:transparent!important;background-repeat:no-repeat!important;background-size:100% 100%!important;pointer-events:none';
  const room = (b: string) => `${b}{overflow:visible!important}${b.split(',').map((x) => x + ' button').join(',')}{position:relative!important;overflow:visible!important}`;
  if (chess) {
    // Sheet: 6 columns (K Q R B N P), light row on top, dark row below.
    const pics = await cut(item.image_url, 6, 200, 290, 0.99);
    return `${room('.chess-board,.kg-board:not(.ten)')}
      .chess-board span[data-t],.kg-board span[data-t]{${clean};display:block!important;left:0!important;bottom:4%!important;top:auto!important;width:100%!important;height:145%!important;z-index:2}
      ${pics.map((p, n) => { const t = n % 6, light = n < 6; return `.chess-board span.${light ? 'piece-white' : 'piece-black'}[data-t="${t}"],.kg-board span.${light ? 'wp' : 'bp'}[data-t="${t}"]{background-image:url(${p})!important}`; }).join('')}`;
  }
  // Sheet: 2 columns (man, king), light row on top, dark row below.
  const [lm, lk, dm, dk] = await cut(item.image_url, 2, 200, 200, 0.98);
  return `${room('.checkers-board,.kg-board.ten')}
    .checker-piece,.kg-board i{${clean};inset:0!important;width:100%!important;height:100%!important}
    .checker-piece::before,.checker-piece::after,.kg-board i::before,.kg-board i::after{content:none!important}
    .checker-piece.red-piece,.kg-board i.red{background-image:url(${lm})!important}
    .checker-piece.blue-piece,.kg-board i.black{background-image:url(${dm})!important}
    .checker-piece.red-piece.king-piece,.kg-board i.red:not(:empty){background-image:url(${lk})!important}
    .checker-piece.blue-piece.king-piece,.kg-board i.black:not(:empty){background-image:url(${dk})!important}`;
}

// Applies the boards and pieces this player has equipped to every game screen.
export default function Skins() {
  const [style, setStyle] = useState('');

  useEffect(() => {
    if (!supabase) return;
    const db = supabase;
    const load = async () => {
      const id = (await db.auth.getSession()).data.session?.user.id;
      if (!id) return setStyle('');
      const { data: profile } = await db.from('profiles').select('skins').eq('id', id).maybeSingle();
      const ids = Object.values(profile?.skins || {}) as string[];
      if (!ids.length) return setStyle('');
      const { data } = await db.from('market_items').select('game,kind,image_url').in('id', ids);
      setStyle((await Promise.all((data || []).map((i) => css(i).catch(() => '')))).join(''));
    };
    load();
    const { data: auth } = db.auth.onAuthStateChange(() => { setTimeout(load, 0); });
    window.addEventListener('skins', load);
    // Labels each chess piece with its type so the right picture is used.
    const label = () => document.querySelectorAll<HTMLElement>('.chess-board span, .kg-board span').forEach((s) => {
      const type = TYPES.findIndex((t) => !!s.textContent && t.includes(s.textContent[0]));
      if (type >= 0) s.dataset.t = String(type);
    });
    const observer = new MutationObserver(label);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    label();
    return () => { observer.disconnect(); auth.subscription.unsubscribe(); window.removeEventListener('skins', load); };
  }, []);

  return <style>{style}</style>;
}
