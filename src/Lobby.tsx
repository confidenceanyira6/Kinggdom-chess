import FriendRoom from './FriendRoom';
type Props = { kind: 'friend'; game: string; me: string; onGame: (id:string)=>void; onClose:()=>void };
export default function Lobby({game,onGame,onClose}:Props){return <FriendRoom type={game} onGame={onGame} onClose={onClose}/>;}
