import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Bell, Crown, Gamepad2, Home, Mail, Pencil, Plus, ShoppingBag, Store, Trash2, UserRound, Users, X } from 'lucide-react';
import { supabase } from './lib/supabase';
import './market.css';

const FILTERS = ['All', 'Chess', 'Checkers', 'Boards', 'Pieces', 'FX & Badges'];
const PLANS = [['Challenger', '$3.87'], ['Grandmaster Host', '$7.98'], ['Kinggdom Elite', '$14.49']];
const NAV = [['Home', Home], ['Play', Gamepad2], ['Community', Users], ['Market', Store], ['Inbox', Mail], ['Profile', UserRound]] as const;
// Uses the app's own buttons so navigation stays in one place.
const press = (selector: string, index = 0) => (document.querySelectorAll(selector)[index] as HTMLElement | undefined)?.click();
const slot = (i: any) => `${i.game}-${i.kind}`;

function MarketPage() {
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState('All');
  const [me, setMe] = useState<any>({ id: '', initial: 'G', coins: 0, admin: false, skins: {} });
  const [form, setForm] = useState<any>(null); // null = closed, {} = new item, item = editing
  const [premium, setPremium] = useState(false);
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
        db.from('profiles').select('display_name,skins').eq('id', id).maybeSingle(),
        db.from('coin_ledger').select('coins').eq('user_id', id),
        db.from('app_admins').select('user_id').eq('user_id', id).maybeSingle(),
      ]);
      setMe({ id, skins: p.data?.skins || {}, initial: p.data?.display_name?.[0]?.toUpperCase() || 'P', coins: (l.data || []).reduce((s: number, r: any) => s + Number(r.coins), 0), admin: !!a.data });
    })();
    const channel = db.channel('market').on('postgres_changes', { event: '*', schema: 'public', table: 'market_items' }, load).subscribe();
    return () => { db.removeChannel(channel); };
  }, []);

  // Tap Use to equip, tap again to go back to the default look.
  const use = async (item: any) => {
    if (!me.id) { setError('Sign in to use items.'); return; }
    const skins = { ...me.skins };
    if (skins[slot(item)] === item.id) delete skins[slot(item)]; else skins[slot(item)] = item.id;
    const { error } = await supabase!.from('profiles').update({ skins }).eq('id', me.id);
    if (error) { setError(error.message); return; }
    setMe({ ...me, skins });
    window.dispatchEvent(new Event('skins'));
  };

  const open = (item: any) => { setForm(item); setPremium(!!item?.is_premium); setError(''); };

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const file = data.get('image') as File;
    setBusy(true); setError('');
    let image_url = form.image_url;
    if (file?.size) {
      const path = `${crypto.randomUUID()}.${file.name.split('.').pop()}`;
      const upload = await supabase!.storage.from('market').upload(path, file);
      if (upload.error) { setBusy(false); setError(upload.error.message); return; }
      image_url = supabase!.storage.from('market').getPublicUrl(path).data.publicUrl;
    }
    const row = {
      name: String(data.get('name')).trim(), description: String(data.get('description')).trim(),
      game: data.get('game'), kind: data.get('kind'), image_url,
      is_premium: premium, access: premium ? 'Premium' : 'Free',
      required_plan: premium ? data.get('plan') : null,
      price: premium ? Number(data.get('price')) : 0,
    };
    const table = supabase!.from('market_items');
    const { error } = form.id ? await table.update(row).eq('id', form.id) : await table.insert(row);
    setBusy(false);
    if (error) setError(error.message); else { setForm(null); load(); window.dispatchEvent(new Event('skins')); }
  };

  const remove = async (item: any) => {
    if (!window.confirm(`Delete ${item.name}?`)) return;
    const { error } = await supabase!.from('market_items').delete().eq('id', item.id);
    if (error) setError(error.message); else { load(); window.dispatchEvent(new Event('skins')); }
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
        {me.admin && <button className="mkt-add" onClick={() => open(form ? null : {})}>{form ? <X /> : <Plus />} {form ? 'Close' : 'Admin: add item'}</button>}
        {me.admin && form && (
          <form key={form.id || 'new'} onSubmit={save}>
            <input name="name" placeholder="Item name" maxLength={60} defaultValue={form.name} required />
            <input name="description" placeholder="Description" maxLength={200} defaultValue={form.description} required />
            <select name="game" defaultValue={form.game}><option>Chess</option><option>Checkers</option></select>
            <select name="kind" defaultValue={form.kind}><option>Boards</option><option>Pieces</option><option>FX &amp; Badges</option></select>
            <select aria-label="Access" value={premium ? 'Premium' : 'Free'} onChange={(e) => setPremium(e.target.value === 'Premium')}><option>Free</option><option>Premium</option></select>
            {premium && <>
              <select name="plan" aria-label="Subscription plan" defaultValue={form.required_plan || ''} required>
                <option value="" disabled>Choose subscription plan</option>
                {PLANS.map(([name, cost]) => <option key={name} value={name}>{name} ({cost}/month)</option>)}
              </select>
              <input name="price" type="number" min="1" placeholder="Price in coins" defaultValue={form.price || ''} required />
            </>}
            <p>Pieces: transparent PNG sheet, light row on top. Chess is 6 across (King, Queen, Rook, Bishop, Knight, Pawn), checkers is 2 across (piece, king). Boards: flat square, no border.</p>
            <input name="image" type="file" accept="image/png,image/jpeg,image/webp" required={!form.id} />
            <button className="mkt-add" disabled={busy}>{busy ? 'Saving\u2026' : form.id ? 'Save changes' : 'Add item'}</button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
        {shown.length ? (
          <div className="mkt-grid">{shown.map((i) => (
            <article key={i.id}>
              <img src={i.image_url} alt={i.description || i.name} />
              <small>{i.description || i.name}</small>
              <em>{i.is_premium ? `${i.price.toLocaleString()} coins${i.required_plan ? ` (${i.required_plan} plan)` : ''}` : 'Free'}</em>
              {i.kind !== 'FX & Badges' && (!i.is_premium || me.admin
                ? <button onClick={() => use(i)}>{me.skins[slot(i)] === i.id ? 'Equipped' : 'Use'}</button>
                : <button disabled>Locked</button>)}
              {me.admin && <>
                <button aria-label={`Edit ${i.name}`} onClick={() => open(i)}><Pencil /></button>
                <button aria-label={`Delete ${i.name}`} onClick={() => remove(i)}><Trash2 /></button>
              </>}
            </article>
          ))}</div>
        ) : (
          <div className="mkt-empty"><ShoppingBag /><h2>Marketplace is Empty</h2><p>New items will appear here.</p></div>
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
