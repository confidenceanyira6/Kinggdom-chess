import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from './lib/supabase';

const GIFTS = [['Clap', 50], ['Pawn Salute', 100], ['Fire Move', 200], ['Knight Charge', 500], ['Royal Queen', 1000], ['Golden Crown', 2500]] as const;

// Lets a viewer on the tournament watch screen send a gift to the host.
export default function TournamentGift() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [title, setTitle] = useState('');
  const [events, setEvents] = useState<{ id: string; host: string }[]>([]);
  const [event, setEvent] = useState('');
  const [coins, setCoins] = useState(50);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const place = () => {
      const tools = document.querySelector('.spectator-box .spectator-tools');
      let node = document.querySelector<HTMLElement>('.tg');
      if (tools && !node) { node = document.createElement('div'); node.className = 'tg'; tools.append(node); }
      if (!tools) node = null;
      setSlot(node);
      setTitle(tools ? document.querySelector('.spectator-box h2')?.textContent ?? '' : '');
    };
    const observer = new MutationObserver(place);
    observer.observe(document.body, { childList: true, subtree: true });
    place();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setEvents([]); setEvent(''); setMessage('');
    if (!title) return;
    (async () => {
      const { data } = await supabase!.from('tournaments').select('id,host_id').eq('title', title);
      if (!data?.length) return;
      const hosts = await supabase!.from('profiles').select('id,username').in('id', data.map((t) => t.host_id));
      const list = data.map((t) => ({ id: t.id, host: hosts.data?.find((h) => h.id === t.host_id)?.username ?? 'host' }));
      setEvents(list);
      // With two tournaments of the same name, the viewer picks the host.
      if (list.length === 1) setEvent(list[0].id);
    })();
  }, [title]);

  async function send() {
    setBusy(true); setMessage('');
    const { error } = await supabase!.rpc('send_tournament_gift', { p_tournament_id: event, p_coins: coins });
    setBusy(false);
    setMessage(error ? error.message : 'Gift sent to the host.');
  }

  if (!slot || !events.length) return null;
  return createPortal(<>
    {events.length > 1 && <select value={event} onChange={(e) => setEvent(e.target.value)}><option value="">Choose the host</option>{events.map((e) => <option key={e.id} value={e.id}>@{e.host}</option>)}</select>}
    <select value={coins} onChange={(e) => setCoins(Number(e.target.value))}>{GIFTS.map(([n, c]) => <option key={n} value={c}>{n} · {c} coins</option>)}</select>
    <button className="gold-btn" disabled={!event || busy} onClick={send}>{busy ? 'Sending…' : '🎁 Gift the host'}</button>
    {message && <small role="status">{message}</small>}
  </>, slot);
}
