const STORE_KEY = 'kg-market-v3';
const PALETTE: Record<string, [string,string]> = {
 'c-royal':['#e9c982','#75421f'],'c-obsidian':['#b4bdc9','#252b37'],'c-cyber':['#43d9ef','#473c9b'],
 'c-emerald':['#e1c16b','#145b43'],'c-rosewood':['#d8b27b','#713b2d'],'c-steam':['#d7a05b','#49301d'],
 'c-gold':['#ffe19a','#9c5c12'],'c-silver':['#f4f7ff','#71839d'],'c-gothic':['#c5cedb','#272d3b'],
 'c-quartz':['#f0d7ff','#9874c8'],'c-relic':['#f3cf78','#704315'],
 'd-royal':['#f0c86e','#82232d'],'d-amber':['#d9a66b','#60371f'],'d-silver':['#e9f1fa','#8295a9'],
 'd-emerald':['#e6ca72','#145d49'],'d-cyber':['#55d9e8','#8b397e'],'d-steam':['#d3a05e','#50321f'],
 'd-frost':['#f1f5ff','#829bb8'],'d-sunburst':['#f5d478','#604018']
};
export function applyGameCosmetics(){
 if(typeof document==='undefined')return;
 let saved:any={};try{saved=JSON.parse(localStorage.getItem(STORE_KEY)||'{}')}catch{}
 const ids:string[]=Array.isArray(saved.equipped)?saved.equipped:[];
 const items=[
  ...ids.map(id=>({id,game:id.startsWith('d-')?'checkers':'chess',kind:id.includes('royal')?'bundle':id.includes('badge')||id.includes('grand')||id.includes('master')?'badge':id.includes('glow')||id.includes('aura')||id.includes('spark')||id.includes('flame')||id.includes('stardust')||id.includes('firework')?'fx':id.includes('frame')?'avatar':id.includes('gold')||id.includes('silver')||id.includes('paladin')||id.includes('gothic')||id.includes('quartz')||id.includes('relic')||id.includes('ruby')||id.includes('onyx')||id.includes('medal')||id.includes('sapphire')||id.includes('diamond')?'pieces':'board'}))
 ];
 for(const game of ['chess','checkers']){
  for(const kind of ['board','pieces','fx','badge','avatar']){
   const item=items.find(x=>x.game===game&&(x.kind===kind||(kind==='board'&&x.kind==='bundle')));
   const attr='data-'+game+'-'+kind;
   if(item){document.body.setAttribute(attr,item.id);const [a,b]=PALETTE[item.id]||['#e8c66f','#6d4722'];document.body.style.setProperty('--'+game+'-'+kind+'-1',a);document.body.style.setProperty('--'+game+'-'+kind+'-2',b)}
   else{document.body.removeAttribute(attr);document.body.style.removeProperty('--'+game+'-'+kind+'-1');document.body.style.removeProperty('--'+game+'-'+kind+'-2')}
  }
 }
}
