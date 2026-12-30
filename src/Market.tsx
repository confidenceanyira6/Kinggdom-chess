import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from './lib/supabase';
import './market.css';

type Item = { id: number; game: string; kind: string; name: string; price: number; c1: string; c2: string; slots: string[] };
const TABS = [['all', 'All'], ['board', 'Boards'], ['pieces', 'Pieces'], ['fx', 'Camera FX'], ['frame', 'Avatars'], ['badge', 'Badges'], ['sound', 'Sound FX'], ['set', 'Bundles']];
const LABEL: Record<string, string> = { board: 'BOARD', pieces: 'PIECES', fx: 'STREAM FX', frame: 'AVATAR FRAME', badge: 'BADGE', set: 'BUNDLE' };
// Pictures kept in the public folder. The crop shows only the pieces.
const PHOTOS: Record<string, string> = { 'Medieval Paladins': '/Screenshot_20261230-023712.jpg' };

// Marks the page with every equipped item so game screens restyle themselves.
function apply(used: Item[]) {
  for (const game of ['chess', 'checkers']) for (const slot of ['board', 'pieces', 'fx', 'badge', 'frame']) {
    const key = `${game}-${slot}`;
    const i = used.find((x) => x.slots.includes(slot) && (x.game === game || x.game === 'duo'));
    if (!i) { document.body.removeAttribute(`data-${key}`); continue; }
    document.body.setAttribute(`data-${key}`, '');
    document.body.style.setProperty(`--${key}-1`, i.c1);
    document.body.style.setProperty(`--${key}-2`, i.c2);
    document.body.style.setProperty(`--${key}-name`, JSON.stringify(i.name));
  }
}

function Art({ i }: { i: Item }) {
  const [missing, setMissing] = useState(false);
  const men = i.game === 'checkers';
  if (PHOTOS[i.name] && !missing) return <div style={{ position: 'relative', overflow: 'hidden', width: '100%', maxWidth: 260, aspectRatio: '340 / 270', margin: '0 auto', borderRadius: 10 }}>
    <img src={PHOTOS[i.name]} alt={i.name} onError={() => setMissing(true)} style={{ position: 'absolute', width: '211.2%', maxWidth: 'none', left: '-60.3%', top: '-55.6%' }} />
  </div>;
  return <div className={'mk-art mk-' + i.kind} style={{ '--a': i.c1, '--b': i.c2 } as any}>
    {(i.kind === 'board' || i.kind === 'set') && <div className="mk-board" />}
    {(i.kind === 'pieces' || i.kind === 'set') && <div className="mk-row">{[0, 1, 2].map((n) => men ? <i key={n} className={n === 1 ? 'two' : ''}>♛</i> : <s key={n} className={n === 2 ? 'two' : ''}>{['\u265e', '\u265a', '\u265c'][n]}</s>)}</div>}
    {(i.kind === 'badge' || i.kind === 'frame') && <s>{i.kind === 'badge' ? '\u265b' : '\u2b22'}</s>}
  </div>;
}

