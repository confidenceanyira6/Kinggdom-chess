import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Gift } from 'lucide-react';
import { supabase } from './lib/supabase';
import './profile.css';

// Adds the "Gifts & Rewards" row under Wallet on the Profile page.
export default function Profile() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [me, setMe] = useState('');
  const [gifts, setGifts] = useState<any[]>([]);
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);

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
    return () => { sub?.unsubscribe(); observer.disconnect(); };
  }, []);

  useEffect(() => {
    setGifts([]); setCount(0);
    if (!slot || !me) return;
    supabase!.from('wallet_ledger').select('id,amount,created_at', { count: 'exact' }).eq('user_id', me).eq('entry_type', 'gift_received')
      .order('created_at', { ascending: false }).limit(20)
      .then(({ data, count }) => { setGifts(data ?? []); setCount(count ?? 0); });
  }, [slot, me]);

  if (!slot) return null;
  return createPortal(<>
    <button aria-expanded={open} onClick={() => setOpen(!open)}><Gift /> Gifts & Rewards <span className="pf-badge">{count} received</span><ChevronRight /></button>
    {open && <div className="pf-gifts">
      {gifts.length ? gifts.map((g) => <div key={g.id}><span>{new Date(g.created_at).toLocaleDateString()}</span><b>${Number(g.amount).toFixed(2)}</b></div>) : <span>No gifts received yet.</span>}
    </div>}
  </>, slot);
}
