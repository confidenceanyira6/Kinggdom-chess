import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Gift, Plus } from 'lucide-react';
import { supabase } from './lib/supabase';
import './profile.css';
import './gifts.css';

const GIFTS = [
  ['👏', 'Clap', 50], ['♟️🎖️', 'Pawn Salute', 100], ['🔥♜', 'Fire Move', 200],
  ['🐎✨', 'Knight Charge', 500], ['♛💎', 'Royal Queen', 1000], ['👑', 'Golden Crown', 2500],
] as const;

// Adds the "Gifts & Rewards" row on the Profile page and the gift shop it opens.
export default function Profile() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [me, setMe] = useState('');
  const [count, setCount] = useState(0);
  const [coins, setCoins] = useState(0);
  const [host, setHost] = useState(false);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(-1);
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sub = supabase?.auth.onAuthStateChange((_e, s) => setMe(s?.user.id ?? '')).data.subscription;
    const place = () => {
      const list = document.querySelector('.profile-actions');
      let node = document.querySelector<HTMLElement>('.pf-slot');
      if (list && !node && list.firstElementChild) { node = document.createElement('div'); node.className = 'pf-slot'; list.firstElementChild.after(node); }
      if (!list) { setOpen(false); node = null; }
      setSlot(node);
    };
    const observer = new MutationObserver(place);
    observer.observe(document.body, { childList: true, subtree: true });
    place();
    const nav = (e: Event) => { if ((e.target as HTMLElement).closest('.mobile-nav')) setOpen(false); };
    document.addEventListener('click', nav, true);
    return () => { sub?.unsubscribe(); observer.disconnect(); document.removeEventListener('click', nav, true); };
  }, []);

  useEffect(() => {
    setCount(0); setCoins(0); setHost(false); setMessage('');
    if (!slot || !me) return;
    supabase!.from('wallet_ledger').select('id', { count: 'exact', head: true }).eq('user_id', me).eq('entry_type', 'gift_received').then(({ count }) => setCount(count ?? 0));
    supabase!.rpc('my_wallet').then(({ data }) => setCoins(data?.coins ?? 0));
    supabase!.from('tournaments').select('id').eq('host_id', me).limit(1).then(({ data }) => setHost(!!data?.length));
  }, [slot, me, open]);

  async function send() {
    if (!me) return setMessage('Sign in first.');
    if (pick < 0) return setMessage('Select a gift first.');
    if (!to.trim()) return setMessage('Enter the username of the player or host.');
    setBusy(true); setMessage('');
    const { data, error } = await supabase!.rpc('send_gift', { p_username: to, p_coins: GIFTS[pick][2] });
    setBusy(false);
    if (error) setMessage(error.message); else { setCoins(data.coins); setMessage(`${GIFTS[pick][1]} sent.`); }
  }
  const topUp = () => { setOpen(false); document.querySelector<HTMLButtonElement>('.profile-actions>button')?.click(); };

  if (!slot) return null;
  return <>
    {createPortal(<button onClick={() => setOpen(true)}><Gift /> Gifts & Rewards <span className="pf-badge">{count} received</span><ChevronRight /></button>, slot)}
    {open && createPortal(
      <div className="gf">
        <div className="gf-scroll">
          <button className="gf-back" onClick={() => setOpen(false)}><ChevronLeft size={16} /> THE BOARD IS YOURS</button>
          <h2>Kinggdom Gifts</h2>
          <p>Support players & hosts during live matches.</p>
          <div className="gf-bal"><span>🪙</span><b>Your Balance: {coins.toLocaleString()} Coins</b><button onClick={topUp}><Plus size={14} /> Top Up</button></div>
          <div className="gf-grid">{GIFTS.map(([icon, name, price], i) => <button key={name} aria-pressed={pick === i} onClick={() => { setPick(i); setMessage(''); }}>
            <i>{icon}</i><b>{name}</b><small>${(price / 100).toFixed(2)} · {price.toLocaleString()} coins</small></button>)}</div>
          {host && <div className="gf-split">Gift revenue split: <b>70% to the player · 30% to Blackwolf LTD</b> after payment-processing charges.</div>}
        </div>
        <div className="gf-foot">
          {pick >= 0 && <input value={to} placeholder="Send to (username)" onChange={(e) => setTo(e.target.value)} />}
          {message && <p role="status">{message}</p>}
          <button disabled={busy} onClick={send}><Gift size={18} /> {busy ? 'Sending…' : 'Send Selected Gift'}</button>
          <small>Select any gift above to send instantly during live streams.</small>
        </div>
      </div>, document.body)}
  </>;
}
