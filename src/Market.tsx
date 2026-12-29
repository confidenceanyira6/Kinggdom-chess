import { useEffect, useMemo, useState } from 'react';
import { Coins, Gem, ShieldCheck, Sparkles, Store } from 'lucide-react';
import './market.css';
type Kind='board'|'pieces'|'fx'|'badge'; type Item={id:string;game:'chess'|'checkers';kind:Kind;name:string;price:number;c1:string;c2:string;art:string;featured?:boolean};
const ITEMS:Item[]=[
{id:'c-royal',game:'chess',kind:'board',name:'Royal Kingdom Set',price:2500,c1:'#d7ad42',c2:'#171a20',art:'♟',featured:true},
{id:'c-obsidian',game:'chess',kind:'board',name:'Dark Obsidian',price:1100,c1:'#b9c0c8',c2:'#20252e',art:'▦'},
{id:'c-cyber',game:'chess',kind:'board',name:'Cyber Neon Grid',price:1200,c1:'#5de6f5',c2:'#6e4bd7',art:'▦'},
{id:'c-emerald',game:'chess',kind:'board',name:'Emerald Royal',price:1350,c1:'#d7b65b',c2:'#176747',art:'▦'},
{id:'c-rosewood',game:'chess',kind:'board',name:'Vintage Rosewood',price:950,c1:'#e6c38b',c2:'#7b3828',art:'▦'},
{id:'c-paladin',game:'chess',kind:'pieces',name:'Medieval Paladins',price:1800,c1:'#e7c779',c2:'#777e8a',art:'♞ ♛ ♜'},
{id:'c-gothic',game:'chess',kind:'pieces',name:'Gothic Obsidian',price:1500,c1:'#a8b2c2',c2:'#20242d',art:'♞ ♛ ♜'},
{id:'c-gold',game:'chess',kind:'pieces',name:'24K Gold Dynasty',price:2200,c1:'#ffe08a',c2:'#a96b13',art:'♜ ♞ ♛'},
{id:'c-silver',game:'chess',kind:'pieces',name:'Sterling Silver Knights',price:1950,c1:'#f2f6ff',c2:'#8293aa',art:'♞ ♛ ♜'},
{id:'c-quartz',game:'chess',kind:'pieces',name:'Celestial Quartz',price:2100,c1:'#e5c7ff',c2:'#8e70cf',art:'♞ ♛ ♜'},
{id:'c-glow',game:'chess',kind:'fx',name:'Gold Live Glow',price:850,c1:'#f7d66c',c2:'#b77b19',art:'✧'},
{id:'c-aura',game:'chess',kind:'fx',name:'Crown Aura',price:900,c1:'#ffdc73',c2:'#8f641d',art:'♛'},
{id:'c-stardust',game:'chess',kind:'fx',name:'Silver Stardust',price:950,c1:'#e6f1ff',c2:'#91a8d7',art:'✦'},
{id:'c-master',game:'chess',kind:'badge',name:'VIP Master Crest',price:500,c1:'#f7d66c',c2:'#8d651e',art:'♛'},
{id:'c-grand',game:'chess',kind:'badge',name:'Grandmaster Crest',price:650,c1:'#f5d47b',c2:'#8b5a1a',art:'♜'},
{id:'d-royal',game:'checkers',kind:'board',name:'Royal Crimson & Gold Set',price:2400,c1:'#f2c25d',c2:'#852a30',art:'◉',featured:true},
{id:'d-amber',game:'checkers',kind:'board',name:'Dark Amber Walnut',price:1100,c1:'#d7a66c',c2:'#663a24',art:'▦'},
{id:'d-silver',game:'checkers',kind:'board',name:'Silver Frost Glass',price:1350,c1:'#edf3fa',c2:'#8195aa',art:'▦'},
{id:'d-emerald',game:'checkers',kind:'board',name:'Emerald & Gold Marble',price:1600,c1:'#e6c66e',c2:'#12634b',art:'▦'},
{id:'d-neon',game:'checkers',kind:'board',name:'Cyber Neon Grid',price:1250,c1:'#5ce6f3',c2:'#a53e72',art:'▦'},
{id:'d-ruby',game:'checkers',kind:'pieces',name:'Crimson Ruby & Platinum',price:2100,c1:'#ff5c70',c2:'#e8edf7',art:'◉ ◉ ◉'},
{id:'d-brass',game:'checkers',kind:'pieces',name:'Royal Brass & Ruby',price:1500,c1:'#f1c46b',c2:'#9b2937',art:'◉ ◉ ◉'},
{id:'d-onyx',game:'checkers',kind:'pieces',name:'Onyx & Gold Kings',price:1600,c1:'#f3d477',c2:'#20252c',art:'◉ ◉ ◉'},
{id:'d-sapphire',game:'checkers',kind:'pieces',name:'Sapphire & Platinum',price:1800,c1:'#8bbdff',c2:'#e7edf7',art:'◉ ◉ ◉'},
{id:'d-flame',game:'checkers',kind:'fx',name:'Red Flame Aura',price:850,c1:'#ff4c32',c2:'#9e1d29',art:'✧'},
{id:'d-spark',game:'checkers',kind:'fx',name:'Red Diamond Spark',price:980,c1:'#ff567a',c2:'#f2c8e5',art:'♦'},
{id:'d-badge',game:'checkers',kind:'badge',name:'Diamond King Crown',price:600,c1:'#ffdc78',c2:'#9c263f',art:'♛'},
{id:'d-grand',game:'checkers',kind:'badge',name:'Checkers Grandmaster',price:500,c1:'#f5d47b',c2:'#7b5a20',art:'♛'}];
const STORE='kg-market-v2',DEFAULT={coins:1000000,owned:[] as string[],equipped:[] as string[]};
function read(){try{return {...DEFAULT,...JSON.parse(localStorage.getItem(STORE)||'{}')}}catch{return DEFAULT}}
function save(v:typeof DEFAULT){localStorage.setItem(STORE,JSON.stringify(v))}
const tabs:Record<string,string>={all:'All Items',board:'Boards',pieces:'Pieces',fx:'Stream FX',badge:'Badges'};
export default function Market(){
const [data,setData]=useState(read),[shop,setShop]=useState<'chess'|'checkers'|''>(''),[kind,setKind]=useState('all'),[notice,setNotice]=useState('Test wallet loaded with 1,000,000 coins. Buy and equip every item.');
useEffect(()=>{const active=ITEMS.filter(x=>data.equipped.includes(x.id));for(const game of ['chess','checkers'])for(const k of ['board','pieces','fx','badge']){const item=active.find(x=>x.game===game&&x.kind===k),key=game+'-'+k;if(item){document.body.setAttribute('data-'+key,item.id);document.body.style.setProperty('--'+key+'-1',item.c1);document.body.style.setProperty('--'+key+'-2',item.c2)}else document.body.removeAttribute('data-'+key)}},[data.equipped]);
const list=useMemo(()=>ITEMS.filter(x=>x.game===shop&&(kind==='all'||x.kind===kind)),[shop,kind]),featured=ITEMS.find(x=>x.game===shop&&x.featured);
function persist(next:typeof DEFAULT){setData(next);save(next)}
function toggle(item:Item){const active=data.equipped.includes(item.id),next=data.equipped.filter(id=>{const other=ITEMS.find(x=>x.id===id);return !(other?.game===item.game&&other.kind===item.kind)});if(!active)next.push(item.id);persist({...data,equipped:next});setNotice(item.name+(active?' turned OFF.':' is ON in every '+item.game+' game, including Solo vs AI.'))}
function buy(item:Item){if(data.owned.includes(item.id)){toggle(item);return}if(data.coins<item.price){setNotice('Not enough test coins.');return}persist({...data,coins:data.coins-item.price,owned:[...data.owned,item.id]});setNotice(item.name+' purchased. Tap ON to equip it.')}
return <section className="market-page">
<header className="market-head"><div><span className="market-kicker"><Store size={14}/> KINGGDOM EXCHANGE</span><h2>{shop?(shop==='chess'?'Chess Marketplace':'Checkers Marketplace'):'Marketplace'}</h2><p>{shop?'Custom boards, premium pieces and live effects':'Choose a game shop to browse exclusive collections'}</p></div><div className="market-wallet"><span><Coins size={17}/>{data.coins.toLocaleString()}<small>TEST COINS</small></span><span><Gem size={17}/>320<small>GEMS</small></span></div></header>
{!shop?<><div className="market-shop-grid"><button className="market-shop chess-shop" onClick={()=>{setShop('chess');setKind('all')}}><div><span>THE STRATEGY COLLECTION</span><h3>Chess Shop</h3><p>Custom boards, royal piece sets, live effects and badges.</p><b>EXPLORE CHESS →</b></div><strong>♚ ♛ ♞</strong></button><button className="market-shop checkers-shop" onClick={()=>{setShop('checkers');setKind('all')}}><div><span>THE ROYAL COLLECTION</span><h3>Checkers Shop</h3><p>Custom checker boards, luxury pieces and visual themes.</p><b>EXPLORE CHECKERS →</b></div><strong>◉ ◉ ◉</strong></button></div><h3 className="market-section-title"><Sparkles size={17}/> Featured collections & new arrivals</h3><div className="market-feature-row">{ITEMS.filter(x=>x.featured).map(x=><button key={x.id} onClick={()=>{setShop(x.game);setKind('all')}}><span>{x.game.toUpperCase()} EXCLUSIVE</span><b>{x.name}</b><strong>{x.art}</strong><small>{x.price.toLocaleString()} coins · Explore</small></button>)}</div></>:<>
<button className="market-back" onClick={()=>setShop('')}>← All marketplace shops</button><div className="market-tabs">{Object.entries(tabs).map(([id,label])=><button key={id} className={kind===id?'selected':''} onClick={()=>setKind(id)}>{label}</button>)}</div>
{featured&&<div className={'market-hero '+shop}><div><span>✦ EXCLUSIVE COLLECTION · NEW ARRIVAL</span><h3>{featured.name}</h3><p>Designed to make every match feel unmistakably yours.</p><b>{featured.price.toLocaleString()} COINS <i>OR</i> 150 GEMS</b><button onClick={()=>buy(featured)}>{data.owned.includes(featured.id)?'OWNED · EQUIP':'BUY NOW'}</button></div><strong>{featured.art}</strong></div>}
<p className="market-notice" role="status">{notice}</p><div className="market-grid">{list.map(item=>{const owned=data.owned.includes(item.id),on=data.equipped.includes(item.id);return <article key={item.id} className={on?'equipped':''}><small>{item.kind==='fx'?'STREAM FX':item.kind.toUpperCase()}</small><b>{item.name}</b><div className={'market-art '+item.kind} style={{'--a':item.c1,'--b':item.c2} as React.CSSProperties}><span>{item.art}</span></div><footer><span>{owned?'OWNED':item.price.toLocaleString()+' Coins'}</span><button onClick={()=>buy(item)}>{owned?(on?'ON':'OFF'):'PURCHASE'}</button></footer></article>})}</div><div className="market-test-note"><ShieldCheck size={16}/> Test marketplace: purchases and equipped styles are saved on this device. No real payment is made.</div>
</>}
</section>}
