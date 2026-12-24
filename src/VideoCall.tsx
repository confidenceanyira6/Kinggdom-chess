import { useEffect, useRef, useState } from 'react';
import { supabase } from './lib/supabase';

// Direct WebRTC call between the two players, signalled over Supabase Realtime.
export default function VideoCall({ room }: { room: string }) {
  const [on, setOn] = useState(false);
  const [ringing, setRinging] = useState(false);
  const [error, setError] = useState('');
  const local = useRef<HTMLVideoElement>(null);
  const remote = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const pending = useRef<RTCIceCandidateInit[]>([]);

  const signal = (payload: object) => channel.current?.send({ type: 'broadcast', event: 'rtc', payload });

  async function connect() {
    pc.current?.close();
    pending.current = [];
    const { data } = await supabase.functions.invoke('rtc-config');
    const conn = new RTCPeerConnection({ iceServers: data?.iceServers ?? [{ urls: 'stun:stun.l.google.com:19302' }] });
    stream.current?.getTracks().forEach((t) => conn.addTrack(t, stream.current!));
    conn.onicecandidate = (e) => { if (e.candidate) signal({ ice: e.candidate.toJSON() }); };
    conn.ontrack = (e) => { if (remote.current) remote.current.srcObject = e.streams[0]; };
    pc.current = conn;
    return conn;
  }

  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    pc.current?.close();
    pc.current = null;
    setOn(false);
  }

  useEffect(() => {
    const ch = supabase.channel(`call-${room}`);
    let queue = Promise.resolve();
    async function handle(m: any) {
      if (m.ready) {
        if (!stream.current) return setRinging(true);
        const conn = await connect();
        await conn.setLocalDescription(await conn.createOffer());
        signal({ sdp: conn.localDescription });
      } else if (m.sdp && stream.current) {
        const conn = m.sdp.type === 'offer' ? await connect() : pc.current!;
        await conn.setRemoteDescription(m.sdp);
        for (const c of pending.current.splice(0)) await conn.addIceCandidate(c);
        if (m.sdp.type === 'offer') {
          await conn.setLocalDescription(await conn.createAnswer());
          signal({ sdp: conn.localDescription });
        }
      } else if (m.ice) {
        if (pc.current?.remoteDescription) await pc.current.addIceCandidate(m.ice);
        else pending.current.push(m.ice);
      } else if (m.bye) {
        setRinging(false);
        if (remote.current) remote.current.srcObject = null;
      }
    }
    ch.on('broadcast', { event: 'rtc' }, ({ payload }) => { queue = queue.then(() => handle(payload)).catch(() => setError('Call failed, try again')); }).subscribe();
    channel.current = ch;
    return () => { stop(); supabase.removeChannel(ch); };
  }, [room]);

  async function start() {
    setError('');
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (local.current) local.current.srcObject = stream.current;
      setOn(true); setRinging(false);
      signal({ ready: true });
    } catch {
      setError('Allow camera and microphone access to call');
    }
  }

  return (
    <div>
      <div className="cx-video" hidden={!on}>
        <video ref={remote} autoPlay playsInline />
        <video ref={local} autoPlay playsInline muted />
      </div>
      {ringing && !on && <p>Your opponent wants a video call.</p>}
      {on ? <button onClick={() => { signal({ bye: true }); stop(); }}>End call</button> : <button onClick={start}>{ringing ? 'Join call' : 'Video call'}</button>}
      {error && <p className="cx-note">{error}</p>}
    </div>
  );
}
