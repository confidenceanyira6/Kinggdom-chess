import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import './premium.css';

const PLANS = [
  { tags: ['BASIC', 'PLAY'], name: 'Challenger', price: '$3.87', button: 'Subscribe Now', perks: ['Completely Ad-Free experience', 'Access to video game streaming', 'Play with premium character effects', 'Enhanced player profile customization'] },
  { tags: ['MOST POPULAR'], name: 'Grandmaster Host', price: '$7.98', button: 'Get Grandmaster', perks: ['Completely Ad-Free experience', 'Go live and stream your matches', 'Access exclusive camera features', 'Premium character effects and themes'] },
  { tags: ['PRO', 'ALL ACCESS'], name: 'Kinggdom Elite', price: '$14.49', button: 'Go Elite', perks: ['Completely Ad-Free experience', 'Unlimited live streaming', 'Up to 3 live camera streams', 'Exclusive premium boards & themes', 'VIP verified member badge & priority support'] },
];

// Gold crown inside a laurel wreath, shown on the Elite plan.
function Crest() {
  const leaves = [30, 52, 74, 96, 118, 140];
  return <svg className="pm-badge" width="66" height="66" viewBox="0 0 100 100" aria-hidden="true" fill="#d4ab38">
    <path d="M50 5 78 15v30M50 5 22 15v30" fill="none" stroke="#d4ab38" strokeWidth="2" />
    {[1, -1].map((side) => <g key={side} transform={side === 1 ? undefined : 'matrix(-1 0 0 1 100 0)'}>
      {leaves.map((a) => <ellipse key={a} cx="50" cy="91" rx="9" ry="3.6" transform={`rotate(${a} 50 50)`} />)}
    </g>)}
    <path d="M31 36 41 48 50 30 59 48 69 36 64 65H36zM36 69h28v6H36z" />
  </svg>;
}

// Replaces the Premium page content with the three membership plans.
export default function Premium() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    const place = () => {
      const page = document.querySelector('.page-content');
      const on = page?.querySelector(':scope>.page-heading h1')?.textContent === 'Kinggdom Premium';
      let node = document.querySelector<HTMLElement>('.pm');
      if (on && !node) { node = document.createElement('div'); node.className = 'pm'; page!.append(node); }
      else if (!on && node) { node.remove(); node = null; setNote(''); }
      setSlot(node);
    };
    const observer = new MutationObserver(place);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    place();
    return () => observer.disconnect();
  }, []);

  if (!slot) return null;
  return createPortal(<>
    <h4>KINGGDOM MEMBERSHIP</h4>
    <p className="pm-lead">Unlock ad-free experience, go live, camera games, and host tournaments.</p>
    {PLANS.map((p, i) => <article key={p.name} className={'pm-' + i}>
      <div className="pm-tags">{p.tags.map((t) => <span key={t}>{t}</span>)}</div>
      <div className="pm-price"><b>{p.price}</b> / mo<small>or {p.price} per month</small></div>
      <h3>{p.name}</h3>
      <ul>{p.perks.map((x) => <li key={x}>{x}</li>)}</ul>
      {i === 2 && <Crest />}
      <button onClick={() => setNote(`${p.name}: payments are not open yet. You have not been charged.`)}>{p.button}</button>
    </article>)}
    {note && <p className="pm-note" role="status">{note}</p>}
    <p className="pm-foot">Cancel anytime. Billed monthly in USD.</p>
  </>, slot);
}
