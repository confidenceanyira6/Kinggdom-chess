import { useCallback, useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import OnlineGame from './OnlineGame';
import './connect.css';

type Row = any;
type Tab = 'play' | 'friends' | 'chat' | 'events';

export default function Connect() {
  const [open, setOpen] = useState(false);
  const [me, setMe] = useState('');
  const [tab, setTab] = useState<Tab>('play');
  const [type, setType] = useState<'chess' | 'checkers'>('chess');
  const [gameId, setGameId] = useState('');
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Row[]>([]);
  const [friends, setFriends] = useState<Row[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [peer, setPeer] = useState('');
  const [messages, setMessages] = useState<Row[]>([]);
  const [text, setText] = useState('');
  const [events, setEvents] = useState<Row[]>([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setMe(data.session?.user.id ?? ''));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setMe(s?.user.id ?? ''));
    return () => data.subscription.unsubscribe();
  }, []);

  const fail = (e: { message: string } | null) => { if (e) setNote(e.message); return !!e; };

  const loadFriends = useCallback(async () => {
    if (!me) return;
    const { data } = await supabase.from('friendships').select('*');
    const rows: Row[] = data ?? [];
    const ids = rows.map((f) => (f.requester_id === me ? f.addressee_id : f.requester_id));
    if (ids.length) {
      const p = await supabase.from('profiles').select('id,username').in('id', ids);
      setNames(Object.fromEntries((p.data ?? []).map((x: Row) => [x.id, x.username])));
    }
    setFriends(rows);
  }, [me]);

  const loadChat = useCallback(async () => {
    if (!me || !peer) return;
    const { data } = await supabase.from('messages').select('*')
      .or(`and(sender_id.eq.${me},recipient_id.eq.${peer}),and(sender_id.eq.${peer},recipient_id.eq.${me})`)
      .order('created_at', { ascending: false }).limit(50);
    setMessages((data ?? []).reverse());
  }, [me, peer]);

  // Refresh friends and chat while the panel is open
  useEffect(() => {
    if (!open) return;
    const tick = () => { loadFriends(); loadChat(); };
    tick();
    const timer = setInterval(tick, 4000);
    return () => clearInterval(timer);
  }, [open, loadFriends, loadChat]);

  useEffect(() => {
    if (open && tab === 'events') supabase.from('tournaments').select('*').eq('status', 'registration').then(({ data }) => setEvents(data ?? []));
  }, [open, tab]);

  async function quickMatch() {
    const { data, error } = await supabase.rpc('find_match', { p_game_type: type });
    if (!fail(error)) setGameId(data.id);
  }
  async function newRoom() {
    const { data, error } = await supabase.from('games')
      .insert({ white_player_id: me, game_type: type, mode: 'casual', status: 'waiting', time_control: 'invite' })
      .select().single();
    if (fail(error)) return null;
    setGameId(data.id); setTab('play');
    return data.id as string;
  }
  async function join(id: string) {
    const room = id.trim();
    const { error } = await supabase.rpc('join_game', { p_game_id: room });
    // Already a player in this room: just reopen it
    if (error) {
      const mine = await supabase.from('games').select('id').eq('id', room).maybeSingle();
      if (!mine.data) return setNote(error.message);
    }
    setGameId(room); setTab('play');
  }
  async function send(body: string) {
    if (!body.trim() || !peer) return;
    const { error } = await supabase.from('messages').insert({ sender_id: me, recipient_id: peer, body: body.trim() });
    if (!fail(error)) { setText(''); loadChat(); }
  }
  async function invite(id: string) {
    setPeer(id);
    const room = await newRoom();
    if (!room) return;
    const { error } = await supabase.from('messages').insert({ sender_id: me, recipient_id: id, body: `GAME:${room}` });
    if (!fail(error)) setNote('Invite sent');
  }
  async function search() {
    const { data, error } = await supabase.from('profiles').select('id,username,rating').ilike('username', `%${query.trim()}%`).neq('id', me).limit(10);
    if (!fail(error)) { setFound(data ?? []); if (!data?.length) setNote('No player found'); }
  }
  async function add(id: string) {
    const { error } = await supabase.from('friendships').insert({ requester_id: me, addressee_id: id });
    if (!fail(error)) { setNote('Request sent'); loadFriends(); }
  }
  async function accept(id: string) {
    const { error } = await supabase.from('friendships').update({ status: 'accepted' }).eq('id', id);
    if (!fail(error)) loadFriends();
  }
  async function joinEvent(id: string) {
    const { error } = await supabase.from('tournament_players').insert({ tournament_id: id, player_id: me });
    if (!fail(error)) setNote('You are registered');
  }

  if (!open) return <button className="cx-fab" onClick={() => setOpen(true)}>Play online</button>;

  return (
    <div className="cx">
      <header><b>Online</b><button onClick={() => setOpen(false)}>Close</button></header>
      {!me ? <p>Sign in on the Profile screen first, then come back here.</p> : <>
        <nav>{(['play', 'friends', 'chat', 'events'] as Tab[]).map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => { setTab(t); setNote(''); }}>{t}</button>)}</nav>
        {note && <p className="cx-note" onClick={() => setNote('')}>{note}</p>}

        {tab === 'play' && (gameId ? <OnlineGame key={gameId} id={gameId} me={me} onLeave={() => setGameId('')} /> : <section>
          <select value={type} onChange={(e) => setType(e.target.value as 'chess' | 'checkers')}><option value="chess">Chess</option><option value="checkers">Checkers</option></select>
          <button onClick={quickMatch}>Find a player</button>
          <button onClick={newRoom}>Create private room</button>
          <input placeholder="Paste room code" value={code} onChange={(e) => setCode(e.target.value)} />
          <button onClick={() => join(code)}>Join room</button>
        </section>)}

        {tab === 'friends' && <section>
          <input placeholder="Search username" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button onClick={search}>Search</button>
          {found.map((p) => <div className="cx-row" key={p.id}><span>{p.username} ({p.rating})</span><button onClick={() => add(p.id)}>Add</button></div>)}
          <h4>Friends and requests</h4>
          {friends.map((f) => {
            const other = f.requester_id === me ? f.addressee_id : f.requester_id;
            return <div className="cx-row" key={f.id}><span>{names[other] ?? 'Player'}</span>
              {f.status === 'accepted' ? <><button onClick={() => { setPeer(other); setTab('chat'); }}>Chat</button><button onClick={() => invite(other)}>Invite</button></>
                : f.addressee_id === me ? <button onClick={() => accept(f.id)}>Accept</button> : <em>Pending</em>}
            </div>;
          })}
        </section>}

        {tab === 'chat' && <section>
          <select value={peer} onChange={(e) => setPeer(e.target.value)}>
            <option value="">Choose a friend</option>
            {friends.filter((f) => f.status === 'accepted').map((f) => { const other = f.requester_id === me ? f.addressee_id : f.requester_id; return <option key={f.id} value={other}>{names[other] ?? 'Player'}</option>; })}
          </select>
          {messages.map((m) => <div key={m.id} className={m.sender_id === me ? 'cx-msg own' : 'cx-msg'}>
            {m.body.startsWith('GAME:') ? (m.sender_id === me ? 'Game invite sent' : <button onClick={() => join(m.body.slice(5))}>Join game</button>) : m.body}
          </div>)}
          <input placeholder="Message" value={text} onChange={(e) => setText(e.target.value)} />
          <button onClick={() => send(text)}>Send</button>
        </section>}

        {tab === 'events' && <section>
          {!events.length && <p>No tournaments open for registration.</p>}
          {events.map((t) => <div className="cx-row" key={t.id}><span>{t.title}</span><button onClick={() => joinEvent(t.id)}>Join</button></div>)}
        </section>}
      </>}
    </div>
  );
}
