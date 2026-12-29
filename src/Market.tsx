import { useEffect, useMemo, useState } from 'react';
import { Coins, Gem, ShieldCheck, Store, Sparkles } from 'lucide-react';
import './market.css';

type Game = 'chess'|'checkers';
type Kind = 'board'|'pieces'|'fx'|'avatar'|'badge'|'sound'|'bundle';
type Item = {id:string;game:Game;kind:Kind;name:string;price:number;c1:string;c2:string;featured?:boolean;gems?:number};
const ITEMS:Item[] = [
 {id:'c-royal',game:'chess',kind:'bundle',name:'Royal Kingdom Set',price:2500,gems:150,c1:'#d8b45c',c2:'#171b23',featured:true},
 {id:'c-obsidian',game:'chess',kind:'board',name:'Dark Obsidian',price:1100,c1:'#b9c0c8',c2:'#20252e'},
 {id:'c-paladin',game:'chess',kind:'pieces',name:'Medieval Paladins',price:1800,c1:'#e7c779',c2:'#777e8a'},
 {id:'c-glow',game:'chess',kind:'fx',name:'Gold Live Glow',price:850,c1:'#f7d66c',c2:'#b77b19'},
 {id:'c-cyber',game:'chess',kind:'board',name:'Cyber Neon Grid',price:1200,c1:'#5de6f5',c2:'#6e4bd7'},
 {id:'c-gothic',game:'chess',kind:'pieces',name:'Gothic Obsidian',price:1500,c1:'#a8b2c2',c2:'#20242d'},
 {id:'c-emerald',game:'chess',kind:'board',name:'Emerald Royal',price:1350,c1:'#d7b65b',c2:'#176747'},
 {id:'c-aura',game:'chess',kind:'fx',name:'Crown Aura',price:900,c1:'#ffdc73',c2:'#8f641d'},
 {id:'c-quartz',game:'chess',kind:'pieces',name:'Celestial Quartz',price:2100,c1:'#e5c7ff',c2:'#8e70cf'},
 {id:'c-rosewood',game:'chess',kind:'board',name:'Vintage Rosewood',price:950,c1:'#e6c38b',c2:'#7b3828'},
 {id:'c-gold',game:'chess',kind:'pieces',name:'24K Gold Dynasty',price:2200,c1:'#ffe08a',c2:'#a96b13'},
 {id:'c-silver',game:'chess',kind:'pieces',name:'Sterling Silver Knights',price:1950,c1:'#f2f6ff',c2:'#8293aa'},
 {id:'c-stardust',game:'chess',kind:'fx',name:'Silver Stardust',price:950,c1:'#e6f1ff',c2:'#91a8d7'},
 {id:'c-steam',game:'chess',kind:'board',name:'Steampunk Brass & Gold',price:1500,c1:'#c99552',c2:'#4a3020'},
 {id:'c-firework',game:'chess',kind:'fx',name:'Golden Firework',price:1100,c1:'#ffd76a',c2:'#9b651c'},
 {id:'c-dragon',game:'chess',kind:'avatar',name:'Silver Dragon Frame',price:750,c1:'#b6d6ed',c2:'#526b91'},
 {id:'c-relic',game:'chess',kind:'pieces',name:'Ancient Gold Relic',price:1850,c1:'#f1c66e',c2:'#7b4b18'},
 {id:'c-master',game:'chess',kind:'badge',name:'VIP Master Crest',price:500,c1:'#f7d66c',c2:'#8d651e'},
 {id:'c-grand',game:'chess',kind:'badge',name:'Grandmaster Crest',price:650,c1:'#f5d47b',c2:'#8b5a1a'},
 {id:'d-royal',game:'checkers',kind:'bundle',name:'Royal Crimson & Gold Checkers Set',price:2400,gems:130,c1:'#f2c25d',c2:'#852a30',featured:true},
 {id:'d-amber',game:'checkers',kind:'board',name:'Dark Amber Walnut',price:1100,c1:'#d7a66c',c2:'#663a24'},
 {id:'d-brass',game:'checkers',kind:'pieces',name:'Royal Brass & Ruby',price:1500,c1:'#f1c46b',c2:'#9b2937'},
 {id:'d-silver',game:'checkers',kind:'board',name:'Silver Frost Glass',price:1350,c1:'#edf3fa',c2:'#8195aa'},
 {id:'d-onyx',game:'checkers',kind:'pieces',name:'Onyx & Gold Kings',price:1600,c1:'#f3d477',c2:'#20252c'},
 {id:'d-flame',game:'checkers',kind:'fx',name:'Red Flame Aura',price:850,c1:'#ff4c32',c2:'#9e1d29'},
 {id:'d-cyber',game:'checkers',kind:'board',name:'Cyber Neon Grid',price:1250,c1:'#5ce6f3',c2:'#a53e72'},
 {id:'d-medal',game:'checkers',kind:'pieces',name:'Marble & Gold Medals',price:1450,c1:'#f3e5c3',c2:'#b38a38'},
 {id:'d-steam',game:'checkers',kind:'board',name:'Steampunk Brass',price:1300,c1:'#c99552',c2:'#4a3020'},
 {id:'d-sapphire',game:'checkers',kind:'pieces',name:'Sapphire & Platinum',price:1800,c1:'#8bbdff',c2:'#e7edf7'},
 {id:'d-emerald',game:'checkers',kind:'board',name:'Emerald & Gold Marble',price:1600,c1:'#e6c66e',c2:'#12634b'},
 {id:'d-ruby',game:'checkers',kind:'pieces',name:'Crimson Ruby & Platinum',price:2100,c1:'#ff5c70',c2:'#e8edf7'},
 {id:'d-frost',game:'checkers',kind:'board',name:'Silver Frost & Diamond',price:1750,c1:'#edf4ff',c2:'#8099b5'},
 {id:'d-spark',game:'checkers',kind:'fx',name:'Red Diamond Spark',price:980,c1:'#ff567a',c2:'#f2c8e5'},
 {id:'d-sunburst',game:'checkers',kind:'board',name:'Sunburst Gold Lacquer',price:1550,c1:'#f4d16c',c2:'#5d3c17'},
 {id:'d-diamond',game:'checkers',kind:'pieces',name:'Diamond & Sapphire',price:2250,c1:'#cceaff',c2:'#4867a7'},
 {id:'d-badge',game:'checkers',kind:'badge',name:'Diamond King Crown',price:600,c1:'#ffdc78',c2:'#9c263f'},
 {id:'d-grand',game:'checkers',kind:'badge',name:'Checkers Grandmaster',price:500,c1:'#f5d47b',c2:'#7b5a20'}
];
const STORE='kg-market-v4';
const DEFAULT={coins:1000000,owned:['c-royal','d-royal'] as string[],equipped:['c-royal','d-royal'] as string[]};
function read(){try{return {...DEFAULT,...JSON.parse(localStorage.getItem(STORE)||'{}')}}catch{return DEFAULT}}
const labels:Record<string,string>={all:'All',board:'Boards',pieces:'Pieces',fx:'Camera FX',avatar:'Avatars',badge:'Badges',sound:'Sound FX',bundle:'Bundles'};
function Art({item}:{item:Item}){
 const board=item.kind==='board'||item.kind==='bundle';
 const pieces=item.kind==='pieces';
 const checker=item.game==='checkers';
 return <div className={'market-art '+(board?'board-art':pieces?'piece-art':item.kind)} style={{'--a':item.c1,'--b':item.c2} as any}>
  {board?<svg viewBox="0 0 260 130" role="img" aria-label={item.name}><defs><linearGradient id={'edge-'+item.id} x2="0" y2="1"><stop stopColor={item.c1}/><stop offset="1" stopColor={item.c2}/></linearGradient><linearGradient id={'top-'+item.id} x2="1" y2="1"><stop stopColor={item.c1}/><stop offset="1" stopColor={item.c2}/></linearGradient><filter id={'shadow-'+item.id}><feGaussianBlur stdDeviation="3"/></filter></defs><ellipse cx="130" cy="111" rx="105" ry="12" fill="#000" opacity=".55" filter={'url(#shadow-'+item.id+')'}/><path d="M25 55 L130 7 235 55 130 112Z" fill={'url(#edge-'+item.id+')'} stroke={item.c1} strokeWidth="2"/><path d="M34 52 L130 12 226 52 130 103Z" fill={'url(#top-'+item.id+')'} stroke="#f8e0a0" strokeOpacity=".6"/>{Array.from({length:8},(_,r)=>Array.from({length:8},(_,c)=><path key={r+'-'+c} d={`M${34+c*24} ${52-c*5-r*5} l12 -5 12 5 -12 5Z`} fill={(r+c)%2===0?'#fff':'#111'} opacity={(r+c)%2===0?'.24':'.42'}/>))}<path d="M25 55 L130 112 130 119 25 62Z M130 112 L235 55 235 62 130 119Z" fill={item.c2} stroke={item.c1}/>{[25,130,235].map((x,i)=><circle key={i} cx={x} cy={i===1?112:55} r="3" fill="#ffe7a0"/>)}{!checker&&<g fill={item.c1} stroke="#fff0c1" strokeWidth="1"><path d="M113 52h13l3-20-4-5h-11l-4 5z M115 25h10v-7h-10z M111 16h18v-4h-18z"/><path d="M149 55h10l4-13-5-5h-8l-5 5z"/></g>}</svg>
  :pieces?<div className="piece-line">{checker?<><span>◉</span><span>◉</span><span>◉</span></>:<><span>♞</span><span>♛</span><span>♜</span></>}</div>
  :item.kind==='fx'?<div className="fx-preview"><span>LIVE</span><i>✦</i><b>✧</b></div>
  :item.kind==='badge'?<div className="badge-preview"><span>♛</span></div>:<div className="fx-preview"><i>✧</i></div>}
 </div>
}
export default function Market(){
 const [data,setData]=useState(read),[shop,setShop]=useState<Game|''>(''),[kind,setKind]=useState('all'),[notice,setNotice]=useState('Welcome to the Kinggdom Marketplace.');
 useEffect(()=>{const active=ITEMS.filter(x=>data.equipped.includes(x.id));for(const game of ['chess','checkers'] as Game[])for(const k of ['board','pieces','fx','badge','avatar']){const item=active.find(x=>x.game===game&&(x.kind===k||(x.kind==='bundle'&&(k==='board'||k==='pieces')))),key=game+'-'+k;if(item){document.body.setAttribute('data-'+key,item.id);document.body.style.setProperty('--'+key+'-1',item.c1);document.body.style.setProperty('--'+key+'-2',item.c2)}else{document.body.removeAttribute('data-'+key);document.body.style.removeProperty('--'+key+'-1');document.body.style.removeProperty('--'+key+'-2')}}},[data.equipped]);
 const list=useMemo(()=>ITEMS.filter(x=>x.game===shop&&(kind==='all'||x.kind===kind||(kind==='board'&&x.kind==='bundle'))),[shop,kind]);
 const featured=ITEMS.find(x=>x.game===shop&&x.featured);
 function persist(next:typeof DEFAULT){setData(next);localStorage.setItem(STORE,JSON.stringify(next))}
 function equip(item:Item){const active=data.equipped.includes(item.id);const next=data.equipped.filter((id:string)=>{const other=ITEMS.find(x=>x.id===id);if(other?.game!==item.game)return true;if(item.kind==='bundle')return other.kind!=='bundle'&&other.kind!=='board'&&other.kind!=='pieces';if(item.kind==='board'||item.kind==='pieces')return other.kind!==item.kind&&other.kind!=='bundle';return other.kind!==item.kind});if(!active)next.push(item.id);persist({...data,equipped:next});setNotice(item.name+(active?' turned OFF.':' is now ON for every '+item.game+' match, including Solo vs AI.'))}
 function buy(item:Item){if(data.owned.includes(item.id)){equip(item);return}if(data.coins<item.price){setNotice('Not enough test coins.');return}persist({...data,coins:data.coins-item.price,owned:[...data.owned,item.id]});setNotice(item.name+' purchased. Tap ON to equip it.')}
 return <section className="market-page">
 <header className="market-head"><div><span className="market-kicker"><Store size={15}/> KINGGDOM MARKETPLACE</span><h2>{shop?(shop==='chess'?'CHESS MARKETPLACE':'CHECKERS MARKETPLACE'):'MARKETPLACE'}</h2><p>{shop?'Buy custom boards, premium pieces, effects & themes':'Choose a game shop to browse custom boards, pieces & themes'}</p></div><div className="market-wallet"><span><Coins size={18}/>{data.coins.toLocaleString()}<small>COINS</small></span><span><Gem size={18}/>320<small>GEMS</small></span></div></header>
 {!shop?<><div className="market-shop-grid"><button className="market-shop chess-shop" onClick={()=>{setShop('chess');setKind('all')}}><div><span>EXCLUSIVE COLLECTION</span><h3>CHESS SHOP</h3><p>Custom Boards, Royal Piece Sets, Timers & Game Effects</p><b>EXPLORE CHESS →</b></div><strong>♚ ♛ ♞</strong></button><button className="market-shop checkers-shop" onClick={()=>{setShop('checkers');setKind('all')}}><div><span>ROYAL COLLECTION</span><h3>CHECKERS SHOP</h3><p>Custom Checker Pieces, Classic & Modern Boards, Effects</p><b>EXPLORE CHECKERS →</b></div><strong>◉ ◉ ◉</strong></button></div><h3 className="market-section-title"><Sparkles size={17}/> FEATURED BUNDLES & NEW ARRIVALS</h3><div className="market-feature-row">{ITEMS.filter(x=>x.featured).map(x=><button key={x.id} onClick={()=>{setShop(x.game);setKind('all')}}><Art item={x}/><span>{x.game.toUpperCase()} EXCLUSIVE</span><b>{x.name}</b><small>{x.price.toLocaleString()} Coins · Explore</small></button>)}</div></>:<>
 <button className="market-back" onClick={()=>setShop('')}>← ALL MARKETPLACE SHOPS</button><div className="market-tabs">{Object.entries(labels).map(([id,label])=><button key={id} className={kind===id?'selected':''} onClick={()=>setKind(id)}>{label}</button>)}</div>
 {featured&&<div className={'market-hero '+shop}><div><span>✦ EXCLUSIVE VIP ITEM · NEW ARRIVAL</span><h3>{featured.name}</h3><p>Premium crafted collection. Make every match unmistakably yours.</p><b>{featured.price.toLocaleString()} COINS <i>OR</i> {featured.gems} GEMS</b><button onClick={()=>buy(featured)}>{data.owned.includes(featured.id)?'OWNED · EQUIP':'BUY NOW'}</button></div><Art item={featured}/></div>}
 <p className="market-notice" role="status">{notice}</p><div className="market-grid">{list.map(item=>{const owned=data.owned.includes(item.id),on=data.equipped.includes(item.id);return <article key={item.id} className={on?'equipped':''}><small>{item.kind==='fx'?'STREAM FX':item.kind==='avatar'?'AVATAR FRAME':item.kind.toUpperCase()}</small><b>{item.name}</b><Art item={item}/><footer><span>{owned?'OWNED':item.price.toLocaleString()+' Coins'}</span><button onClick={()=>buy(item)}>{owned?(on?'ON':'OFF'):'PURCHASE'}</button></footer></article>})}</div><div className="market-test-note"><ShieldCheck size={16}/> TEST MODE · 1,000,000 coins are provided for local purchase and equip testing. No real payment is made.</div>
 </>}
 </section>
}
