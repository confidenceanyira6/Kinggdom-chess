import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Mic, MicOff, PhoneOff, Video } from 'lucide-react';
import { supabase } from './lib/supabase';

// Opponent-only video presentation: local media is captured and transmitted but never occupies board space.
export default function VideoCall({ room, opponentName = 'Opponent' }: { room: string; opponentName?: string }) {
  const [on, setOn] = useState(false);
  const [ringing, setRinging] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [error, setError] = useState('');
  const [remoteReady, setRemoteReady] = useState(false);
  const remote = useRef<HTMLVideoElement>(null);
  const local = useRef<MediaStream | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const pending = useRef<RTCIceCandidateInit[]>([]);
  const signal = (payload: object) => channel.current?.send({ type: 'broadcast', event: 'rtc', payload });

  async function connect() {
    pc.current?.close();
    pending.current = [];
    const { data } = await supabase.functions.invoke('rtc-config');
    const conn = new RTCPeerConnection({ iceServers: data?.iceServers ?? [{ urls: 'stun:stun.l.google.com:19302' }] });
    local.current?.getTracks().forEach(track => conn.addTrack(track, local.current!));
    conn.onicecandidate = event => { if (event.candidate) signal({ ice: event.candidate.toJSON() }); };
    conn.ontrack = event => {
      if (remote.current) {
        remote.current.srcObject = event.streams[0];
        setRemoteReady(true);
        void remote.current.play().catch(() => {});
      }
    };
    pc.current = conn;
    return conn;
  }

  function stop(sendBye = true) {
    if (sendBye) signal({ bye: true });
    local.current?.getTracks().forEach(track => track.stop());
    local.current = null;
    pc.current?.close();
    pc.current = null;
    if (remote.current) remote.current.srcObject = null;
    setRemoteReady(false);
    setOn(false); setRinging(false); setCameraOn(false); setMicOn(false);
  }

  useEffect(() => {
    const ch = supabase.channel(`call-${room}`);
    let queue = Promise.resolve();
    async function handle(message: any) {
      if (message.ready) {
        if (!local.current) return setRinging(true);
        const conn = await connect();
        await conn.setLocalDescription(await conn.createOffer());
        signal({ sdp: conn.localDescription });
      } else if (message.sdp && local.current) {
        const conn = message.sdp.type === 'offer' ? await connect() : pc.current!;
        if (!conn) return;
        await conn.setRemoteDescription(message.sdp);
        for (const candidate of pending.current.splice(0)) await conn.addIceCandidate(candidate);
        if (message.sdp.type === 'offer') {
          await conn.setLocalDescription(await conn.createAnswer());
          signal({ sdp: conn.localDescription });
        }
      } else if (message.ice) {
        if (pc.current?.remoteDescription) await pc.current.addIceCandidate(message.ice);
        else pending.current.push(message.ice);
      } else if (message.bye) {
        setRinging(false);
        if (remote.current) remote.current.srcObject = null;
        setRemoteReady(false);
      }
    }
    ch.on('broadcast', { event: 'rtc' }, ({ payload }) => {
      queue = queue.then(() => handle(payload)).catch(() => setError('Call connection failed. Check your network and try again.'));
    }).subscribe();
    channel.current = ch;
    return () => { stop(false); supabase.removeChannel(ch); };
  }, [room]);

  async function start() {
    setError('');
    try {
      local.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setCameraOn(true); setMicOn(true); setOn(true); setRinging(false);
      signal({ ready: true });
    } catch {
      setError('Camera and microphone permission is required to join the video call.');
    }
  }
  function toggleCamera() {
    const next = !cameraOn;
    local.current?.getVideoTracks().forEach(track => { track.enabled = next; });
    setCameraOn(next);
  }
  function toggleMic() {
    const next = !micOn;
    local.current?.getAudioTracks().forEach(track => { track.enabled = next; });
    setMicOn(next);
  }

  return (
    <div className="king-opponent-call">
      <div className="king-opponent-video">
        <video ref={remote} autoPlay playsInline />
        {!remoteReady && <div className="king-video-placeholder"><Video size={25}/><b>{ringing ? `${opponentName} is inviting you` : `Play face to face with ${opponentName}`}</b><small>{ringing ? 'Join the call to see your opponent.' : 'Your opponent appears here when they enable their camera.'}</small></div>}
        <span className="king-video-name">{opponentName.toUpperCase()}</span>
      </div>
      <div className="king-call-controls">
        {on ? <>
          <button onClick={toggleCamera}>{cameraOn ? <Camera size={16}/> : <CameraOff size={16}/>}<span>{cameraOn?'Camera on':'Camera off'}</span></button>
          <button onClick={toggleMic}>{micOn ? <Mic size={16}/> : <MicOff size={16}/>}<span>{micOn?'Mic on':'Mic off'}</span></button>
          <button className="king-call-end" onClick={() => stop()}><PhoneOff size={16}/><span>End call</span></button>
        </> : <button className="king-call-join" onClick={start}><Video size={16}/><span>{ringing?'Join video call':'Turn on camera & mic'}</span></button>}
      </div>
      {error && <small className="king-call-error">{error}</small>}
    </div>
  );
}
