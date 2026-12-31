import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Bell, Crown, Gamepad2, Home, Mail, Plus, ShoppingBag, Store, Trash2, UserRound, Users, X } from 'lucide-react';
import { supabase } from './lib/supabase';
import './market.css';

const FILTERS = ['All', 'Chess', 'Checkers', 'Boards', 'Pieces', 'FX & Badges'];
const NAV = [['Home', Home], ['Play', Gamepad2], ['Community', Users], ['Market', Store], ['Inbox', Mail], ['Profile', UserRound]] as const;
// Uses the app's own buttons so navigation stays in one place.
const press = (selector: string, index = 0) => (document.querySelectorAll(selector)[index] as HTMLElement | undefined)?.click();

function MarketPage() {
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState('All');
  const [me, setMe] = useState({ initial: 'G', coins: 0, admin: false });
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from('market_items').select('*').order('created_at', { ascending: false });
    if (error) setError(error.message); else setItems(data || []);
  };

  useEffect(() => {
    if (!supabase) return;
    const db = supabase;
    load();
    (async () => {
      const id = (await db.auth.getSession()).data.session?.user.id;
      if (!id) return;
      const [p, l, a] = await Promise.all([
        db.from('profiles').select('display_name').eq('id', id).maybeSingle(),
        db.from('coin_ledger').select('coins').eq('user_id', id),
        db.from('app_admins').select('user_id').eq('user_id', id).maybeSingle(),
      ]);
      setMe({ initial: p.data?.display_name?.[0]?.toUpperCase() || 'P', coins: (l.data || []).reduce((s: number, r: any) => s + Number(r.coins), 0), admin: !!a.data });
    })();
    const channel = db.channel('market').on('postgres_changes', { event: '*', schema: 'public', table: 'market_items' }, load).subscribe();
    return () => { db.removeChannel(channel); };
  }, []);

  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get('image') as File;
    const premium = form.get('status') === 'Premium';
    setBusy(true); setError('');
    const path = `${crypto.randomUUID()}.${file.name.split('.').pop()}`;
    const upload = await supabase!.storage.from('market').upload(path, file);
    const failed = upload.error || (await supabase!.from('market_items').insert({
      name: String(form.get('name')).trim(), game: form.get('game'), kind: form.get('kind'), is_premium: premium,
      price: premium ? Number(form.get('price')) : 0, image_url: supabase!.storage.from('market').getPublicUrl(path).data.publicUrl,
    })).error;
    setBusy(false);
    if (failed) setError(failed.message); else { setAdding(false); load(); }
  };

  const remove = async (id: string) => {
    const { error } = await supabase!.from('market_items').delete().eq('id', id);
    if (error) setError(error.message); else load();
  };

  const shown = items.filter((i) => filter === 'All' || i.game === filter || i.kind === filter);

  return (
    <div className="mkt">
      <header>
        <Crown /><strong>KINGDOM <b>CHESS</b></strong>
        <button aria-label="Notifications" onClick={() => press('.head-actions .round-btn')}><Bell /></button>
        <button className="mkt-avatar" aria-label="Profile" onClick={() => press('.mobile-nav button', 5)}>{me.initial}</button>
      </header>
      <main>
        <div className="mkt-title"><h1>MARKETPLACE</h1><span>{me.coins.toLocaleString()} Coins &nbsp; 0 Gems</span></div>
        <p>Browse, buy, and collect custom boards, pieces &amp; effects</p>
        <div className="mkt-pills">{FILTERS.map((f) => <button key={f} className={f === filter ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div>
        {me.admin && <button className="mkt-add" onClick={() => setAdding(!adding)}>{adding ? <X /> : <Plus />} {adding ? 'Close' : 'Admin: add item'}</button>}
        {adding && (
          <form onSubmit={add}>
            <input name="name" placeholder="Item name" maxLength={60} required />
            <select name="game"><option>Chess</option><option>Checkers</option></select>
            <select name="kind"><option>Boards</option><option>Pieces</option><option>FX &amp; Badges</option></select>
            <select name="status"><option>Free</option><option>Premium</option></select>
            <input name="price" type="number" min="0" placeholder="Price in coins (Premium only)" />
            <input name="image" type="file" accept="image/png,image/jpeg,image/webp" required />
            <button className="mkt-add" disabled={busy}>{busy ? 'Adding\u2026' : 'Add item'}</button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
        {shown.length ? (
          <div className="mkt-grid">{shown.map((i) => (
            <article key={i.id}>
              <img src={i.image_url} alt={i.name} />
              <b>{i.name}</b><small>{i.game} \u00b7 {i.kind}</small>
              <em>{i.is_premium ? `Premium \u00b7 ${i.price.toLocaleString()} coins` : 'Free'}</em>
              {me.admin && <button aria-label={`Delete ${i.name}`} onClick={() => remove(i.id)}><Trash2 /></button>}
            </article>
          ))}</div>
        ) : (
          <div className="mkt-empty"><ShoppingBag /><h2>Marketplace is Empty</h2><p>Items added from the Admin Panel will appear here.</p></div>
        )}
      </main>
      <nav>{NAV.map(([label, Icon], index) => <button key={label} className={label === 'Market' ? 'on' : ''} onClick={() => press('.mobile-nav button', index)}><Icon />{label}</button>)}</nav>
    </div>
  );
}

// Shows the Marketplace in place of the old Events page.
export default function Market() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const check = () => {
      document.querySelectorAll('.mobile-nav span, .side-link').forEach((s) => { if (s.textContent === 'Events') s.lastChild!.textContent = 'Market'; });
      setShow(document.querySelector('.page-content>.page-heading h1')?.textContent === 'The champion\u2019s arena');
    };
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    check();
    return () => observer.disconnect();
  }, []);
  return show ? createPortal(<MarketPage />, document.body) : null;
}
