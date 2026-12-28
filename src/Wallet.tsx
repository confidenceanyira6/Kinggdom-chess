import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from './lib/supabase';
import './wallet.css';

// Replaces the Wallet page content with the two balances.
export default function Wallet() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [me, setMe] = useState('');
  const [host, setHost] = useState(false);
  const [bal, setBal] = useState({ wallet: 0, coins: 0 });
  const [coins, setCoins] = useState('100');
  const [to, setTo] = useState('');
  const [gift, setGift] = useState('10');
  const [amount, setAmount] = useState('');
  const [account, setAccount] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sub = supabase?.auth.onAuthStateChange((_e, s) => setMe(s?.user.id ?? '')).data.subscription;
    const place = () => {
      const hero = document.querySelector('.wallet-hero');
      let node = document.querySelector<HTMLElement>('.wk');
      if (hero && !node) { node = document.createElement('div'); node.className = 'wk'; hero.before(node); }
      else if (!hero && node) { node.remove(); node = null; }
      setSlot(node);
    };
    const observer = new MutationObserver(place);
    observer.observe(document.body, { childList: true, subtree: true });
    place();
    return () => { sub?.unsubscribe(); observer.disconnect(); };
  }, []);

  useEffect(() => {
    setBal({ wallet: 0, coins: 0 }); setHost(false); setMessage('');
    if (!slot || !me) return;
    const load = () => supabase!.rpc('my_wallet').then(({ data }) => { if (data) setBal(data); });
    load();
    // Gifts received while this page is open appear within a few seconds.
    const timer = setInterval(load, 4000);
    // Only tournament hosts see the gift split.
    supabase!.from('tournaments').select('id').eq('host_id', me).limit(1).then(({ data }) => setHost(!!data?.length));
    return () => clearInterval(timer);
  }, [slot, me]);

  async function run(fn: string, args: object, done: string) {
    if (!me) return setMessage('Sign in first.');
    setBusy(true); setMessage('');
    const { data, error } = await supabase!.rpc(fn, args);
    setBusy(false);
    if (error) setMessage(error.message); else { setBal(data); setMessage(done); }
  }

  if (!slot) return null;
  const want = Math.max(0, Number(amount) || 0);
  const fee = Number((want * 0.01).toFixed(2));
  return createPortal(<>
    <div className="wk-two">
      <div><small>WALLET BALANCE</small><b>${Number(bal.wallet).toFixed(2)}</b><span>Deposits and gifts received. You can withdraw this.</span></div>
      <div><small>COIN BALANCE</small><b>🪙 {bal.coins}</b><span>For sending gifts. Cannot be withdrawn.</span></div>
    </div>
    {message && <p role="status">{message}</p>}
    <section><h4>DEPOSIT</h4><button disabled>Deposits are not open yet</button><span>Deposit charge: free.</span></section>
    <section><h4>BUY COINS (100 coins = $1)</h4>
      <input type="number" min="100" value={coins} onChange={(e) => setCoins(e.target.value)} />
      <button disabled={busy} onClick={() => run('buy_coins', { p_coins: Math.floor(Number(coins)) }, 'Coins added.')}>Buy from wallet balance</button></section>
    <section><h4>SEND A GIFT</h4>
      <input value={to} placeholder="Player username" onChange={(e) => setTo(e.target.value)} />
      <input type="number" min="10" value={gift} onChange={(e) => setGift(e.target.value)} />
      <button disabled={busy} onClick={() => run('send_gift', { p_username: to, p_coins: Math.floor(Number(gift)) }, 'Gift sent.')}>Send coins</button>
      {host && <span>Host rule: the player receives 70% of the gift. The remaining 30% is Kinggdom's charge.</span>}</section>
    <section><h4>WITHDRAW</h4>
      <input type="number" min="1" value={amount} placeholder="Amount in $" onChange={(e) => setAmount(e.target.value)} />
      <input value={account} placeholder="Bank name and account number" onChange={(e) => setAccount(e.target.value)} />
      <span>Withdrawal fee: 1%{want > 0 && ` ($${fee.toFixed(2)}). You receive $${(want - fee).toFixed(2)}.`}</span>
      <button disabled={busy} onClick={() => run('request_withdrawal', { p_amount: want, p_account: account }, 'Withdrawal requested. It is pending.')}>Request withdrawal</button></section>
  </>, slot);
}
