import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeftRight, Crown, Gamepad2, LayoutGrid, LogOut, Pencil, Plus, Puzzle, Settings, ShoppingCart, Trash2, Users, X } from 'lucide-react';
import { supabase } from './lib/supabase';

const TABS = [['Dashboard Overview', LayoutGrid], ['Marketplace Management', ShoppingCart], ['User & VIP Accounts', Users], ['Game Matches & Live Streams', Gamepad2], ['Puzzle & Chapter Editor', Puzzle], ['Transactions & Wallet Logs', ArrowLeftRight], ['Global Settings & Feature Flags', Settings]] as const;
const GAMES = ['Chess', 'Checkers', 'Puzzle-S', 'Stream FX', 'Badge'];
const CATS = ['Complete Set', 'Board Theme', 'Piece Set', 'Avatar Frame', 'Effect'];
const LIST = ['All', 'Chess', 'Checkers', 'Puzzle-S', 'Free', 'Premium', 'Drafts'];
const box = 'rounded-xl border border-[#24403d] bg-[#0D1B1E] p-4';
const input = 'w-full rounded-lg border border-[#2c4a46] bg-[#090F12] px-3 py-2 text-sm text-white';
const gold = 'rounded-lg bg-[#D4AF37] px-4 py-2 text-sm font-bold text-[#090F12] disabled:opacity-50';
const ghost = 'rounded-lg border border-[#2c4a46] px-3 py-2 text-sm';
const match = (i: any, f: string) => f === 'All' || i.game === f || (f === 'Free' && i.access === 'Free') || (f === 'Premium' && i.access !== 'Free') || (f === 'Drafts' && i.status === 'draft');

