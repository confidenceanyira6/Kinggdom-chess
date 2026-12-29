import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from './lib/supabase';
import './market.css';

type Item = { id: string; game: string; kind: string; name: string; price: number; c1: string; c2: string };
const KINDS: Record<string, string> = { all: 'All', board: 'Boards', pieces: 'Pieces', fx: 'Stream FX', badge: 'Badges' };
const read = (): string[] => { try { return JSON.parse(localStorage.getItem('kg-equipped') || '[]'); } catch { return []; } };

// Puts the colours of every switched-on item on the page, so games pick them up.
function apply(items: Item[], on: string[]) {
  for (const i of items) {
    const key = `${i.game}-${i.kind}`;
    if (!items.some((x) => x.game === i.game && x.kind === i.kind && on.includes(x.id))) { document.body.removeAttribute(`data-${key}`); continue; }
    if (!on.includes(i.id)) continue;
    document.body.setAttribute(`data-${key}`, i.id);
    document.body.style.setProperty(`--${key}-1`, i.c1);
    document.body.style.setProperty(`--${key}-2`, i.c2);
  }
}

export default function Market() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [owned, setOwned] = useState<string[]>([]);
  const [on, setOn] = useState<string[]>(read);
  const [coins, setCoins] = useState(0);
  const [shop, setShop] = useState('');
  const [kind, setKind] = useState('all');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const place = () => {
      document.querySelectorAll('.mobile-nav span').forEach((s) => { if (s.textContent === 'Events') s.textContent = 'Market'; });
      const page = document.querySelector('.page-content');
      const show = page?.querySelector(':scope>.page-heading h1')?.textContent === 'The champion’s arena';
      let node = document.querySelector<HTMLElement>('.mk');
      if (show && !node) { node = document.createElement('div'); node.className = 'mk'; page!.prepend(node); }
      else if (!show && node) { node.remove(); node = null; setShop(''); }
      setSlot(node);
    };
    const observer = new MutationObserver(place);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    place();
    return () => observer.disconnect();
  }, []);

  async function load() {
    const list = await supabase!.from('market_items').select('*').order('price');
    const mine = await supabase!.from('market_owned').select('item_id');
    const wallet = await supabase!.rpc('my_wallet');
    setItems(list.data ?? []);
    setOwned((mine.data ?? []).map((r: any) => r.item_id));
    setCoins(wallet.data?.coins ?? 0);
  }
  useEffect(() => {
    const sub = supabase!.auth.onAuthStateChange(() => { setTimeout(load, 0); }).data.subscription;
    return () => sub.unsubscribe();
  }, []);
  useEffect(() => { if (slot) { setMsg(''); void load(); } }, [slot]);
  useEffect(() => { apply(items, on); }, [items, on]);

  async function buy(i: Item) {
    const { error } = await supabase!.rpc('buy_item', { p_item: i.id });
    setMsg(error ? error.message : `${i.name} bought. Tap it to turn it on.`);
    void load();
  }
  // One item of each type can be on at a time.
  function toggle(i: Item) {
    const next = on.includes(i.id) ? on.filter((x) => x !== i.id) : [...on.filter((x) => !items.some((y) => y.id === x && y.game === i.game && y.kind === i.kind)), i.id];
    setOn(next);
    try { localStorage.setItem('kg-equipped', JSON.stringify(next)); } catch { /* storage is off */ }
    setMsg(`${i.name} is ${next.includes(i.id) ? 'on' : 'off'}.`);
  }

  if (!slot) return null;
  const list = items.filter((i) => i.game === shop && (kind === 'all' || i.kind === kind));
  return createPortal(<>
    <header>{shop && <button onClick={() => setShop('')}>‹</button>}<div><h2>Marketplace</h2><p>{shop ? `${shop === 'chess' ? 'Chess' : 'Checkers'} shop` : 'Choose a game shop'}</p></div><b>🪙 {coins.toLocaleString()}</b></header>
    {!shop ? ['chess', 'checkers'].map((g) => <button key={g} className={'mk-shop mk-' + g} onClick={() => { setShop(g); setKind('all'); }}>
      <i>{g === 'chess' ? '♚♛♞' : '⛃⛁'}</i><strong>{g} shop</strong><span>Custom boards, pieces and effects</span><em>Explore {g} · {items.filter((i) => i.game === g).length} items</em>
    </button>) : <>
      <nav>{Object.entries(KINDS).filter(([k]) => k === 'all' || items.some((i) => i.game === shop && i.kind === k)).map(([k, label]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{label}</button>)}</nav>
      {msg && <p role="status">{msg}</p>}
      <div className="mk-grid">{list.map((i) => {
        const has = owned.includes(i.id), active = on.includes(i.id);
        return <article key={i.id} className={active ? 'active' : ''}>
          <small>{KINDS[i.kind]}</small><strong>{i.name}</strong>
          <div className={'mk-art mk-' + i.kind} style={{ '--a': i.c1, '--b': i.c2 } as any}>{i.kind === 'pieces' ? (shop === 'chess' ? <><s>♚</s><u>♞</u></> : <><s>⛃</s><u>⛃</u></>) : i.kind === 'badge' ? '♛' : null}</div>
          <span>{has ? 'Owned' : `${i.price.toLocaleString()} coins`}</span>
          <button onClick={() => (has ? toggle(i) : buy(i))}>{!has ? 'Purchase' : active ? 'On' : 'Off'}</button>
        </article>;
      })}</div>
    </>}
  </>, slot);
}
