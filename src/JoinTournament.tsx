import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Trophy } from 'lucide-react';
import { supabase } from './lib/supabase';
import OnlineGame from './OnlineGame';
import './join.css';

export default function JoinTournament() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [me, setMe] = useState('');
  const [code, setCode] = useState('');
  const [event, setEvent] = useState<any>(null);
  const [joined, setJoined] = useState(false);
  const [hosted, setHosted] = useState<{ title: string; code: string }[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [game, setGame] = useState('');

  // Place a "Join tournament" button at the top of the Events page.
  useEffect(() => {
    const sub = supabase?.auth.onAuthStateChange((_e, s) => setMe(s?.user.id ?? '')).data.subscription;
    const place = () => {
      const banner = document.querySelector('.event-banner');
      let node = document.querySelector<HTMLElement>('.jt-slot');
      if (banner && !node) {
        node = document.createElement('div');
        node.className = 'jt-slot';
        banner.before(node);
      } else if (!banner && node) { node.remove(); node = null; }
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
    if (!open || !me) return;
    supabase!.from('tournament_codes').select('code,tournaments!inner(title,host_id)').eq('tournaments.host_id', me)
      .then(({ data }) => setHosted((data ?? []).map((r: any) => ({ code: r.code, title: r.tournaments.title }))));
  }, [open, me]);

  useEffect(() => {
    setEvent(null); setJoined(false); setMessage('');
    if (code.length !== 6 || !me) return;
    let current = true;
    supabase!.rpc('tournament_by_code', { p_code: code }).then(({ data, error }) => {
      if (!current) return;
      if (error) setMessage(error.message); else setEvent(data);
    });
    return () => { current = false; };
  }, [code, me]);

  async function join() {
    setBusy(true); setMessage('');
    const { error } = await supabase!.rpc('tournament_by_code', { p_code: code, p_join: true });
    setBusy(false);
    if (error) setMessage(error.message); else { setJoined(true); setMessage('You are in. Good luck!'); }
  }
  async function play() {
    const { data, error } = await supabase!.rpc('find_tournament_match', { p_tournament_id: event.id, p_game_type: event.game_type || 'chess' });
    if (error) setMessage(error.message); else setGame(data.id);
  }
  const start = () => (me ? setOpen(true) : document.querySelector<HTMLButtonElement>('.top-head .user-chip')?.click());

  return <>
    {slot && createPortal(<button className="jt-open" onClick={start}><Trophy size={17} /> Join tournament</button>, slot)}
    {open && createPortal(
      <div className="jt">
        <header><button aria-label="Back" onClick={() => setOpen(false)}><ChevronLeft /></button><h2>Join Tournament</h2></header>
        <section>
          <h4>TOURNAMENT RULES</h4>
          <ol>
            <li>You need Premium membership and the host's 6-character code.</li>
            <li>One entry per player. Entry closes when the tournament is full.</li>
            <li>Play your own games. No engines or outside help.</li>
            <li>Standard rules of the chosen game apply.</li>
            <li>Both players' cameras are shown during tournament matches.</li>
            <li>Entry fees and prizes are listed only. No money is collected or paid in the app yet.</li>
          </ol>
        </section>
        <section>
          <h4>YOUR TOURNAMENT CODE</h4>
          <input value={code} maxLength={6} autoCapitalize="characters" placeholder="e.g. A1B2C3" onChange={(e) => setCode(e.target.value.toUpperCase().trim())} />
          {event && <div className="jt-event">
            <b>{event.title}</b>
            <span>{event.game_type === 'checkers' ? 'Checkers' : 'Chess'} · {String(event.format).replace('_', ' ')} · {event.time_control || 'No time set'}</span>
            <span>Up to {event.max_players} players · Entry ${Number(event.registration_fee || 0)} · Prize pool ${Number(event.prize_pool || 0)}</span>
            <span>Prizes: 1st 60% · 2nd 25% · 3rd 15%</span>
          </div>}
          {joined
            ? <button className="jt-main" onClick={play}>Play my match</button>
            : <button className="jt-main" disabled={!event || busy} onClick={join}>{busy ? 'Joining…' : 'Join tournament'}</button>}
          {message && <p role="status">{message}</p>}
        </section>
        {hosted.length > 0 && <section><h4>CODES FOR TOURNAMENTS YOU HOST</h4>
          {hosted.map((h) => <button key={h.code} className="jt-code" onClick={() => { void navigator.clipboard?.writeText(h.code); setMessage('Code copied.'); }}>{h.title}<b>{h.code}</b></button>)}
        </section>}
      </div>, document.body)}
    {game && me && <OnlineGame key={game} id={game} me={me} onLeave={() => setGame('')} />}
  </>;
}