function Table({ head, rows }: { head: string[]; rows: any[][] }) {
  return <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm"><thead><tr className="text-gray-400">{head.map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, n) => <tr key={n} className="border-t border-[#1d3331]">{r.map((c, i) => <td key={i} className="p-2">{c}</td>)}</tr>)}</tbody></table>{!rows.length && <p className="p-4 text-gray-400">Nothing here yet.</p>}</div>;
}

export default function AdminPortal() {
  const [role, setRole] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState('Marketplace Management');
  const [data, setData] = useState<Record<string, any[]>>({});
  const [ping, setPing] = useState<number | null>(null);
  const [edit, setEdit] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const db = supabase!;
    const start = performance.now();
    const items = await db.from('market_items').select('*').order('created_at', { ascending: false });
    setPing(items.error ? null : Math.round(performance.now() - start));
    const [users, games, coins, wallet] = await Promise.all([
      db.from('profiles').select('*').order('created_at', { ascending: false }).limit(200),
      db.from('games').select('*').order('created_at', { ascending: false }).limit(100),
      db.from('coin_ledger').select('*').order('created_at', { ascending: false }).limit(200),
      db.from('wallet_ledger').select('*').order('created_at', { ascending: false }).limit(200),
    ]);
    setData({ items: items.data || [], users: users.data || [], games: games.data || [], coins: coins.data || [], wallet: wallet.data || [] });
  };

  const enter = async () => {
    const user = (await supabase!.auth.getSession()).data.session?.user;
    if (user) {
      const { data } = await supabase!.from('app_admins').select('role').eq('user_id', user.id).maybeSingle();
      if (data) { setRole(data.role); setName(user.email || 'Admin'); history.replaceState(null, '', '/admin'); load(); }
      else { setMsg('This account is not an administrator.'); await supabase!.auth.signOut(); }
    }
    setReady(true);
  };

  useEffect(() => {
    const s = document.createElement('script');
    s.src = 'https://cdn.tailwindcss.com/3.4.17';
    document.head.append(s);
    document.title = 'Kinggdom Admin Portal';
    if (supabase) enter(); else setReady(true);
  }, []);

  const login = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setMsg('');
    const { error } = await supabase!.auth.signInWithPassword({ email: String(f.get('email')), password: String(f.get('password')) });
    if (error) setMsg(error.message); else enter();
  };

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const status = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement).value;
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true); setMsg('');
    let image_url = edit.image_url;
    if (file) {
      const path = `${crypto.randomUUID()}.${file.name.split('.').pop()}`;
      const up = await supabase!.storage.from('market').upload(path, file);
      if (up.error) { setBusy(false); return setMsg(up.error.message); }
      image_url = supabase!.storage.from('market').getPublicUrl(path).data.publicUrl;
    }
    if (!image_url) { setBusy(false); return setMsg('Add an image first.'); }
    const row = {
      name: f.name.trim(), game: f.game, category: f.category, description: f.description, access: f.access, is_premium: f.access !== 'Free',
      price: Number(f.price || 0), price_gems: Number(f.price_gems || 0), vip_discount: Number(f.vip_discount || 0), status, image_url,
      kind: f.game === 'Stream FX' || f.game === 'Badge' || f.category === 'Effect' || f.category === 'Avatar Frame' ? 'FX & Badges' : f.category === 'Board Theme' ? 'Boards' : 'Pieces',
    };
    const { error } = edit.id ? await supabase!.from('market_items').update(row).eq('id', edit.id) : await supabase!.from('market_items').insert(row);
    setBusy(false);
    if (error) setMsg(error.message); else { setEdit(null); setFile(null); setMsg(status === 'draft' ? 'Draft saved.' : 'Published.'); load(); }
  };

  const run = async (action: PromiseLike<{ error: any }>, done: string) => { const { error } = await action; setMsg(error ? error.message : done); load(); };

  if (!ready) return <p style={{ padding: 24 }}>Loading...</p>;
  if (!role) return (
    <div className="grid min-h-screen place-items-center bg-[#090F12] p-4 text-white">
      <form onSubmit={login} className={box + ' w-full max-w-sm space-y-3'}>
        <Crown className="mx-auto text-[#D4AF37]" size={44} />
        <h1 className="text-center text-xl font-bold text-[#E5B83B]">Kinggdom Admin Portal</h1>
        <input className={input} name="email" type="email" placeholder="Admin email" required />
        <input className={input} name="password" type="password" placeholder="Password" required />
        <input className={input} placeholder="2FA code (optional, not checked yet)" inputMode="numeric" />
        <button className={gold + ' w-full'}>Sign in</button>
        {msg && <p role="alert" className="text-sm text-amber-400">{msg}</p>}
      </form>
    </div>
  );

  const items = data.items || [], users = data.users || [], games = data.games || [];
  const found = (r: any) => JSON.stringify(r).toLowerCase().includes(query.toLowerCase());
  const who = (id: string) => users.find((u) => u.id === id)?.display_name || id?.slice(0, 8) || '-';
  const date = (d: string) => new Date(d).toLocaleString();
  const total = (data.coins || []).reduce((s, r) => s + Number(r.coins), 0);
  const kpis = [['Total Items', items.length], ['Chess Products', items.filter((i) => i.game === 'Chess').length], ['Checkers Products', items.filter((i) => i.game === 'Checkers').length], ['Stream FX & Badges', items.filter((i) => i.kind === 'FX & Badges').length]];

  return (
    <div className="min-h-screen bg-[#090F12] text-gray-100 md:flex">
      <aside className="border-[#24403d] bg-[#0D1B1E] p-3 md:w-64 md:border-r">
        <div className="mb-3 flex items-center gap-2 font-bold text-[#E5B83B]"><Crown /> KINGGDOM ADMIN</div>
        <nav className="flex gap-1 overflow-x-auto md:block">{TABS.map(([t, Icon]) => <button key={t} onClick={() => setTab(t)} className={'flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm ' + (t === tab ? 'bg-[#D4AF37]/15 text-[#E5B83B]' : 'text-gray-300')}><Icon size={18} />{t}</button>)}</nav>
        <button className={ghost + ' mt-3 flex items-center gap-2'} onClick={async () => { await supabase!.auth.signOut(); setRole(null); }}><LogOut size={16} />Log out</button>
      </aside>
      <main className="min-w-0 flex-1 space-y-4 p-4">
        <header className="flex flex-wrap items-center gap-3 text-xs">
          <input className={input + ' max-w-xs'} placeholder="Search products, users, transactions..." value={query} onChange={(e) => setQuery(e.target.value)} />
          <span className={ping === null ? 'text-red-400' : 'text-emerald-400'}>{ping === null ? 'Server: checking' : `Server: Online, ${ping}ms`}</span>
          <span className="text-[#E5B83B]">Coins in ledger: {total.toLocaleString()}</span>
          <span className="ml-auto">{name} ({role === 'super' ? 'Super Admin' : 'Editor'})</span>
        </header>
        {msg && <p role="status" className="text-sm text-amber-400">{msg}</p>}

        {(tab === 'Marketplace Management' || tab === 'Dashboard Overview') && <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {kpis.map(([k, v]) => <div key={k} className={box}><small className="text-gray-400">{k}</small><div className="text-2xl font-bold">{v}</div></div>)}
          <button className={gold + ' flex items-center justify-center gap-1'} onClick={() => { setTab('Marketplace Management'); setEdit({}); setFile(null); }}><Plus size={16} />Add New Marketplace Item</button>
        </div>}
        {tab === 'Dashboard Overview' && <div className="grid grid-cols-2 gap-3">{[['Players', users.length], ['Matches', games.length]].map(([k, v]) => <div key={k} className={box}>{k}<div className="text-2xl font-bold text-[#E5B83B]">{v}</div></div>)}</div>}

        {tab === 'Marketplace Management' && <>
          {edit && <form key={edit.id || 'new'} onSubmit={save} className={box + ' grid gap-3 !border-[#D4AF37] md:grid-cols-3'}>
            <div className="flex justify-between font-bold text-[#E5B83B] md:col-span-3">ADD / EDIT PRODUCT<button type="button" aria-label="Close" onClick={() => setEdit(null)}><X size={18} /></button></div>
            <label>Product Name<input className={input} name="name" defaultValue={edit.name} maxLength={60} required /></label>
            <label>Game Type<select className={input} name="game" defaultValue={edit.game}>{GAMES.map((g) => <option key={g}>{g}</option>)}</select></label>
            <label>Category<select className={input} name="category" defaultValue={edit.category}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="md:col-span-3">Product Description<textarea className={input} name="description" defaultValue={edit.description} /></label>
            <label>Access<select className={input} name="access" defaultValue={edit.access}><option value="Free">Free</option><option value="Premium">Premium</option><option value="VIP">VIP Exclusive</option></select></label>
            <label>Price in Coins<input className={input} name="price" type="number" min="0" defaultValue={edit.price || 0} /></label>
            <label>Price in Gems<input className={input} name="price_gems" type="number" min="0" defaultValue={edit.price_gems || 0} /></label>
            <label>VIP Discount %<input className={input} name="vip_discount" type="number" min="0" max="100" defaultValue={edit.vip_discount || 0} /></label>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-[#D4AF37]/60 p-3 md:col-span-2" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setFile(e.dataTransfer.files[0] || null); }}>
              {(file || edit.image_url) && <img className="h-14 w-14 rounded object-cover" alt="" src={file ? URL.createObjectURL(file) : edit.image_url} />}
              <span>Drag an image here or tap to choose (PNG or JPG, up to 5 MB)</span>
              <input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </label>
            <div className="flex flex-wrap gap-2 md:col-span-3"><button className={gold} value="active" disabled={busy}>Save &amp; Publish Live</button><button className={ghost} value="draft" disabled={busy}>Save as Draft</button><button type="button" className={ghost} onClick={() => setEdit(null)}>Cancel</button></div>
          </form>}
          <section className={box}>
            <h2 className="mb-2 font-bold">LIVE MARKETPLACE INVENTORY</h2>
            <div className="mb-2 flex gap-1 overflow-x-auto">{LIST.map((f) => <button key={f} onClick={() => setFilter(f)} className={ghost + ' whitespace-nowrap ' + (f === filter ? '!border-[#D4AF37] text-[#E5B83B]' : '')}>{f} ({items.filter((i) => match(i, f)).length})</button>)}</div>
            <Table head={['ID', 'Item Name', 'Game Type', 'Category', 'Access', 'Price (Coins / Gems)', 'Status', 'Actions']} rows={items.filter((i) => match(i, filter) && found(i)).map((i) => [
              '#' + i.id.slice(0, 6), <span className="flex items-center gap-2"><img className="h-8 w-8 rounded object-cover" alt="" src={i.image_url} />{i.name}</span>, i.game, i.category, i.access, `${i.price} / ${i.price_gems}`,
              <span className={i.status === 'active' ? 'text-emerald-400' : 'text-amber-400'}>{i.status.toUpperCase()}</span>,
              <span className="flex gap-1"><button className={ghost} aria-label="Edit" onClick={() => { setEdit(i); setFile(null); }}><Pencil size={14} /></button><button className={ghost} aria-label="Delete" onClick={() => confirm(`Delete ${i.name}?`) && run(supabase!.from('market_items').delete().eq('id', i.id), 'Deleted.')}><Trash2 size={14} /></button></span>])} />
          </section>
        </>}

        {role !== 'super' && /User|Match|Transaction/.test(tab) ? <p className={box}>Super Admin only.</p> : <>
          {tab === 'User & VIP Accounts' && <div className={box}><Table head={['Player', 'Country', 'Rating', 'W / L / D', 'VIP', 'Action']} rows={users.filter(found).map((u) => [u.display_name || u.username, u.country, u.rating, `${u.wins} / ${u.losses} / ${u.draws}`, u.is_premium ? 'Yes' : 'No',
            <button className={ghost} onClick={() => confirm(`${u.is_premium ? 'Remove VIP from' : 'Give 30 days VIP to'} ${u.display_name}?`) && run(supabase!.rpc('admin_set_premium', { target: u.id, days: u.is_premium ? 0 : 30 }), 'VIP updated.')}>{u.is_premium ? 'Remove VIP' : 'Give 30 days'}</button>])} /></div>}
          {tab === 'Game Matches & Live Streams' && <div className={box}><Table head={['Game', 'Mode', 'White', 'Black', 'Status', 'Result', 'Created']} rows={games.filter(found).map((g) => [g.game_type, g.mode, who(g.white_player_id), who(g.black_player_id), g.status, g.result || '-', date(g.created_at)])} /></div>}
          {tab === 'Transactions & Wallet Logs' && <>
            <div className={box}><h2 className="font-bold">Coins</h2><Table head={['Player', 'Type', 'Coins', 'Date']} rows={(data.coins || []).filter(found).map((r) => [who(r.user_id), r.entry_type, r.coins, date(r.created_at)])} /></div>
            <div className={box}><h2 className="font-bold">Wallet</h2><Table head={['Player', 'Type', 'Amount', 'Date']} rows={(data.wallet || []).filter(found).map((r) => [who(r.user_id), r.entry_type, `${r.amount} ${r.currency}`, date(r.created_at)])} /></div>
          </>}
        </>}
        {(tab === 'Puzzle & Chapter Editor' || tab === 'Global Settings & Feature Flags') && <p className={box}>Not built yet.</p>}
      </main>
    </div>
  );
}
