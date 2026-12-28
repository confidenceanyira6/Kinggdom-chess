import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Crown, Disc, Video, Award } from 'lucide-react';
import { supabase } from './lib/supabase';

const OPENERS = ['Host a tournament', 'Create event', 'Create tournament'];

// Opens the hosting page from any "host tournament" button in the app shell.
export default function HostTournament() {
  const [open, setOpen] = useState(false);
  const [game, setGame] = useState<'chess' | 'checkers'>('chess');
  const [title, setTitle] = useState('');
  const [format, setFormat] = useState('arena');
  const [time, setTime] = useState('3+2');
  const [custom, setCustom] = useState(false);
  const [starts, setStarts] = useState('');
  const [fee, setFee] = useState('5');
  const [players, setPlayers] = useState(16);
  const [pool, setPool] = useState('100');
  const [video, setVideo] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const user = useRef('');

  useEffect(() => {
    const sub = supabase?.auth.onAuthStateChange((_e, s) => { user.current = s?.user.id ?? ''; }).data.subscription;
    const measure = () => {
      const top = document.querySelector('.top-head')?.getBoundingClientRect().height;
      const bottom = document.querySelector('.mobile-nav')?.getBoundingClientRect().height;
      if (top) document.documentElement.style.setProperty('--kg-top', `${top}px`);
      document.documentElement.style.setProperty('--kg-bottom', `${bottom ?? 0}px`);
    };
    const frame = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    const click = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('.mobile-nav')) return setOpen(false);
      const button = target.closest('.king-shell button');
      if (!button || !user.current || !OPENERS.includes(button.textContent?.trim() ?? '')) return;
      e.preventDefault();
      e.stopPropagation();
      measure(); setError(''); setOpen(true);
    };
    document.addEventListener('click', click, true);
    return () => { sub?.unsubscribe(); cancelAnimationFrame(frame); window.removeEventListener('resize', measure); document.removeEventListener('click', click, true); };
  }, []);

  async function create() {
    const name = title.trim(), entry = Number(fee || 0), prize = Number(pool || 0);
    if (name.length < 3) return setError('Enter a tournament name.');
    if (!starts || new Date(starts).getTime() <= Date.now()) return setError('Choose a start date and time in the future.');
    if (!(entry >= 0) || !(prize >= 0)) return setError('Fee and prize pool must be 0 or more.');
    if (!/^\d{1,3}\+\d{1,2}$/.test(time)) return setError('Write the custom time like 15+10.');
    setBusy(true); setError('');
    const { error } = await supabase!.from('tournaments').insert({
      host_id: user.current, title: name, description: 'Game: ' + (game === 'chess' ? 'Chess' : 'Checkers'), game_type: game,
      format: format === 'knockout' ? 'single_elimination' : format, time_control: time, max_players: players,
      registration_fee: entry, prize_pool: prize, currency: 'USD', video_enabled: video,
      starts_at: new Date(starts).toISOString(),
    });
    setBusy(false);
    if (error) return setError(error.message);
    setOpen(false); setTitle(''); setStarts('');
    const nav = document.querySelectorAll<HTMLButtonElement>('.mobile-nav button');
    nav[0]?.click();
    setTimeout(() => nav[3]?.click(), 50);
  }

  if (!open) return null;
  const share = (p: number) => `$${((Number(pool) || 0) * p / 100).toFixed(2).replace('.00', '')}`;
  const on = (v: boolean) => (v ? 'on' : '');

  return createPortal(
    <div className="ht">
      <div className="ht-scroll">
        <div className="ht-head"><button aria-label="Back" onClick={() => setOpen(false)}><ChevronLeft /></button><div><h2>Host Tournament</h2><p>Set up your event</p></div></div>
        <section><h4>CHOOSE GAME</h4><div className="ht-row">
          <button className={'ht-chip ' + on(game === 'chess')} onClick={() => setGame('chess')}><Crown size={15} /> Chess</button>
          <button className={'ht-chip ' + on(game === 'checkers')} onClick={() => setGame('checkers')}><Disc size={15} /> Checkers</button>
        </div></section>
        <section><h4>TOURNAMENT DETAILS</h4>
          <label>Tournament Name<input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Kinggdom Blitz Cup 🏆" /></label>
          <label>Start date and time<input type="datetime-local" style={{ colorScheme: 'dark' }} value={starts} onChange={(e) => setStarts(e.target.value)} /></label>
          <label>Format</label>
          <div className="ht-seg">{['arena', 'swiss', 'knockout'].map((f) => <button key={f} className={on(format === f)} onClick={() => setFormat(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}</div>
          <div className="ht-row">
            {[['3+2', 'Blitz'], ['5+0', 'Blitz'], ['10+0', 'Rapid']].map(([t, k]) => <button key={t} className={'ht-chip ' + on(!custom && time === t)} onClick={() => { setCustom(false); setTime(t); }}>{t} {k}</button>)}
            <button className={'ht-chip ' + on(custom)} onClick={() => setCustom(true)}>Custom…</button>
          </div>
          {custom && <label>Minutes + seconds<input value={time} onChange={(e) => setTime(e.target.value)} placeholder="15+10" /></label>}
          <div className="ht-two">
            <label>Entry Fee<span className="ht-box">$<input type="number" inputMode="decimal" min="0" value={fee} onChange={(e) => setFee(e.target.value)} /><button onClick={() => setFee('0')}>Free</button></span></label>
            <label>Max Players<span className="ht-box"><b>{players}</b><button onClick={() => setPlayers(Math.max(2, players - 2))}>−</button><button onClick={() => setPlayers(Math.min(512, players + 2))}>+</button></span></label>
          </div>
        </section>
        <section><h4>PRIZE POOL (${Number(pool) || 0} Total)</h4>
          <label>Total prize (USD)<input type="number" inputMode="decimal" min="0" value={pool} onChange={(e) => setPool(e.target.value)} /></label>
          <div className="ht-prizes">{([['1st Place', 60], ['2nd Place', 25], ['3rd Place', 15]] as const).map(([n, p]) => <div key={n}><small><Award size={14} /> {n}</small><b>{share(p)}</b> <small>({p}%)</small></div>)}</div>
        </section>
        <section><h4>FACE-TO-FACE VIDEO</h4>
          <div className="ht-video"><Video size={18} /><span>Enable voice & video lobby</span><button role="switch" aria-checked={video} aria-label="Video lobby" className={'ht-switch ' + on(video)} onClick={() => setVideo(!video)} /></div>
        </section>
      </div>
      <div className="ht-foot">{error && <p>{error}</p>}<button disabled={busy} onClick={create}>{busy ? 'Creating…' : 'Create Tournament'}</button></div>
    </div>,
    document.body,
  );
}