export default function Market() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [owned, setOwned] = useState<Record<number, boolean>>({});
  const [coins, setCoins] = useState(0);
  const [shop, setShop] = useState('');
  const [tab, setTab] = useState('all');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const list = await supabase!.from('market_items').select('*').order('id');
    const mine = await supabase!.from('market_owned').select('item_id,equipped');
    const wallet = await supabase!.rpc('my_wallet');
    const all: Item[] = list.data ?? [];
    const have: Record<number, boolean> = Object.fromEntries((mine.data ?? []).map((r: any) => [r.item_id, r.equipped]));
    setItems(all); setOwned(have); setCoins(wallet.data?.coins ?? 0);
    apply(all.filter((i) => have[i.id]));
  }
  useEffect(() => {
    const sub = supabase!.auth.onAuthStateChange(() => { setTimeout(load, 0); }).data.subscription;
    const place = () => {
      document.querySelectorAll('.mobile-nav span').forEach((s) => { if (s.textContent === 'Events') s.textContent = 'Market'; });
      const page = document.querySelector('.page-content');
      const show = page?.querySelector(':scope>.page-heading h1')?.textContent === 'The champion\u2019s arena';
      let node = document.querySelector<HTMLElement>('.mk');
      if (show && !node) { node = document.createElement('div'); node.className = 'mk'; page!.prepend(node); }
      else if (!show && node) { node.remove(); node = null; setShop(''); }
      setSlot(node);
    };
    const observer = new MutationObserver(place);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    place();
    return () => { sub.unsubscribe(); observer.disconnect(); };
  }, []);
  useEffect(() => { if (slot) { setMsg(''); void load(); } }, [slot]);

  async function act(i: Item) {
    setBusy(true);
    const { error } = await supabase!.rpc(i.id in owned ? 'equip_item' : 'buy_item', { p_item: i.id });
    setMsg(error ? error.message : '');
    await load();
    setBusy(false);
  }
  const button = (i: Item) => <button className={owned[i.id] ? 'worn' : ''} disabled={busy} onClick={() => act(i)}>{!(i.id in owned) ? 'PURCHASE' : owned[i.id] ? '\u2713 EQUIPPED' : 'USE'}</button>;
  const hero = (i: Item) => <article key={i.id} className="mk-hero">
    <small>{i.game === 'duo' ? 'NEW ARRIVAL' : 'ROYAL MYTHIC \u2022 EXCLUSIVE RELEASE'}</small><h3>{i.name}</h3><Art i={i} />
    <div><b>\ud83e\ude99 {i.price.toLocaleString()} COINS</b>{button(i)}</div>
  </article>;
  const card = (i: Item) => <article key={i.id} className={owned[i.id] ? 'active' : ''}>
    <small>{LABEL[i.kind]}</small><strong>{i.name}</strong><Art i={i} />
    <span>\ud83e\ude99 {i.price.toLocaleString()} Coins</span>{button(i)}
  </article>;

  if (!slot) return null;
  const mine = items.filter((i) => i.game === shop);
  const featured = mine.find((i) => i.kind === 'set');
  const top = mine.find((i) => PHOTOS[i.name] && (tab === 'all' || i.kind === tab));
  const list = mine.filter((i) => i !== top && (tab === 'all' ? i !== featured : i.kind === tab));
  return createPortal(<>
    <header>{shop && <button onClick={() => setShop('')}>\u2039</button>}<div><h2>{shop ? `${shop.toUpperCase()} MARKETPLACE` : 'MARKETPLACE'}</h2><p>{shop ? 'Gold, silver, diamond and gemstone treasures' : 'Choose a game shop to browse boards, pieces and themes'}</p></div><b>\ud83e\ude99 {coins.toLocaleString()}<small>COINS</small></b></header>
    {msg && <p role="status">{msg}</p>}
    {!shop ? <>
      {['chess', 'checkers'].map((g) => <button key={g} className={'mk-shop mk-' + g} onClick={() => { setShop(g); setTab('all'); }}>
        <i>{g === 'chess' ? '\u265b\u265a\u265e' : '\u26c3\u26c1'}</i><strong>{g.toUpperCase()} SHOP</strong><span>{g === 'chess' ? 'Custom boards, royal piece sets and game effects' : 'Custom checker pieces, boards and effects'}</span><em>EXPLORE {g.toUpperCase()} \u2192</em><small>{items.filter((i) => i.game === g).length} ITEMS</small>
      </button>)}
      <h4>FEATURED BUNDLES &amp; NEW ARRIVALS</h4>
      {items.filter((i) => i.game === 'duo').map(hero)}
    </> : <>
      <nav>{TABS.map(([k, label]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{k === 'pieces' && shop === 'checkers' ? 'Checker Pieces' : label}</button>)}</nav>
      {top && <div className="mk-grid" style={{ gridTemplateColumns: '1fr' }}>{card(top)}</div>}
      {tab === 'all' && featured && hero(featured)}
      <div className="mk-grid" style={{ gridTemplateColumns: '1fr' }}>{list.map(card)}</div>
      {!top && !list.length && <p>Nothing here yet.</p>}
    </>}
  </>, slot);
}
