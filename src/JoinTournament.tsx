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

  useEffect(() => { setEvent(null); setMessage(''); }, [code, me]);

  async function join() {
    setBusy(true); setMessage('');
    const { data, error } = await supabase!.rpc('tournament_by_code', { p_code: code, p_join: true });
    setBusy(false);
    if (error) setMessage(error.message); else { setEvent(data); setMessage('You are in. Your tournament details are below.'); }
  }
  async function play() {
    const { data, error } = await supabase!.rpc('find_tournament_match', { p_tournament_id: event.id, p_game_type: event.game_type || 'chess' });
    if (error) setMessage(error.message); else setGame(data.id);
  }
  const start = () => (me ? setOpen(true) : document.querySelector<HTMLButtonElement>('.top-head .user-chip')?.click());

  const starts = event?.starts_at ? new Date(event.starts_at) : null;
  const money = (n: number) => '$' + Number(n.toFixed(2));
  const pool = Number(event?.prize_pool || 0);
  const details: [string, string][] = event ? [
    ['Code', code],
    ['Game', event.game_type === 'checkers' ? 'Checkers' : 'Chess'],
    ['Format', String(event.format).replace('_', ' ')],
    ['Time control', event.time_control || 'Not set'],
    ['Start date', starts ? starts.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set by host'],
    ['Start time', starts ? starts.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) : 'Not set by host'],
    ['Max players', String(event.max_players)],
    ['Entry fee', money(Number(event.registration_fee || 0))],
    ['Game fee', 'Free'],
    ['Prize pool', money(pool)],
    ['Game share (5%)', money(pool * 0.05)],
    ['1st place (60% of the rest)', money(pool * 0.95 * 0.6)],
    ['2nd place (25% of the rest)', money(pool * 0.95 * 0.25)],
    ['3rd place (15% of the rest)', money(pool * 0.95 * 0.15)],
    ['Video lobby', event.video_enabled ? 'On' : 'Off'],
  ] : [];

  return <>
    {slot && createPortal(<button className="jt-open" onClick={start}><Trophy size={17} /> Join tournament</button>, slot)}
    {open && createPortal(
      <div className="jt">
        <header><button aria-label="Back" onClick={() => setOpen(false)}><ChevronLeft /></button><h2>Join Tournament</h2></header>
        <section>
          <h4>YOUR TOURNAMENT CODE</h4>
          <input value={code} maxLength={6} autoCapitalize="characters" placeholder="e.g. A1B2C3" onChange={(e) => setCode(e.target.value.toUpperCase().trim())} />
          {event
            ? <button className="jt-main" onClick={play}>Play my match</button>
            : <button className="jt-main" disabled={code.length !== 6 || busy} onClick={join}>{busy ? 'Joining…' : 'Join tournament'}</button>}
          {message && <p role="status">{message}</p>}
        </section>
        {hosted.length > 0 && <section><h4>CODES FOR TOURNAMENTS YOU HOST</h4>
          {hosted.map((h) => <button key={h.code} className="jt-code" onClick={() => { void navigator.clipboard?.writeText(h.code); setMessage('Code copied.'); }}>{h.title}<b>{h.code}</b></button>)}
        </section>}
        {event && <section ref={(el) => { if (el && !el.dataset.seen) { el.dataset.seen = '1'; el.scrollIntoView({ behavior: 'smooth' }); } }}>
          <h4>TOURNAMENT DETAILS</h4>
          <p className="jt-shot">📸 Screenshot this page and keep it for later.</p>
          <div className="jt-event">
            <b>{event.title}</b>
            {details.map(([k, v]) => <div key={k}><span>{k}</span><span>{v}</span></div>)}
          </div>
          <h4>TOURNAMENT RULES</h4>
          <ol>
            <li>You need the host's 6-character code. Premium is not required.</li>
            <li>One entry per player. Entry closes when the tournament is full.</li>
            <li>Play your own games. No engines or outside help.</li>
            <li>Standard rules of the chosen game apply.</li>
            <li>Both players' cameras are shown during tournament matches.</li>
            <li>5% of the prize pool goes to the game. The remaining 95% is shared among the winners.</li>
            <li>Entry fees and prizes are listed only. No money is collected or paid in the app yet.</li>
          </ol>
        </section>}
      </div>, document.body)}
    {game && me && <OnlineGame key={game} id={game} me={me} onLeave={() => setGame('')} />}
  </>;
}
