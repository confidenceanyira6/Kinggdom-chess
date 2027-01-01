import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';

const TYPES = ['\u2654\u265A', '\u2655\u265B', '\u2656\u265C', '\u2657\u265D', '\u2658\u265E', '\u2659\u265F'];

function css(item: any) {
  const url = `url("${item.image_url}")`;
  const chess = item.game === 'Chess';
  if (item.kind === 'Boards') {
    const b = chess ? ['.chess-board', '.kg-board:not(.ten)'] : ['.checkers-board', '.kg-board.ten'];
    const all = (s: string) => b.map((x) => x + s).join(',');
    return `${all('')}{background:${url} 0 0/100% 100%!important}${all('>button')}{background:transparent!important}
      ${all('>button.sel')},${all('>button.sq-selected')}{box-shadow:inset 0 0 0 3px #E5B83B!important}${all('>button.sq-target')}{box-shadow:inset 0 0 0 3px #4ade80!important}`;
  }
  const base = `display:block!important;width:90%!important;height:auto!important;aspect-ratio:1;margin:auto;color:transparent!important;text-shadow:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;filter:none!important;background:${url} no-repeat!important`;
  if (chess) {
    // Sheet: 6 columns (K Q R B N P), light row on top, dark row below.
    // The column rules must be as specific as the base rule, or the base resets every piece to the King.
    return `.chess-board span[data-t],.kg-board span[data-t]{${base};background-size:600% 200%!important}
      ${TYPES.map((_, i) => `.chess-board span[data-t="${i}"],.kg-board span[data-t="${i}"]{background-position-x:${i * 20}%!important}`).join('')}
      span.piece-white[data-t],span.wp[data-t]{background-position-y:0%!important}span.piece-black[data-t],span.bp[data-t]{background-position-y:100%!important}`;
  }
  // Sheet: 2 columns (man, king), light row on top, dark row below.
  return `.checker-piece,.kg-board i{${base};background-size:200% 200%!important;background-position:0% 0%!important}
    .checker-piece::before,.checker-piece::after,.kg-board i::before,.kg-board i::after{content:none!important}
    .checker-piece.blue-piece,.kg-board i.black{background-position-y:100%!important}
    .checker-piece.king-piece,.kg-board i:not(:empty){background-position-x:100%!important}`;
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
      setStyle((data || []).map(css).join(''));
    };
    load();
    const { data: auth } = db.auth.onAuthStateChange(() => { setTimeout(load, 0); });
    window.addEventListener('skins', load);
    // Labels each chess piece with its type so the sheet can be lined up.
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
